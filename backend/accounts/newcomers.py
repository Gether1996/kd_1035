"""New players wait for the superadmin (Gether 12. 10. 2026: "pri prihlásení nového užívateľa ho budem musieť ja ako
superadmin schváliť na pridávanie marchov, vždy keď sa prihlási úplne nový užívateľ, mi pošli na Discord upozornenie").

A player signing in for the first time is saved with approved=False and announced=False (views.save_player). Every
tick the worker sends each superadmin in DISCORD_ADMIN_IDS a private message from the bot about such a player, with a
link to the Hráči list on /players where the superadmin approves them, and with DISCORD_PUBLIC_KEY a "Schváliť" button
that approves them right in Discord (discord_interactions.py). Players from before the approval count as announced and
approved (migration accounts/0023).

The web asks for the in-game name only after the first sign-in, so the message waits for it: a player is announced as
soon as they save the in-game name, or NAME_GRACE after the first sign-in without it ("zatiaľ nevyplnené").

Once the superadmin approves the player, the bot tells the player too (send_welcomes).
"""

import logging
from datetime import datetime, timedelta

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from config import site

from . import discord_bot, discord_interactions
from .discord_bot import plain
from .models import Player
from .notices import page_url
from .reminders import GOLD, DiscordPaused, Round

log = logging.getLogger(__name__)

# the superadmin's list of players (a page of its own since 20. 10. 2026, before /account#hraci)
PLAYERS_PAGE = '/players'
# the message once the player is approved (the button rewrote it)
GREEN = 0x3BA55D
# Discord components: an action row, a button; a green button
ROW, BUTTON = 1, 2
SUCCESS = 3
# a burst of sign-ins (an announcement on Discord) goes out over a few ticks
PER_TICK = 5
# how long the message waits for the player's in-game name
NAME_GRACE = timedelta(minutes=15)
# the superadmin not reachable (no common server with the bot, a changed token): the news waits, not longer than this
ANNOUNCE_WITHIN = timedelta(days=7)
# ... and is tried again this often (a new token restarts the worker, which tries at once)
UNREACHABLE_PAUSE = timedelta(hours=1)
unreachable_since: datetime | None = None
LANGS = {'sk': 'SK', 'cs': 'CZ', 'en': 'EN'}


def message(player: Player) -> dict:
    """The superadmin's message about a new player: with DISCORD_PUBLIC_KEY a "Schváliť" button under it. Approved
    (the button rewrites the message with this) it says so and has no button."""
    name = f'**{plain(player.ingame_name)}**' if player.ingame_name else 'zatiaľ nevyplnené'
    account = 'bez Discordu (meno v hre a heslo)' if player.local else f'<@{player.discord_id}> · {plain(player.username)}'
    lines = [
        f'Meno v hre: {name}',
        f'Discord: {account}',
        f'Jazyk: {LANGS.get(player.lang, player.lang.upper())}',
        '**Schválený** – môže pridávať marche a prihlášky na KvK.'
        if player.approved
        else 'Kým ho neschváliš, nemôže pridávať marche ani prihlášky na KvK.',
    ]
    if settings.SITE_URL:
        lines.append(f'[Zoznam Hráči]({settings.SITE_URL}{PLAYERS_PAGE})')
    embed = {
        'title': f'Nový hráč na webe: {plain(player.ingame_name or player.name)}'[:256],
        'description': '\n'.join(lines),
        'color': GREEN if player.approved else GOLD,
        'footer': {
            'text': f'{site.short_name()} · '
            + ('registrácia bez Discordu' if player.local else 'prvé prihlásenie cez Discord')
        },
    }
    buttons = []
    if discord_interactions.enabled() and not player.approved:
        buttons.append({'type': BUTTON, 'style': SUCCESS, 'label': 'Schváliť', 'custom_id': discord_interactions.approve_id(player)})
    return {'embeds': [embed], 'components': [{'type': ROW, 'components': buttons}] if buttons else []}


