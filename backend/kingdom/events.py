"""Recurring kingdom events → occurrences → Discord reminders (EventNotification rows the worker sends)."""

import math
from datetime import UTC, date, datetime, time, timedelta
from itertools import islice
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from config import site

from .discord_time import STANDARD_MESSAGES, clock, until, when
from .models import EVENING_BEFORE, LAST_YEAR, EventNotification, EventRun, EventVariant, KingdomEvent

# the kingdom's time zone (instances/<id>/site.json → settings.TIME_ZONE)
LOCAL_TZ = ZoneInfo(settings.TIME_ZONE)
# reminders are created this far ahead; the worker plans every few minutes
HORIZON = timedelta(hours=48)


def occurrences(event: KingdomEvent, start: datetime, end: datetime | None = None):
    """Yields the event's start times (aware, UTC) within [start, end); end=None = no upper bound.

    'utc' keeps the same UTC hour (a pure timedelta), 'local' keeps the same wall-clock hour in Bratislava
    across daylight saving changes.
    """
    # (a year refused by KingdomEvent.clean, saved some other way, means no end)
    if event.until and event.until.year <= LAST_YEAR:
        # inclusive: the whole local day of `until`
        until_end = datetime.combine(event.until + timedelta(days=1), time.min, tzinfo=LOCAL_TZ)
        end = until_end if end is None else min(end, until_end)
    if not event.repeat_days:
        if start <= event.starts_at and (end is None or event.starts_at < end):
            yield event.starts_at.astimezone(UTC)
        return

    step = timedelta(days=event.repeat_days)
    if event.time_basis == KingdomEvent.TimeBasis.LOCAL:
        anchor = event.starts_at.astimezone(LOCAL_TZ).replace(tzinfo=None)

        def at(k):
            if not k:  # the moment itself: the wall clock says 2:30 twice when daylight saving ends
                return event.starts_at.astimezone(UTC)
            return (anchor + k * step).replace(tzinfo=LOCAL_TZ).astimezone(UTC)

        target = start.astimezone(LOCAL_TZ).replace(tzinfo=None)
    else:
        anchor = event.starts_at.astimezone(UTC)

        def at(k):
            return anchor + k * step

        target = start
    # jump to the first occurrence ≥ start; one step back absorbs the DST hour between wall clock and UTC
    k = max(0, math.ceil((target - anchor) / step) - 1)
    while at(k) < start:
        k += 1
    while end is None or at(k) < end:
        yield at(k)
        k += 1


def send_time(start: datetime, offset: int) -> datetime:
    """When the reminder `offset` (minutes before, or EVENING_BEFORE) of the occurrence `start` goes out (UTC)."""
    if offset == EVENING_BEFORE:
        day = start.astimezone(LOCAL_TZ).date() - timedelta(days=1)
        clock = time(hour=-offset // 60, minute=-offset % 60)
        return datetime.combine(day, clock, tzinfo=LOCAL_TZ).astimezone(UTC)
    return start - timedelta(minutes=offset)


def longest_lead(offset: int) -> timedelta:
    """The most a reminder can go out before the start: EVENING_BEFORE of an event at 23:59 is under 30 h ahead."""
    return timedelta(hours=31) if offset == EVENING_BEFORE else timedelta(minutes=offset)


def upcoming(event: KingdomEvent, count: int = 5, now=None) -> list[datetime]:
    return list(islice(occurrences(event, now or timezone.now()), count))


def overlapping(event: KingdomEvent, start: datetime, end: datetime | None = None):
    """Like occurrences(), but an occurrence that started before `start` and still runs then counts too."""
    length = timedelta(minutes=event.duration_minutes)
    for begin in occurrences(event, start - length, end):
        if not length or begin + length > start:
            yield begin


def calendar(events, start: datetime, end: datetime, limit: int, now=None) -> list[tuple[datetime, KingdomEvent]]:
    """(start, event) of every occurrence that overlaps [start, end), soonest first, at most `limit`.

    Irregular events count only from `now`: until leadership sets the next date their start is a placeholder in the
    past (event_templates.NOT_PLANNED). No event can have more than `limit` occurrences among the soonest `limit`, so
    each one stops there (a daily event with a very long duration would otherwise yield thousands).
    """
    now = now or timezone.now()
    found = [
        (begin, event)
        for event in events
        for begin in islice(overlapping(event, max(start, now) if event.irregular else start, end), limit)
    ]
    found.sort(key=lambda pair: (pair[0], pair[1].pk))
    return found[:limit]


def run_on(event: KingdomEvent, day: date, now=None) -> datetime | None:
    """Start of the event's run shown on the local day `day`: the one starting that day, otherwise one still running
    then. An irregular event counts only while its run is ahead or running – an older start is a placeholder."""
    now = now or timezone.now()
    start = datetime.combine(day, time.min, tzinfo=LOCAL_TZ)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=LOCAL_TZ)
    length = timedelta(minutes=event.duration_minutes)
    runs = [
        begin
        for begin in overlapping(event, start, end)
        if not event.irregular or begin >= now or begin + length > now
    ]
    return next((begin for begin in runs if begin >= start), runs[0] if runs else None)


