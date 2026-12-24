"""Personal event reminders: players pick kingdom events and times on /pripomienky, the worker sends them a private
Discord message from the bot – the only channel (web push was dropped on 9. 10. 2026).

Every tick the worker looks for reminders whose send time (start − offset) lies in (now − WINDOW, now]. Each one is
logged in SentReminder before it goes out, so it is never sent twice – also after a failure (no retry storms) or with
a second worker running. A reminder whose window passed without a row (Discord down the whole time, worker stopped)
gets a failed row (MISSED_MESSAGE), so the overview and /pripomienky show it instead of nothing.
"""

import logging
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from config import site
from kingdom.discord_time import until, when
from kingdom.events import longest_lead, occurrences, run_variant, send_time
from kingdom.models import KingdomEvent

from . import discord_bot
from .models import EventReminder, Player, SentReminder

log = logging.getLogger(__name__)

# a reminder the worker could not send within this time (it was down) is skipped
WINDOW = timedelta(minutes=10)
# … and logged as not delivered when it is found up to this long after its window
MISSED_LOOKBACK = timedelta(hours=2)
MISSED_MESSAGE = 'Neposlaná – Discord bol nedostupný alebo worker nebežal.'
KEEP_SENT = timedelta(days=30)
GOLD = 0xF5C451
# where players pick their events and times (SK path, /cz prefix for Czech)
REMINDERS_PAGE = '/pripomienky'

TEXTS = {
    'sk': {
        'start': 'Začiatok: {start} ({relative})',
        # the run's type (EventVariant): what the top reward takes, so players know how much to save
        'max_reward': 'Na max. odmenu: {text}',
        'guide': 'Návod k eventu',
        'manage': 'Zmeniť pripomienky',
        'footer': '{site} · pripomienku si nastavil na webe v časti Pripomienky eventov',
        'days': ('deň', 'dni', 'dní'),
        # "Poslať skúšobnú správu" on /pripomienky
        'test_title': 'Skúšobná správa',
        'test_text': 'Pripomienky ti budú chodiť sem.',
    },
    'cs': {
        'start': 'Začátek: {start} ({relative})',
        'max_reward': 'Na max. odměnu: {text}',
        'guide': 'Návod k eventu',
        'manage': 'Změnit připomínky',
        'footer': '{site} · připomínku sis nastavil na webu v části Připomínky eventů',
        'days': ('den', 'dny', 'dní'),
        'test_title': 'Zkušební zpráva',
        'test_text': 'Připomínky ti budou chodit sem.',
    },
    'en': {
        'start': 'Starts: {start} ({relative})',
        'max_reward': 'For the top reward: {text}',
        'guide': 'Event guide',
        'manage': 'Change reminders',
        'footer': '{site} · you set this reminder on the website under Event reminders',
        'days': ('day', 'days', 'days'),
        'test_title': 'Test message',
        'test_text': 'Your reminders will arrive here.',
    },
}


class Round:
    """A round of messages to several players: an error of Discord's server with one of them (it can last) lets the
    others through, another player failing right after – or a rate limit, no answer – stops the round until the next
    tick. Two messages of the same player are one failure: they come first in every tick, the others would never get
    theirs."""

    def __init__(self):
        self.failed: int | None = None

    def stops(self, exc: discord_bot.BotError, player_id: int) -> bool:
        before, self.failed = self.failed, player_id
        return before not in (None, player_id) or not exc.server

    def went(self) -> None:
        self.failed = None


class DiscordPaused(Exception):
    """Discord rate limits or is down: the reminder was released for the next tick, Discord waits until then."""


def texts(lang: str) -> dict:
    return site.pick(TEXTS, lang)


def duration(minutes: int, lang: str) -> str:
    """Days, hours and minutes without the zero parts: 10 → '10 min', 90 → '1 h 30 min', 1800 → '1 deň 6 h',
    2880 → '2 dni' (SK) / '2 dny' (CZ). Same as reminderLabel() on the web."""
    days, rest = divmod(minutes, 24 * 60)
    hours, mins = divmod(rest, 60)
    one, few, many = texts(lang)['days']
    parts = [f'{days} {one if days == 1 else few if days < 5 else many}'] if days else []
    parts += [f'{hours} h'] if hours else []
    parts += [f'{mins} min'] if mins or not parts else []
    return ' '.join(parts)


