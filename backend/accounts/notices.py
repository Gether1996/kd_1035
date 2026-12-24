"""Discord DMs about the marches the KvK evaluation does not like (Gether 14. 10. 2026: "button na hromadné
odoslanie discord správy pre užívateľa, ktorý má nejakú chybu … kde je chyba a čo by asi mal zmeniť, s linkom").

Only what /marches shows the player in red (pair_check.march_checker): a pair without a secondary commander, a pair the
evaluation does not score (and, when it does, the other order – never the points or other partners, Gether: "nie,
len čo je zlé"), a formation the primary commander should not lead with and an armament bonus over its cap (Gether
19. 10. 2026, pair_check.ARMAMENT_CAPS), equipment or armaments not filled in (30. 10. 2026) and an armament with two
gold or blue inscriptions saved before v1.56.6 (3. 11. 2026). The superadmin sees a preview of every
player with such a march and the exact message, unticks whom they like and queues the rest; the worker sends PER_TICK a
tick, checking the marches again right before (fixed meanwhile = not sent, changed = the message as it is now).

A player who switched the bot's messages off (Player.remind_discord) gets nothing. The same problems are not queued
twice while a message waits, and the preview marks players already told about exactly these problems. Rows are kept
KEEP days (the privacy page says so).
"""

import hashlib
import json
import logging
from datetime import datetime, timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import prefetch_related_objects
from django.utils import timezone

from config import site
from guides.armory import armory, piece_name

from . import discord_bot
from .discord_bot import plain
from .models import APPROVED, MarchNotice, Player
from .names import name_key
from .pair_check import ARMAMENT_CAPS, PROBLEMS, march_checker
from .reminders import GOLD, DiscordPaused, Round

log = logging.getLogger(__name__)

PER_TICK = 5
KEEP = timedelta(days=30)
# a claimed message the worker never finished (it stopped mid-send) – marked failed, never sent twice
STUCK = timedelta(minutes=10)
# the overview of the own marches, where the player fixes them
MARCHES_PAGE = '/marches'
# one preview or one queue: more than the kingdom has players
MAX_PLAYERS = 500
# the armament bonuses as the game and the web name them (the same in both languages)
STAT_NAMES = {'attack': 'ATK', 'defense': 'DEF', 'health': 'HP', 'damage': 'All DMG'}