def move_types(event: KingdomEvent, before: KingdomEvent, now=None) -> None:
    """After a change of the event's plan (`before` = as it was): the types and the notes (accounts.EventNote) of its
    running and coming runs go with them, in order – leadership may type the next date as the first start of an event
    that has been running for months. A run the new plan still has keeps its type and note; so does the one running now when
    only the next date moves."""
    now = now or timezone.now()
    if before.irregular and before.starts_at <= now:
        return  # that date has been; the new one is another run
    since = now - timedelta(minutes=before.duration_minutes)
    typed = {run.start: run for run in event.runs.filter(start__gt=since)}
    marked = {*typed, *event.notes.filter(run_start__gt=since).values_list('run_start', flat=True)}
    tick = timedelta(microseconds=1)
    first = next(overlapping(event, now), None)
    if not marked or not first:
        return
    coming = next((run for run in occurrences(before, now) if run > now), None)
    old_runs = list(overlapping(before, now, max([*marked, first, coming or first]) + tick))
    if first > now and coming and abs(coming - first) <= abs(first - old_runs[0]):
        # the next date moved, not the run that is on now
        old_runs = [run for run in old_runs if run > now]
    # the first new run is the last old one not after it: the runs skipped by the new date are gone
    while len(old_runs) > 1 and old_runs[1] <= first:
        old_runs.pop(0)
    moves = [(old, new) for old, new in zip(old_runs, overlapping(event, now)) if old in marked]
    # the furthest in the direction of the move first: a run never lands on the row of the next one
    moves.sort(reverse=any(new > old for old, new in moves))
    for old, new in moves:
        if next(occurrences(event, old, old + tick), None) == old:
            continue
        if not event.notes.filter(run_start=new).exists():
            event.notes.filter(run_start=old).update(run_start=new)
        if old in typed and not event.runs.filter(start=new).exists():
            event.runs.filter(pk=typed[old].pk).update(start=new)


def run_variant(event: KingdomEvent, start: datetime) -> EventVariant | None:
    """The type leadership gave the run starting at `start` (EventRun), None while it has none. Read when a message
    goes out, so a type set after the reminder was planned still shows."""
    run = EventRun.objects.select_related('variant').filter(event=event, start=start).first()
    return run.variant if run else None


def render(event: KingdomEvent, occurrence: datetime, at: datetime | None = None) -> str:
    """Expands {name}, {start}, {relative} and {end} in the website's default language – the channel's language
    (Slovak on KD 1035, Gether 13. 11. 2026; Discord's
    <t:…> showed every reader the time in their app's language, English included). {relative} counts from `at`,
    when the message goes out; other braces stay as they are."""
    end = clock(occurrence + timedelta(minutes=event.duration_minutes)) if event.duration_minutes else ''
    lang = site.default_lang()
    text = event.message
    # "začína v stredu …" in the standard sentence; a text Gether wrote keeps the plain "streda …"
    standard = text.strip() in STANDARD_MESSAGES.values()
    if standard:
        text = STANDARD_MESSAGES[lang]
    for key, value in {
        '{name}': site.localized(event, 'name', lang),
        '{start}': when(occurrence, lang, in_sentence=standard),
        '{relative}': until(occurrence, at or timezone.now(), lang),
        '{end}': end,
    }.items():
        text = text.replace(key, value)
    return text