def localized(obj, field: str, lang: str) -> str:
    """`<field>_<lang>` of an event or EventVariant, else the website's default language, else any (config.site)."""
    return site.localized(obj, field, lang)


def event_name(event: KingdomEvent, lang: str) -> str:
    return localized(event, 'name', lang)


def page_path(event: KingdomEvent, lang: str) -> str:
    """Where a reminder leads: the event's guide, otherwise the reminders page."""
    prefix = site.prefix(lang)
    guide = event.guide
    if guide and guide.is_published:
        return prefix + guide.get_absolute_url()
    return prefix + REMINDERS_PAGE


def discord_message(event: KingdomEvent, start, lang: str) -> dict:
    """An embed like the channel reminders, all of it in the player's language – the time too, written out
    (kingdom/discord_time.py; Discord's <t:…> took the language of the player's app). A typed run adds its type to
    the title and what the top reward takes ('20 GH · Training Day')."""
    t = texts(lang)
    lines = [t['start'].format(start=when(start, lang), relative=until(start, timezone.now(), lang))]
    title = event_name(event, lang)
    variant = run_variant(event, start)
    if variant:
        title = f'{title} · {localized(variant, "name", lang)}'
        if reward := localized(variant, 'max_reward', lang):
            lines.append(t['max_reward'].format(text=reward))
    embed = {'title': title[:256], 'color': GOLD, 'footer': {'text': t['footer'].format(site=site.short_name())}}
    if settings.SITE_URL:
        guide = event.guide
        if guide and guide.is_published:
            embed['url'] = settings.SITE_URL + page_path(event, lang)
            lines.append(f'[{t["guide"]}]({embed["url"]})')
        lines.append(f'[{t["manage"]}]({settings.SITE_URL}{site.prefix(lang)}{REMINDERS_PAGE})')
    embed['description'] = '\n'.join(lines)
    return {'embeds': [embed]}


def test_message(lang: str) -> dict:
    """The test DM from /pripomienky: proves the bot can reach the player, looks like a real reminder."""
    t = texts(lang)
    lines = [t['test_text']]
    if settings.SITE_URL:
        lines.append(f'[{t["manage"]}]({settings.SITE_URL}{site.prefix(lang)}{REMINDERS_PAGE})')
    footer = {'text': t['footer'].format(site=site.short_name())}
    embed = {'title': t['test_title'], 'description': '\n'.join(lines), 'color': GOLD, 'footer': footer}
    return {'embeds': [embed]}


def due_starts(event: KingdomEvent, offset: int, now, since=None) -> list:
    """Starts whose send time (send_time: start − offset, or the evening before) lies in (since, now]; since defaults
    to now − WINDOW."""
    since = since or now - WINDOW
    tick = timedelta(microseconds=1)
    candidates = occurrences(event, since + tick, now + longest_lead(offset) + tick)
    return [start for start in candidates if since < send_time(start, offset) <= now]


def send_personal_reminders(now=None) -> int:
    """Sends every due personal reminder as a Discord DM. Returns how many messages were attempted.

    Without DISCORD_BOT_TOKEN the channel is off and nothing is sent.
    """
    now = now or timezone.now()
    if not discord_bot.enabled():
        return 0
    reminders = EventReminder.objects.filter(
        event__is_active=True, event__show_on_web=True, player__user__is_active=True, player__remind_discord=True
    ).select_related('player', 'event__guide')
    # every reminder handled since the lookback has an occurrence after it (the send time is never after the start)
    since = now - WINDOW - MISSED_LOOKBACK
    done = set(
        SentReminder.objects.filter(occurrence__gt=since, channel=SentReminder.Channel.DISCORD).values_list(
            'player_id', 'event_id', 'occurrence', 'offset'
        )
    )
    starts = {}
    attempted = 0
    in_round = Round()
    for reminder in reminders:
        player, event = reminder.player, reminder.event
        due = {}
        for offset in reminder.offsets:
            if (event.pk, offset) not in starts:
                starts[event.pk, offset] = due_starts(event, offset, now, since=since)
            for start in starts[event.pk, offset]:
                if (player.pk, event.pk, start, offset) in done:
                    continue
                if send_time(start, offset) <= now - WINDOW:
                    # only one that really was due: the reminder, the event's date and the player's switch were set
                    # before its send time (a reminder picked 30 min before a "1 h before" was never due)
                    if send_time(start, offset) > max(reminder.updated_at, event.updated_at):
                        record_missed(player, event, start, offset)
                    continue
                due.setdefault(start, []).append(offset)
        for start, offsets in due.items():
            # two times due at once (18:00 the day before = 7 h before a 00:00 UTC event in winter, or the worker was
            # down): one message, the one closest to the start – like the channel (discord.send_due)
            *joined, last = sorted(offsets, key=lambda offset: send_time(start, offset))
            try:
                attempted += deliver(player, event, start, last)
                in_round.went()
            except DiscordPaused as paused:
                if in_round.stops(paused.__cause__, player.pk):
                    # the rest waits for the next tick (still inside WINDOW)
                    return attempted
                continue
            if joined:
                record_joined(player, event, start, joined, last)
    return attempted


