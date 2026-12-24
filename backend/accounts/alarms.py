"""One-off alarms of players ("my shield ends in 7 h 30 min, remind me 15 min before"), set on /reminders and sent
as a Discord DM from the bot – the same channel as the event reminders (reminders.py).

The worker takes an alarm by setting sent_at in one UPDATE before sending, so it never goes out twice, also with a
second worker. An alarm the worker missed by more than WINDOW (it was down) is closed unsent. Sent alarms are deleted a
day later (the privacy page says so).
"""

import logging
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from config import site
from kingdom.discord_time import until, when

from . import discord_bot
from .models import Alarm
from .reminders import GOLD, REMINDERS_PAGE, WINDOW, DiscordPaused, Round

log = logging.getLogger(__name__)

KEEP_SENT = timedelta(days=1)
# /reminders#alarms
ANCHOR = 'alarms'
# the error of an alarm the worker missed (admin only)
MISSED = 'Worker nebežal, budík sa neposlal.'
# not a failed delivery: the player did not want it
OFF = 'Hráč má správy bota vypnuté.'

TEXTS = {
    'sk': {
        'title': 'Budík',
        'at': 'Čas: {at} ({relative})',
        'manage': 'Moje budíky',
        'footer': '{site} · budík si nastavil na webe v časti Pripomienky eventov',
    },
    'cs': {
        'title': 'Budík',
        'at': 'Čas: {at} ({relative})',
        'manage': 'Moje budíky',
        'footer': '{site} · budík sis nastavil na webu v části Připomínky eventů',
    },
    'en': {
        'title': 'Alarm',
        'at': 'Time: {at} ({relative})',
        'manage': 'My alarms',
        'footer': '{site} · you set this alarm on the website under Event reminders',
    },
}


def message(alarm: Alarm, lang: str) -> dict:
    """An embed like the event reminders: the player's text as the title, the time written out in their language."""
    t = site.pick(TEXTS, lang)
    lines = [t['at'].format(at=when(alarm.target_at, lang), relative=until(alarm.target_at, timezone.now(), lang))]
    if settings.SITE_URL:
        lines.append(f'[{t["manage"]}]({settings.SITE_URL}{site.prefix(lang)}{REMINDERS_PAGE}#{ANCHOR})')
    embed = {
        'title': (discord_bot.plain(alarm.note) or t['title'])[:256],
        'description': '\n'.join(lines),
        'color': GOLD,
        'footer': {'text': t['footer'].format(site=site.short_name())},
    }
    return {'embeds': [embed]}


def send_alarms(now=None) -> int:
    """Sends every due alarm (remind_at in (now − WINDOW, now]). Returns how many were attempted.

    Players who switched the bot's messages off get nothing (the page warns them); without DISCORD_BOT_TOKEN the
    channel is off and the alarms wait.
    """
    now = now or timezone.now()
    # closed also while the bot is off: /reminders would show them as waiting forever
    over = Alarm.objects.filter(sent_at__isnull=True, remind_at__lte=now - WINDOW)
    over.filter(player__remind_discord=False).update(sent_at=now, error=OFF)
    over.update(sent_at=now, error=MISSED)
    if not discord_bot.enabled():
        return 0
    due = Alarm.objects.filter(
        sent_at__isnull=True,
        remind_at__lte=now,
        player__user__is_active=True,
        player__remind_discord=True,
    ).select_related('player')
    attempted = 0
    in_round = Round()
    for alarm in due:
        # take it: another worker that got here first leaves 0 rows to update
        if not Alarm.objects.filter(pk=alarm.pk, sent_at__isnull=True).update(sent_at=now):
            continue
        attempted += 1
        try:
            discord_bot.send_dm(alarm.player.discord_id, message(alarm, alarm.player.lang))
            alarm.ok = True
            in_round.went()
        except discord_bot.BotError as exc:
            if exc.temporary or exc.token:
                Alarm.objects.filter(pk=alarm.pk).update(sent_at=None)
                log.warning('Discord unavailable, alarms wait for the next tick: %s', exc)
                if in_round.stops(exc, alarm.player_id):
                    raise DiscordPaused from exc
                continue
            alarm.error = str(exc)[:300]
        except Exception:  # one broken alarm must not stop the others
            log.exception('Alarm %s for player %s failed', alarm.pk, alarm.player_id)
            alarm.error = 'Neočakávaná chyba, pozri log workera.'
        if alarm.error:
            log.warning('Alarm %s for player %s: %s', alarm.pk, alarm.player_id, alarm.error)
        Alarm.objects.filter(pk=alarm.pk).update(ok=alarm.ok, error=alarm.error)
    return attempted


def prune_alarms(now=None) -> int:
    """Sent (or missed) alarms older than a day – personal data without a purpose."""
    now = now or timezone.now()
    return Alarm.objects.filter(sent_at__lt=now - KEEP_SENT).delete()[0]