def plan_reminders(now=None, horizon=HORIZON, events=None) -> int:
    """Creates the PENDING reminders whose send time falls within (now, now + horizon]. Returns how many are new.

    Idempotent: an existing row (also a cancelled or sent one) is never created again. Without a webhook nothing
    is planned – every row would end as an error.
    """
    if not settings.DISCORD_WEBHOOK_URL:
        return 0
    now = now or timezone.now()
    if events is None:
        events = KingdomEvent.objects.all()
    created = 0
    # SQLite runs atomic() as BEGIN IMMEDIATE: an admin edit cannot slip in between reading an event and writing
    # its reminders, so the worker never recreates rows for a time that replan() has just removed
    with transaction.atomic():
        for event in events.filter(is_active=True, notify_discord=True):
            offsets = set(event.reminders or [])
            if not offsets:
                continue
            window_end = now + horizon + max(map(longest_lead, offsets)) + timedelta(microseconds=1)
            for start in occurrences(event, now, window_end):
                for offset in offsets:
                    if not now < send_time(start, offset) <= now + horizon:
                        continue
                    row = notification_for(event, start, offset)
                    _, new = EventNotification.objects.get_or_create(
                        event=event,
                        occurrence_start=start,
                        offset_minutes=offset,
                        defaults={field: getattr(row, field) for field in PLANNED_FIELDS},
                    )
                    created += new
    return created


# what a planned row takes from its event; the rest (status, sent_at, error) has the model's defaults
PLANNED_FIELDS = ('title', 'message', 'send_at', 'event_start', 'mention_role', 'mention_role_id')


def notification_for(event: KingdomEvent, start, offset: int, at=None) -> EventNotification:
    """The channel reminder of one run `offset` minutes before it, unsaved – exactly what plan_reminders() stores
    and the superadmin's preview DM (channel_api.preview) shows. {relative} counts from when it goes out: the planned
    send time, or `at` – the preview goes out now (Gether 13. 11. 2026: "o 15 min" in a preview sent 11 h ahead)."""
    return EventNotification(
        event=event,
        occurrence_start=start,
        offset_minutes=offset,
        title=site.localized(event, 'name', site.default_lang()),
        message=render(event, start, at or send_time(start, offset)),
        send_at=send_time(start, offset),
        event_start=start,
        mention_role=event.mention_role,
        mention_role_id=event.mention_role_id,
    )


def replan(event: KingdomEvent, now=None) -> int:
    """After an edit: drops the event's future PENDING reminders and plans them again from the new definition.

    Sent, failed and cancelled rows stay (a cancelled reminder is therefore not recreated). Without a webhook the
    outdated rows are still removed, only nothing new is planned. A row already due that still waits (Discord is down)
    goes out with the new name and text, or not at all when its time was taken off; a moved or cancelled run and an
    event switched off are caught when it is sent (discord.outdated).
    """
    now = now or timezone.now()
    with transaction.atomic():
        pending = event.notifications.filter(status=EventNotification.Status.PENDING)
        pending.filter(send_at__gt=now).delete()
        for row in pending.filter(occurrence_start__isnull=False, offset_minutes__isnull=False):
            if row.offset_minutes in (event.reminders or []):
                fresh = notification_for(event, row.occurrence_start, row.offset_minutes)
                changes = {name: getattr(fresh, name) for name in ('title', 'message', 'mention_role', 'mention_role_id')}
            else:
                changes = {'status': EventNotification.Status.CANCELLED, 'error': 'Čas pripomienky bol zrušený'}
            pending.filter(pk=row.pk).update(**changes)
        return plan_reminders(now=now, events=KingdomEvent.objects.filter(pk=event.pk))
