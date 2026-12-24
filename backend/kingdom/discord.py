"""Posting event notifications to a Discord channel through a webhook (no bot, no OAuth)."""

import http.client
import json
import logging
import urllib.error
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from config import outgoing, site

from .discord_time import until, when
from .events import occurrences, render, run_variant, send_time
from .models import EventNotification

log = logging.getLogger(__name__)

# every urlopen of the website (the bot and the sign-in too)
outgoing.install()

# the embed colour of the other webhook messages (Hall of Fame)
GOLD = 0xF5C451
# a notification the worker could not send for this long is not sent at all (worker was down)
MAX_DELAY = timedelta(hours=6)
# a reminder this late still goes out although its run has already started (the one at the start, a short deploy)
START_GRACE = timedelta(minutes=10)
# a message this far from its planned time says how long is left now, not then
ON_TIME = timedelta(minutes=2)


# no answer after the message was sent: it may or may not be in the channel (never sent again)
UNCERTAIN = 'Discord neodpovedal – správa mohla, ale nemusela prísť'


class DiscordError(Exception):
    """`temporary`: Discord is down, slow or busy (timeout, 5xx, 429) – the notification is tried again on the next tick
    (until MAX_DELAY); otherwise (deleted webhook, bad payload) it is marked failed."""

    def __init__(self, message: str, temporary: bool = False):
        super().__init__(message)
        self.temporary = temporary


def mention_role_id(notification: EventNotification) -> str:
    """The role to ping: the row's own ID → its event's ID → DISCORD_EVENT_ROLE_ID; '' = no ping."""
    if not notification.mention_role:
        return ''
    event = notification.event
    return notification.mention_role_id or (event.mention_role_id if event else '') or settings.DISCORD_EVENT_ROLE_ID


# Discord's limit for a message's text
MAX_CONTENT = 2000
# the words of channel_line() in the channel's language
CHANNEL_WORDS = {
    'sk': {'starts': 'začína', 'max_reward': 'max. odmena', 'type': 'Typ'},
    'cs': {'starts': 'začíná', 'max_reward': 'max. odměna', 'type': 'Typ'},
    'en': {'starts': 'starts', 'max_reward': 'top reward', 'type': 'Type'},
}


def channel_text(variant, field: str, lang: str) -> str:
    """A run type's text in the channel's language, else the Slovak column – never a Czech-only text in a Slovak
    channel."""
    return getattr(variant, f'{field}_{lang}', '') or getattr(variant, f'{field}_sk')


def generated(notification: EventNotification) -> bool:
    """A reminder of an event with the text it was planned with – not one edited by hand"""
    event, start, offset = notification.event, notification.occurrence_start, notification.offset_minutes
    if not event or not start or offset is None:
        return False
    return notification.message.strip() == render(event, start, send_time(start, offset)).strip()


def message_text(notification: EventNotification) -> str:
    """The row's own text. It was rendered for the planned send time; sent early (admin "Odoslať hneď") or late (Discord
    or the worker was down) its "(o 7 h)" would be wrong, so it is rendered again. A text edited by hand stays."""
    text, event, start = notification.message.strip(), notification.event, notification.occurrence_start
    if not text or not event or not start or notification.offset_minutes is None:
        return text
    planned, now = send_time(start, notification.offset_minutes), timezone.now()
    if abs(now - planned) > ON_TIME and text == render(event, start, planned).strip():
        return render(event, start, now).strip()
    return text