TEXTS = {
    'sk': {
        'title': 'Skontroluj svoje marche',
        'intro': 'Ahoj {name}, pri tvojich marchoch na webe je niečo, čo vo vyhodnocovaní KvK nesedí:',
        'march': '{n}. march',
        'solo': 'Chýba sekundárny commander – bez neho sa march vo vyhodnocovaní KvK nepočíta.',
        'swap': 'V tomto poradí sa pár nehodnotí – prehoď commanderov: {primary} + {secondary}.',
        'unknown': 'Tento pár sa vo vyhodnocovaní KvK nehodnotí – vyber iný pár.',
        'formation': 'Formácia {have}: {primary} má viesť {want}. Inscriptions sa viažu na formáciu – po zmene ich '
        'naklikaj znova.',
        'shared': 'HP {hp} + All DMG {damage} (každý zo 4 armamentov dá buď najviac 3,5 % HP, alebo 2 % All DMG)',
        'stats': 'Bonusy armamentov nad maximum: {stats}. Skontroluj ich v hre a oprav.',
        'gear': 'Chýba naklikaná výbava.',
        'armaments': 'Chýbajú armamenty – formácia, inscriptions a bonusy ATK, DEF, HP.',
        'rare': 'Na armamente {pieces} je viac zlatých či modrých inscriptions – nechaj na ňom len jednu.',
        'rares': 'Na armamentoch {pieces} je viac zlatých či modrých inscriptions – nechaj na každom len jednu.',
        'or': ' alebo ',
        'link': 'Opraviť v Prehľade marchov',
        'footer': '{site} · upozornenie od správcu webu',
        'blocked': 'Hráč nemá povolené súkromné správy alebo nie je na Discord serveri s botom.',
        'stuck': 'Odosielanie sa nedokončilo – skús znova.',
        'uncertain': 'Discord neodpovedal – správa mohla, ale nemusela prísť.',
        'kinds': {
            'infantry': 'pechota',
            'cavalry': 'jazda',
            'archer': 'lukostrelci',
            'leadership': 'leadership',
            'engineering': 'siege',
            'garrison': 'garrison',
            'conquering': 'rally',
        },
    },
    'cs': {
        'title': 'Zkontroluj své marche',
        'intro': 'Ahoj {name}, u tvých marchů na webu je něco, co ve vyhodnocování KvK nesedí:',
        'march': '{n}. march',
        'solo': 'Chybí sekundární commander – bez něj se march ve vyhodnocování KvK nepočítá.',
        'swap': 'V tomto pořadí se pár nehodnotí – prohoď commandery: {primary} + {secondary}.',
        'unknown': 'Tento pár se ve vyhodnocování KvK nehodnotí – vyber jiný pár.',
        'formation': 'Formace {have}: {primary} má vést {want}. Inscriptions se vážou na formaci – po změně je '
        'naklikej znovu.',
        'shared': 'HP {hp} + All DMG {damage} (každý ze 4 armamentů dá buď nejvýš 3,5 % HP, nebo 2 % All DMG)',
        'stats': 'Bonusy armamentů nad maximum: {stats}. Zkontroluj je ve hře a oprav.',
        'gear': 'Chybí naklikaná výbava.',
        'armaments': 'Chybí armamenty – formace, inscriptions a bonusy ATK, DEF, HP.',
        'rare': 'Na armamentu {pieces} je víc zlatých či modrých inscriptions – nech na něm jen jednu.',
        'rares': 'Na armamentech {pieces} je víc zlatých či modrých inscriptions – nech na každém jen jednu.',
        'or': ' nebo ',
        'link': 'Opravit v Přehledu marchů',
        'footer': '{site} · upozornění od správce webu',
        'blocked': 'Hráč nemá povolené soukromé zprávy nebo není na Discord serveru s botem.',
        'stuck': 'Odesílání se nedokončilo – zkus znovu.',
        'uncertain': 'Discord neodpověděl – zpráva mohla, ale nemusela přijít.',
        'kinds': {
            'infantry': 'pěchota',
            'cavalry': 'jízda',
            'archer': 'lučištníci',
            'leadership': 'leadership',
            'engineering': 'siege',
            'garrison': 'garrison',
            'conquering': 'rally',
        },
    },
    'en': {
        'title': 'Check your marches',
        'intro': 'Hi {name}, something in your marches on the website is off for the KvK evaluation:',
        'march': 'March {n}',
        'solo': 'The secondary commander is missing – without one the march does not count in the KvK evaluation.',
        'swap': 'The pair is not scored in this order – swap the commanders: {primary} + {secondary}.',
        'unknown': 'This pair is not scored in the KvK evaluation – pick another pair.',
        'formation': 'Formation {have}: {primary} should lead {want}. Inscriptions are tied to the formation – pick '
        'them again after changing it.',
        'shared': 'HP {hp} + All DMG {damage} (each of the 4 armaments gives either up to 3.5% HP or 2% All DMG)',
        'stats': 'Armament bonuses above the maximum: {stats}. Check them in game and fix them.',
        'gear': 'The equipment is not set up.',
        'armaments': 'The armaments are missing – formation, inscriptions and ATK, DEF, HP bonuses.',
        'rare': 'The armament {pieces} has more than one gold or blue inscription – keep only one on it.',
        'rares': 'The armaments {pieces} have more than one gold or blue inscription – keep only one on each.',
        'or': ' or ',
        'link': 'Fix it in March overview',
        'footer': '{site} · a notice from the website admin',
        'blocked': 'The player does not allow direct messages or is not on a Discord server with the bot.',
        'stuck': 'Sending did not finish – try again.',
        'uncertain': 'Discord did not answer – the message may or may not have arrived.',
        'kinds': {
            'infantry': 'infantry',
            'cavalry': 'cavalry',
            'archer': 'archers',
            'leadership': 'leadership',
            'engineering': 'siege',
            'garrison': 'garrison',
            'conquering': 'rally',
        },
    },
}