def announce_new_players(now: datetime | None = None) -> int:
    """Tells the superadmins about the players not announced yet. Returns how many players were announced.

    A player waits for their in-game name up to NAME_GRACE after the first sign-in. A player is claimed
    (announced=True in one UPDATE) before the message goes out, so a second worker never sends it twice. Discord rate
    limiting or down, or no superadmin reachable (the bot's token, no common server): the player is released and
    DiscordPaused stops the round until the next tick, for ANNOUNCE_WITHIN at most. Without a bot or a
    superadmin ID nobody can be told – all the players are marked announced at once, so no pile of old news arrives
    once the bot is set up.
    """
    global unreachable_since
    now = now or timezone.now()
    targets = [str(i) for i in settings.DISCORD_ADMIN_IDS if i]
    if not targets or not discord_bot.enabled():
        return Player.objects.filter(announced=False).update(announced=True)
    # too old by now, or approved on /players before the message went out: nothing to tell
    Player.objects.filter(announced=False).filter(Q(created_at__lt=now - ANNOUNCE_WITHIN) | Q(approved=True)).update(announced=True)
    if unreachable_since and now - unreachable_since < UNREACHABLE_PAUSE:
        return 0
    unreachable_since = None
    pending = (
        Player.objects.filter(announced=False)
        .filter(Q(ingame_name__gt='') | Q(created_at__lte=now - NAME_GRACE))
        .order_by('created_at')
    )
    count = 0
    for player in pending[:PER_TICK]:
        if not Player.objects.filter(pk=player.pk, announced=False).update(announced=True):
            continue  # another worker took it
        sent = maybe = False
        unreachable = None
        for target in targets:
            try:
                discord_bot.send_dm(target, message(player))
                sent = True
            except discord_bot.BotError as exc:
                if exc.temporary and not sent and not maybe:
                    # nobody has it yet: the next tick tries again (with more admins, one who got it – or may have –
                    # never gets it twice)
                    Player.objects.filter(pk=player.pk).update(announced=False)
                    log.warning('Discord unavailable, the new player waits for the next tick: %s', exc)
                    raise DiscordPaused from exc
                log.warning('New player %s not announced to %s: %s', player.pk, target, exc)
                if exc.blocked or exc.token:
                    unreachable = exc
                else:
                    maybe = True
        if unreachable and not sent and not maybe:
            Player.objects.filter(pk=player.pk).update(announced=False)
            unreachable_since = now
            raise DiscordPaused from unreachable
        count += 1
    return count


# the approved player's welcome (Gether's round of agents 14. 10. 2026: the player waiting for the approval otherwise
# never learns it came) – one DM in the player's language with a link to the overview of the own marches
WELCOME = {
    'sk': {
        'title': 'Si schválený na webe {site}',
        'text': 'Môžeš pridať marche a prihlášku na KvK.',
        'link': 'Pridať marche',
    },
    'cs': {
        'title': 'Jsi schválen na webu {site}',
        'text': 'Můžeš přidat marche a přihlášku na KvK.',
        'link': 'Přidat marche',
    },
    'en': {
        'title': 'You are approved on the {site} website',
        'text': 'You can add your marches and a KvK sign-up.',
        'link': 'Add marches',
    },
}


def welcome_message(player: Player) -> dict:
    t = site.pick(WELCOME, player.lang)
    lines = [t['text']]
    embed = {'title': t['title'].format(site=site.short_name()), 'color': GOLD, 'footer': {'text': site.short_name()}}
    if settings.SITE_URL:
        lines += ['', f'[{t["link"]}]({page_url(player.lang)})']
        embed['url'] = page_url(player.lang)
    embed['description'] = '\n'.join(lines)
    return {'embeds': [embed]}


def send_welcomes(now: datetime | None = None) -> int:
    """Tells the players the superadmin has just approved (Player.welcome_due, set by Player.approval_changed) that
    they can start. Returns how many messages went out.

    A player is claimed (welcome_due=False in one UPDATE) before the message goes out, so it is sent at most once. A
    player who switched the bot's messages off (remind_discord) gets nothing. Discord rate limiting or down: the player
    is released and DiscordPaused stops the round until the next tick; refused (DMs closed…) = never tried again.
    Without a bot every flag is cleared at once, so no pile of old messages arrives once the bot is set up.
    """
    if not discord_bot.enabled():
        Player.objects.filter(welcome_due=True).update(welcome_due=False)
        return 0
    # revoked before the tick is handled by approval_changed; a blocked account or a superadmin never gets it
    Player.objects.filter(welcome_due=True).filter(
        Q(approved=False) | Q(user__is_active=False) | Q(user__is_superuser=True)
    ).update(welcome_due=False)
    due = Player.objects.filter(welcome_due=True).order_by('pk')
    count = 0
    in_round = Round()
    for player in due[:PER_TICK]:
        if not Player.objects.filter(pk=player.pk, welcome_due=True).update(welcome_due=False):
            continue  # another worker took it
        if not player.remind_discord:
            continue
        try:
            discord_bot.send_dm(player.discord_id, welcome_message(player))
        except discord_bot.BotError as exc:
            if exc.temporary or exc.token:
                Player.objects.filter(pk=player.pk).update(welcome_due=True)
                log.warning('Discord unavailable, the welcome waits for the next tick: %s', exc)
                if in_round.stops(exc, player.pk):
                    raise DiscordPaused from exc
                continue
            log.info('Welcome of player %s not sent: %s', player.pk, 'DMs closed' if exc.blocked else exc)
            continue
        in_round.went()
        count += 1
    return count