def channel_line(notification: EventNotification) -> str:
    """The message in the channel: one short line of plain text, no embed, no title, no footer (Gether 13. 11. 2026:
    "veľmi krátke, ideálne na jeden riadok, nech keď budú pribúdať upozornenia do kanála, nech to nie je chaotické").
    The event's own text (rendered when the row was planned – "Karuak Boss začína … (o 15 min)."), else the same
    sentence built here; a typed run adds its type and top reward, read at send time (also one set after the row was
    planned). The channel speaks the website's default language (Slovak on KD 1035)."""
    lang = site.default_lang()
    words = CHANNEL_WORDS.get(lang, CHANNEL_WORDS['sk'])
    text = message_text(notification)
    start = notification.event_start
    if not text:
        text = f'**{notification.title}**'
        if start:
            text += f' {words["starts"]} {when(start, lang, in_sentence=True)} ({until(start, timezone.now(), lang)}).'
    typed = notification.event_id and notification.occurrence_start
    variant = run_variant(notification.event, notification.occurrence_start) if typed else None
    if variant:
        max_reward = channel_text(variant, 'max_reward', lang)
        reward = f', {words["max_reward"]} {max_reward}' if max_reward else ''
        text += f' {words["type"]}: {channel_text(variant, "name", lang)}{reward}.'
    return text


def build_payload(notification: EventNotification) -> dict:
    role = mention_role_id(notification)
    mention = f'<@&{role}>' if role else ''
    allowed = {'parse': [], 'roles': [role] if role else []}
    # @everyone instead of the role (Gether 29. 10. 2026), read at send time like the run's type
    if notification.event and notification.event.mention_everyone:
        mention, allowed = '@everyone', {'parse': ['everyone']}
    content = f'{mention} {channel_line(notification)}'.strip()
    payload = {
        'username': site.site_name(),
        'content': content[:MAX_CONTENT],
        'allowed_mentions': allowed,
    }
    if settings.SITE_URL:
        payload['avatar_url'] = f'{settings.SITE_URL}/icons/icon-192.png'
    return payload


def send(payload: dict, url: str) -> None:
    try:
        request = urllib.request.Request(
            f'{url}?wait=true',
            data=json.dumps(payload).encode(),
            headers={
                'Content-Type': 'application/json',
                # Discord rejects the default Python user agent
                'User-Agent': site.user_agent(),
            },
            method='POST',
        )
    except ValueError:
        # the error quotes the address, which is a secret – never stored nor logged
        raise DiscordError('Adresa webhooku v .env nie je platná (má začínať https://)') from None
    try:
        # short: the admin's "Odoslať hneď" waits for it inside a gunicorn request
        with urllib.request.urlopen(request, timeout=8) as response:
            response.read()
    except urllib.error.HTTPError as exc:
        body = read_body(exc).decode(errors='replace')
        raise DiscordError(f'Discord odpovedal {exc.code}: {body}', temporary=exc.code >= 500 or exc.code == 429) from exc
    except urllib.error.URLError as exc:
        # urllib wraps only errors before the request was sent: safe to try again
        raise DiscordError(f'Discord je nedostupný: {exc.reason}', temporary=True) from exc
    except (OSError, http.client.HTTPException) as exc:
        # timeout or a dropped connection while waiting for the answer: the message may have been posted – a retry
        # could ping the channel twice
        raise DiscordError(f'{UNCERTAIN} ({exc.__class__.__name__})') from exc


def read_body(exc: urllib.error.HTTPError) -> bytes:
    """The start of an error answer; empty when reading it fails too (Discord down) – the status code decides."""
    try:
        return exc.read()[:300]
    except (OSError, http.client.HTTPException):
        return b''


def post(notification: EventNotification) -> None:
    url = settings.DISCORD_WEBHOOK_URL
    if not url:
        raise DiscordError('DISCORD_WEBHOOK_URL nie je nastavená v .env')
    send(build_payload(notification), url)


class Busy(Exception):
    """Discord is temporarily unavailable – the worker stops this tick and tries again on the next one."""