def texts(lang: str) -> dict:
    return site.pick(TEXTS, lang)


def formation_name(formation_id: str) -> str:
    names = {f['id']: f['name'] for f in armory()['formations']}
    return names.get(formation_id, formation_id)


def percent(value, lang: str = 'sk') -> str:
    """24.0 → "24 %", 9.7 → "9,7 %" – "9.7%" in English (like the web)"""
    number = format(Decimal(str(value)).normalize(), 'f')
    return f'{number}%' if lang == 'en' else f'{number.replace(".", ",")} %'


def over_cap_text(p: dict, lang: str = 'sk') -> str:
    """"All DMG 24 % (max 8 %)" for each bonus over its cap; HP and All DMG that cannot be at once are one part"""
    own = [stat for stat in p['stats_problem'] if p['stats'][stat] > ARMAMENT_CAPS[stat]]
    parts = [
        f'{STAT_NAMES[stat]} {percent(p["stats"][stat], lang)} (max {percent(ARMAMENT_CAPS[stat], lang)})'
        for stat in own
    ]
    if len(own) < len(p['stats_problem']):
        values = {'hp': percent(p['stats']['health'], lang), 'damage': percent(p['stats']['damage'], lang)}
        parts.append(texts(lang)['shared'].format(**values))
    return ', '.join(parts)


def problems_of(player: Player, check) -> list[dict]:
    """The player's marches with a red border on /marches (marchHasProblem in core/kvk-api.ts), in their order"""
    found = []
    for march in sorted(player.marches.all(), key=lambda m: (m.position, m.pk)):
        result = check(march)
        if any(result[key] for key in PROBLEMS):
            found.append(
                {
                    'id': march.pk,
                    'position': march.position,
                    'kind': march.kind,
                    'primary': march.primary,
                    'secondary': march.secondary,
                    'formation': march.formation,
                    # the bonuses over their cap as typed in
                    'stats': {stat: getattr(march, stat) for stat in result['stats_problem'] or []},
                    **result,
                }
            )
    return found


def fingerprint(problems: list[dict]) -> str:
    """What exactly is wrong – another pair with the same kind of problem is a new one to tell. The bonuses over their
    cap, what is not filled in and the armaments with two gold or blue inscriptions are added only when there are
    some, so a fingerprint from before them stays the same."""
    keys = ('id', 'kind', 'primary', 'secondary', 'formation', 'pair_problem', 'formation_problem')
    data = [
        [p[k] if k != 'formation_problem' else sorted(p[k] or []) for k in keys]
        + ([p['stats_problem']] if p.get('stats_problem') else [])
        + ([{'gear': p['gear_problem']}] if p.get('gear_problem') else [])
        + ([{'rare': p['inscription_problem']}] if p.get('inscription_problem') else [])
        for p in problems
    ]
    return hashlib.sha1(json.dumps(data, ensure_ascii=False).encode()).hexdigest()