def record_joined(player: Player, event: KingdomEvent, start, offsets: list, sent: int) -> None:
    """The reminders that went out as one message with `sent`: handled, with its result."""
    row = SentReminder.objects.filter(
        player=player, event=event, occurrence=start, offset=sent, channel=SentReminder.Channel.DISCORD
    ).first()
    if row:
        SentReminder.objects.bulk_create(
            [
                SentReminder(
                    player=player,
                    event=event,
                    occurrence=start,
                    offset=offset,
                    channel=row.channel,
                    ok=row.ok,
                    error=row.error,
                )
                for offset in offsets
            ],
            ignore_conflicts=True,
        )


def record_missed(player: Player, event: KingdomEvent, start, offset: int) -> None:
    """A reminder whose window passed unsent: a failed row instead of a silent gap (never sent late)."""
    try:
        with transaction.atomic():
            SentReminder.objects.create(
                player=player,
                event=event,
                occurrence=start,
                offset=offset,
                channel=SentReminder.Channel.DISCORD,
                error=MISSED_MESSAGE,
            )
    except IntegrityError:
        pass


def deliver(player: Player, event: KingdomEvent, start, offset: int) -> bool:
    """Claims the log row first (unique), then sends. Returns False when another worker already claimed it.

    Raises DiscordPaused when Discord is rate limiting or down: the row is released, so the next tick (still inside
    WINDOW) sends the reminder a little later instead of never.
    """
    try:
        with transaction.atomic():
            row = SentReminder.objects.create(
                player=player, event=event, occurrence=start, offset=offset, channel=SentReminder.Channel.DISCORD
            )
    except IntegrityError:
        return False
    try:
        discord_bot.send_dm(player.discord_id, discord_message(event, start, player.lang))
        row.ok = True
    except discord_bot.BotError as exc:
        if exc.temporary or exc.token:
            row.delete()
            log.warning('Discord unavailable, reminders wait for the next tick: %s', exc)
            raise DiscordPaused from exc
        row.error = str(exc)
    except Exception:  # one broken reminder must not stop the round for the other players
        log.exception('Reminder %s/%s for player %s failed', event.pk, offset, player.pk)
        row.error = 'Neočakávaná chyba, pozri log workera.'
    row.error = row.error[:300]
    if row.error:
        # player and event IDs only – no tokens
        log.warning('Reminder %s/%s for player %s: %s', event.pk, offset, player.pk, row.error)
    row.save(update_fields=['ok', 'error'])
    return True


def prune_sent(now=None) -> int:
    """Personal data without a purpose (daily): the send log older than KEEP_SENT and the players' choices for events
    that will not take place again (a one-off that is over, a series past its end date). Irregular events keep them –
    the next date reminds the same players."""
    now = now or timezone.now()
    deleted, _ = SentReminder.objects.filter(sent_at__lt=now - KEEP_SENT).delete()
    finished = [
        event.pk
        for event in KingdomEvent.objects.filter(subscriptions__isnull=False, irregular=False).distinct()
        if next(occurrences(event, now), None) is None
    ]
    if finished:
        deleted += EventReminder.objects.filter(event__in=finished).delete()[0]
    return deleted