def deliver(notification: EventNotification, retry: bool = False) -> bool:
    """Sends one pending or failed notification and stores the outcome. Returns True on success.

    The row is claimed first (a conditional update), so the worker and the admin's "Odoslať hneď" never post it twice;
    the outcome is written with an update, so a row deleted meanwhile (replan) breaks nothing. `retry`: a temporary
    Discord error puts it back to pending and raises Busy (the worker tries again later) instead of marking it failed.
    """
    rows = EventNotification.objects.filter(pk=notification.pk)
    claimed = rows.filter(status__in=[EventNotification.Status.PENDING, EventNotification.Status.FAILED]).update(
        status=EventNotification.Status.SENT, sent_at=timezone.now(), error=''
    )
    if not claimed:
        return False  # sent, cancelled or deleted meanwhile
    text = message_text(notification)
    try:
        post(notification)
    except DiscordError as exc:
        log.warning('Discord notification %s failed: %s', notification.pk, exc)
        # sent early by hand while Discord was down: the message still goes at its own time
        ahead = notification.send_at > timezone.now()
        if exc.temporary and (retry or ahead):
            rows.update(status=EventNotification.Status.PENDING, sent_at=None, error=str(exc))
            if retry:
                raise Busy(str(exc)) from exc
            return False
        rows.update(status=EventNotification.Status.FAILED, sent_at=None, error=str(exc))
        return False
    except Exception as exc:
        # never left as sent without being sent
        rows.update(status=EventNotification.Status.FAILED, sent_at=None, error=f'Neočakávaná chyba ({type(exc).__name__}), pozri log.')
        raise
    if text != notification.message.strip():
        rows.update(message=text)  # the admin shows what the channel got
    return True


def outdated(notification: EventNotification, now) -> str:
    """Why a due reminder of an event makes no sense any more ('' = send it): the superadmin switched the event or its
    channel off, moved or cancelled the run, or the run has started. A notification without an event is never outdated.
    START_GRACE counts from `send_at`, so a time edited by hand (even after the start) is respected."""
    event, start = notification.event, notification.occurrence_start
    if not event or not start:
        return ''
    if not event.is_active or not event.notify_discord:
        return 'event alebo jeho kanál je vypnutý'
    if next(occurrences(event, start, start + timedelta(microseconds=1)), None) is None:
        return 'termín eventu sa zmenil'
    if now >= start and now > notification.send_at + START_GRACE:
        return 'event už začal'
    return ''


def send_due(now=None) -> int:
    """Sends every pending notification whose time has come. Returns how many were processed.

    A row cancelled or sent (admin) while the loop runs is skipped – deliver() claims each row first. While Discord is
    temporarily down the tick stops and the rest waits for the next one; past MAX_DELAY, or when its run is off or has
    started (outdated), a row is given up – an @everyone ping cannot be taken back.
    """
    now = now or timezone.now()
    due = EventNotification.objects.filter(status=EventNotification.Status.PENDING, send_at__lte=now)
    rows = list(due.select_related('event').order_by('send_at', 'pk'))
    # two reminders of the same run due at once (the worker was down, or both times fall on the same minute): one line
    # with @everyone is enough, the one closest to the start
    last = {(n.event_id, n.occurrence_start): n.pk for n in rows if generated(n)}
    count = 0
    for notification in rows:
        gone = outdated(notification, now)
        if gone or notification.send_at < now - MAX_DELAY:
            reason = ': '.join(filter(None, [gone, notification.error])) or 'worker v tom čase nebežal'
            missed = EventNotification.objects.filter(pk=notification.pk, status=EventNotification.Status.PENDING)
            if missed.update(status=EventNotification.Status.FAILED, error=f'Zmeškaná – {reason}'[:500]):
                count += 1
            continue
        closest = last.get((notification.event_id, notification.occurrence_start), notification.pk)
        if closest != notification.pk and generated(notification):
            EventNotification.objects.filter(pk=notification.pk, status=EventNotification.Status.PENDING).update(
                status=EventNotification.Status.CANCELLED, error='Vynechaná – naraz s ňou išla neskoršia pripomienka'
            )
            continue
        try:
            if deliver(notification, retry=True):
                count += 1
        except Busy:
            break
    return count