def lines(player: Player, problems: list[dict], markdown: bool = True) -> list[str]:
    """The message: a line per march and what to do about it; markdown off = the plain text of the preview"""
    t = texts(player.lang)
    name = (lambda s: plain(s)) if markdown else (lambda s: s)
    bold = (lambda s: f'**{s}**') if markdown else (lambda s: s)
    out = [t['intro'].replace('{name}', name(player.ingame_name or player.name))]
    for p in problems:
        pair = ' + '.join(name(c) for c in (p['primary'], p['secondary']) if c)
        kind = t['kinds'].get(p['kind'], p['kind'])
        out.append('')
        out.append(f'{bold(t["march"].replace("{n}", str(p["position"])))} · {kind} · {pair}')
        if p['pair_problem'] == 'solo':
            out.append(f'• {t["solo"]}')
        elif p['pair_problem'] == 'unknown':
            if (p['pair_hint'] or {}).get('swap'):
                swap = t['swap'].replace('{primary}', name(p['secondary'])).replace('{secondary}', name(p['primary']))
                out.append(f'• {swap}')
            else:
                out.append(f'• {t["unknown"]}')
        if p['formation_problem']:
            want = t['or'].join(formation_name(f) for f in p['formation_problem'])
            out.append(
                '• '
                + t['formation']
                .replace('{have}', formation_name(p['formation']))
                .replace('{primary}', name(p['secondary'] if (p['pair_hint'] or {}).get('swap') else p['primary']))
                .replace('{want}', want)
            )
        if p.get('stats_problem'):
            out.append(f'• {t["stats"].replace("{stats}", over_cap_text(p, player.lang))}')
        for part in p.get('gear_problem') or []:
            out.append(f'• {t[part]}')
        if p.get('inscription_problem'):
            pieces = ', '.join(piece_name(piece) for piece in p['inscription_problem'])
            out.append(f'• {t["rares" if len(p["inscription_problem"]) > 1 else "rare"].replace("{pieces}", pieces)}')
    return out


# Discord takes 4096 characters
MAX_BODY = 4000


def page_url(lang: str) -> str:
    return f'{settings.SITE_URL}{site.prefix(lang)}{MARCHES_PAGE}'


def message(player: Player, problems: list[dict]) -> dict:
    t = texts(player.lang)
    body = lines(player, problems)
    link = ['', f'[{t["link"]}]({page_url(player.lang)})'] if settings.SITE_URL else []
    while len('\n'.join(body + link)) > MAX_BODY:  # too long for Discord: whole marches from the end, never the link
        body = body[: len(body) - 1 - body[::-1].index('')] if '' in body else [body[0][: MAX_BODY - 200]]
    body += link
    embed = {
        'title': t['title'],
        'description': '\n'.join(body),
        'color': GOLD,
        'footer': {'text': t['footer'].format(site=site.short_name())},
    }
    if settings.SITE_URL:
        embed['url'] = page_url(player.lang)
    return {'embeds': [embed]}


def players_with_problems() -> list[tuple[Player, list[dict]]]:
    check = march_checker()
    players = (
        # nobody sees the marches of an un-approved player, and they could not fix them
        Player.objects.filter(APPROVED, user__is_active=True, marches__isnull=False)
        .distinct()
        .prefetch_related('marches')
        .order_by('ingame_name', 'global_name', 'username')
    )
    found = [(p, problems_of(p, check)) for p in players]
    return [(p, problems) for p, problems in found if problems][:MAX_PLAYERS]


def preview() -> list[dict]:
    """GET /api/marches/notices/: every player with a red march, the message, whether the bot may write to them and
    what happened to the last one"""
    rows = []
    found = players_with_problems()
    prefetch_related_objects([player for player, _ in found], 'march_notices')
    for player, problems in found:
        current = fingerprint(problems)
        notices = player.march_notices.all()
        last = max(notices, key=lambda n: n.created_at, default=None)
        sent = [n for n in notices if n.fingerprint == current and n.state == MarchNotice.State.SENT and n.sent_at]
        told = max(sent, key=lambda n: n.sent_at, default=None)
        rows.append(
            {
                'id': player.pk,
                'name': player.name,
                'ingame_name': player.ingame_name,
                'avatar_url': player.avatar_url,
                'marches': len(problems),
                'text': '\n'.join(lines(player, problems, markdown=False)),
                # the player switched the bot's messages off
                'muted': not player.remind_discord,
                # without Discord: the bot cannot write, the player sees the red marches on /marches
                'local': player.local,
                'told_at': told.sent_at.isoformat() if told else None,
                'last': (
                    {
                        'state': last.state,
                        'at': (last.sent_at or last.created_at).isoformat(),
                        'error': last.error,
                    }
                    if last
                    else None
                ),
            }
        )
    return sorted(rows, key=lambda r: name_key(r['ingame_name'] or r['name']))


def queue(ids: list[int], by) -> int:
    """The players picked in the preview, checked again: still a red march, the bot may write to them and no message
    of theirs is waiting. Returns how many were queued."""
    wanted = set(ids)
    queued = 0
    with transaction.atomic():
        for player, problems in players_with_problems():
            if player.pk not in wanted or not player.remind_discord:
                continue
            if player.march_notices.filter(state=MarchNotice.State.PENDING).exists():
                continue
            MarchNotice.objects.create(
                player=player,
                fingerprint=fingerprint(problems),
                text='\n'.join(lines(player, problems, markdown=False)),
                created_by=by,
            )
            queued += 1
    log.info('March notices queued: %s', queued)
    return queued


def send_march_notices(now: datetime | None = None) -> int:
    """The worker: the waiting messages, PER_TICK a tick. Each is claimed in one UPDATE first (a second worker never
    sends it too); the player and the marches are checked again – fixed meanwhile = skipped, else the message as they
    are now. Discord rate limiting or down: the claim is released and DiscordPaused stops the round. Returns how many
    were sent."""
    now = now or timezone.now()
    MarchNotice.objects.filter(created_at__lt=now - KEEP).delete()
    for stuck in MarchNotice.objects.filter(state=MarchNotice.State.PENDING, claimed_at__lt=now - STUCK):
        stuck.state, stuck.error = MarchNotice.State.FAILED, texts(site.default_lang())['stuck']
        stuck.save(update_fields=['state', 'error'])
    if not discord_bot.enabled():
        return 0
    sent = 0
    in_round = Round()
    check = march_checker()
    waiting = MarchNotice.objects.filter(state=MarchNotice.State.PENDING, claimed_at__isnull=True).order_by('created_at')
    for notice in waiting.select_related('player__user')[:PER_TICK]:
        if not MarchNotice.objects.filter(pk=notice.pk, claimed_at__isnull=True).update(claimed_at=now):
            continue  # another worker took it
        player = notice.player
        problems = problems_of(player, check)
        # un-approved or blocked since it was queued: /marches would not let them in
        allowed = player.may_post and player.user.is_active
        if not problems or not player.remind_discord or not allowed:
            notice.state = MarchNotice.State.SKIPPED
            notice.save(update_fields=['state'])
            continue
        notice.fingerprint = fingerprint(problems)
        notice.text = '\n'.join(lines(player, problems, markdown=False))
        try:
            discord_bot.send_dm(player.discord_id, message(player, problems))
        except discord_bot.BotError as exc:
            if exc.temporary or exc.token:  # nothing was posted (send_dm)
                MarchNotice.objects.filter(pk=notice.pk).update(claimed_at=None)
                log.warning('Discord unavailable, the march notice waits for the next tick: %s', exc)
                if in_round.stops(exc, player.pk):
                    raise DiscordPaused from exc
                continue
            notice.state = MarchNotice.State.FAILED
            known = 'blocked' if exc.blocked else 'uncertain' if str(exc) == discord_bot.UNCERTAIN_MESSAGE else None
            notice.error = (texts(site.default_lang())[known] if known else str(exc))[:200]
            notice.save(update_fields=['state', 'error', 'fingerprint', 'text'])
            log.warning('March notice %s not sent: %s', notice.pk, exc)
            continue
        in_round.went()
        notice.state, notice.sent_at = MarchNotice.State.SENT, timezone.now()
        notice.save(update_fields=['state', 'sent_at', 'fingerprint', 'text'])
        sent += 1
    return sent
