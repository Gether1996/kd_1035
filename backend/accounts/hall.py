"""The Hall of Fame on /hall-of-fame (Gether 28. 10. 2026): players the kingdom is proud of, one on the pedestal of each
category, and the mascots' corner (two names under a painting of two clowns, for fun). Approved players see it; only the
superadmin fills it in (a player of the website or just a name, a short reason in SK/CZ, a photo).

Photos are personal: they live in PRIVATE_MEDIA_ROOT/hall (never in MEDIA_ROOT that nginx serves to anyone, never in
git), come back re-encoded (no EXIF, at most PHOTO_SIZE px) and are served only to approved players by photo().
"""

import io
import secrets
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from PIL import Image, ImageOps
from rest_framework import serializers
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response

from config import site
from config.parsers import SafeJSONParser
from kingdom.discord import GOLD, UNCERTAIN, DiscordError, send
from kingdom.models import FIRST_YEAR, LAST_YEAR

from .discord_bot import plain
from .kvk_views import IsSuperuser
from .march_views import IsApprovedPlayer
from .models import HallArchive, HallArchiveEntry, HallEntry, HallFortsWeek, Player
from .reminder_views import WriteThrottle

FOLDER = 'hall'
# one champion on the pedestal of a category (Gether 28. 10. 2026: "vždy bude len 1 top hráč za kategóriu"), two
# mascots in their corner
PLACES = {category: 1 for category in HallEntry.Category.values} | {
    # to chase (Gether 28. 10. 2026: "nech je to motivačné"): the fort destroyers of the last week – up to 5 since
    # 7. 11. 2026 ("top 5 na forty, ale nemusí to byť pravidlo … akýkoľvek počet up to 5")
    HallEntry.Category.FORTS: 5,
    # the KP a top 5 (Gether 28. 10. 2026: "aby som zmestil top 5")
    HallEntry.Category.KP: 5,
    # the best equipment of Top 5 equip (3. 11. 2026): a place per troop type – 1 infantry, 2 cavalry, 3 archers
    HallEntry.Category.EQUIPMENT: 3,
    HallEntry.Category.MASCOT: 2,
    # the other corner: the three zeroed most in the last KvK (Gether 28. 10. 2026: "top 3 ZERO minulého KvK")
    HallEntry.Category.ZERO: 3,
}
PHOTO_SIZE = 900
PHOTO_MAX_BYTES = 10 * 1024 * 1024


def root() -> Path:
    return Path(settings.PRIVATE_MEDIA_ROOT)


def remove_photo(relative: str) -> None:
    # moved to another place meanwhile (the whole ranking saved at the same moment)
    if HallEntry.objects.filter(photo=relative).exists():
        return
    # only a file of the hall's folder – never a path a row could point elsewhere
    path = (root() / relative).resolve()
    if path.parent == (root() / FOLDER).resolve():
        path.unlink(missing_ok=True)


def shown_name(entry: HallEntry) -> str:
    """the name on the page: the one typed in, else the player's in-game name, else their Discord name"""
    if entry.name:
        return entry.name
    if entry.player:
        return entry.player.ingame_name or entry.player.name
    return ''


def version(entry: HallEntry | None) -> str:
    """what the editor sends back as ?seen= – a new one with every save of the place, '' = nobody stands there"""
    return entry.updated_at.strftime('%Y%m%d%H%M%S%f') if entry else ''


def rewritten(request, entries: list[HallEntry | None]) -> Response | None:
    """409 when the places changed since the editor loaded them (?seen= of each, joined by commas): a page left open
    would put a photo on the player who stands there now, or the old one back. A request without `seen` is taken as it is
    (the skill prepis-top-forty reads the hall right before)."""
    seen = request.query_params.get('seen')
    if seen is None or seen == ','.join(version(entry) for entry in entries):
        return None
    return Response({'detail': 'changed'}, status=409)


def entry_data(entry: HallEntry, superuser: bool = False) -> dict:
    data = {
        'id': entry.pk,
        'category': entry.category,
        'place': entry.place,
        'name': shown_name(entry),
        'avatar_url': entry.player.avatar_url if entry.player else '',
        # the file name changes with each upload – the browser may keep it
        'photo': f'/api/hall/photos/{entry.pk}/?v={Path(entry.photo).stem[-8:]}' if entry.photo else '',
        'note': {'sk': entry.note_sk, 'cs': entry.note_cs or entry.note_sk},
        'count': entry.count,
    }
    if superuser:
        # what the editor fills in again
        data |= {
            'player': entry.player_id,
            'custom_name': entry.name,
            'note_sk': entry.note_sk,
            'note_cs': entry.note_cs,
            'version': version(entry),
        }
    return data


class EntrySerializer(serializers.Serializer):
    player = serializers.PrimaryKeyRelatedField(queryset=Player.objects.all(), allow_null=True, required=False)
    name = serializers.CharField(max_length=40, allow_blank=True, required=False, trim_whitespace=True)
    note_sk = serializers.CharField(max_length=120, allow_blank=True, required=False, trim_whitespace=True)
    note_cs = serializers.CharField(max_length=120, allow_blank=True, required=False, trim_whitespace=True)
    # forts or kill points as the superadmin writes them – "250", "1.37B"
    count = serializers.CharField(max_length=24, allow_blank=True, required=False, trim_whitespace=True)

    def validate(self, data):
        if not data.get('player') and not data.get('name'):
            raise serializers.ValidationError({'name': 'required'})
        return data


class RankedSerializer(EntrySerializer):
    # the id of an entry of the same category whose photo moves here with its player
    photo_from = serializers.IntegerField(required=False, allow_null=True)


class RankingSerializer(serializers.Serializer):
    # null = an empty place (the best equipment: a troop type nobody has scored in yet stays empty)
    entries = serializers.ListField(child=RankedSerializer(allow_null=True), allow_empty=False)

    def validate_entries(self, entries):
        if not any(entries):
            raise serializers.ValidationError('empty')
        return entries


def place_of(category: str, place: int) -> tuple[str, int]:
    if category not in PLACES or not 1 <= place <= PLACES[category]:
        raise Http404
    return category, place


def locked(category: str) -> Response | None:
    """The fort destroyers posted to Discord stay as posted until they are archived (Gether 7. 11. 2026)"""
    if category == HallEntry.Category.FORTS and HallFortsWeek.load().published_at:
        return Response({'detail': 'published'}, status=409)
    return None


def week_data(week: HallFortsWeek, superuser: bool) -> dict:
    data = {'from': week.week_from, 'to': week.week_to}
    if superuser:
        data |= {'published_at': week.published_at, 'webhook': bool(settings.DISCORD_HALL_WEBHOOK_URL)}
    return data


@never_cache
@api_view(['GET'])
@permission_classes([IsApprovedPlayer])
def hall(request):
    """Every filled place, in order, and the archive (Sieň legiend), newest first. The superadmin also gets what the
    editor needs and the number of places."""
    superuser = request.user.is_superuser
    entries = HallEntry.objects.select_related('player')
    data = {
        'entries': [entry_data(e, superuser) for e in entries],
        'archive': archives(),
        # the week of the fort destroyers ("27. 10. – 2. 11."); the superadmin also whether it was posted
        'forts_week': week_data(HallFortsWeek.load(), superuser),
    }
    if superuser:
        data['places'] = PLACES
    return Response(data)


@api_view(['PUT', 'DELETE'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def place(request, category, place):
    """PUT {player?, name?, note_sk?, note_cs?}: who stands on the place (a player of the website or a name – at least
    one). The photo stays while the same person does – somebody else never gets their face. DELETE: the place empty
    again, its photo too. ?seen= (rewritten): 409 `changed`."""
    category, place = place_of(category, place)
    if refused := locked(category):
        return refused
    if request.method == 'DELETE':
        with transaction.atomic():
            entry = HallEntry.objects.select_for_update().filter(category=category, place=place).first()
            # emptied elsewhere already: as wanted
            if entry and (refused := rewritten(request, [entry])):
                return refused
            HallEntry.objects.filter(category=category, place=place).delete()
        return Response(status=204)
    serializer = EntrySerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    data = serializer.validated_data
    player, name = data.get('player'), data.get('name', '')
    defaults = {
        'player': player,
        'name': name,
        'note_sk': data.get('note_sk', ''),
        'note_cs': data.get('note_cs', ''),
        'count': data.get('count', ''),
    }
    old = ''
    with transaction.atomic():
        before = HallEntry.objects.select_for_update().filter(category=category, place=place).first()
        if refused := rewritten(request, [before]):
            return refused
        # with a player the name is only how the page calls them, without one it is the person
        if before and (before.player_id != (player and player.pk) or (player is None and before.name != name)):
            old = before.photo
            defaults['photo'] = ''
        entry, _ = HallEntry.objects.update_or_create(category=category, place=place, defaults=defaults)
    if old:
        remove_photo(old)
    return Response(entry_data(entry, superuser=True))


@api_view(['PUT'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def ranking(request, category):
    """PUT {entries: [{player?, name?, note_sk?, note_cs?, count?, photo_from?} | null, …]}: the whole ranking of a
    category at once, place 1 first (the weekly fort destroyers from a screenshot of the game – Gether 29. 10. 2026,
    /prepis-top-forty; the best equipment from Top 5 equip, where null leaves the place of a troop type empty). A photo
    moves with its player (`photo_from` = their entry before); null places and places after the list become empty and
    photos nobody keeps are deleted."""
    if category not in PLACES:
        raise Http404
    if refused := locked(category):
        return refused
    serializer = RankingSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    ranked = serializer.validated_data['entries']
    if len(ranked) > PLACES[category]:
        return Response({'entries': 'too_many'}, status=400)
    # one photo file on two places: emptying one of them would delete the other's photo
    moved = [data['photo_from'] for data in ranked if data and data.get('photo_from') is not None]
    if len(moved) != len(set(moved)):
        return Response({'entries': 'photo_twice'}, status=400)
    empty = [place for place, data in enumerate(ranked, start=1) if not data]
    with transaction.atomic():
        now = list(HallEntry.objects.select_for_update().filter(category=category).order_by('place'))
        if refused := rewritten(request, now):
            return refused
        before = {entry.pk: entry.photo for entry in now}
        kept = []
        for place, data in enumerate(ranked, start=1):
            if not data:
                continue
            photo = before.get(data.get('photo_from'), '')
            kept.append(photo)
            HallEntry.objects.update_or_create(
                category=category,
                place=place,
                defaults={
                    'player': data.get('player'),
                    'name': data.get('name', ''),
                    'note_sk': data.get('note_sk', ''),
                    'note_cs': data.get('note_cs', ''),
                    'count': data.get('count', ''),
                    'photo': photo,
                },
            )
        # the null places and the places after the list: emptied without their photos (moved ones are cleared first,
        # so the delete signal does not remove a file another place now shows)
        rest = HallEntry.objects.filter(Q(place__gt=len(ranked)) | Q(place__in=empty), category=category)
        rest.update(photo='')
        rest.delete()
    for photo in set(before.values()) - set(kept):
        if photo:
            remove_photo(photo)
    entries = HallEntry.objects.filter(category=category).select_related('player').order_by('place')
    return Response({'entries': [entry_data(e, superuser=True) for e in entries]})


@api_view(['POST', 'DELETE'])
@permission_classes([IsSuperuser])
@parser_classes([MultiPartParser, SafeJSONParser])
@throttle_classes([WriteThrottle])
def place_photo(request, category, place):
    """POST multipart `photo`: the place's photo (a JPEG, PNG, WebP… – stored as WebP, at most PHOTO_SIZE px, without
    its metadata). DELETE: no photo (the player's Discord avatar shows again)."""
    category, place = place_of(category, place)
    if refused := locked(category):
        return refused
    entry = HallEntry.objects.filter(category=category, place=place).first()
    if refused := rewritten(request, [entry]):
        return refused
    if entry is None:
        raise Http404
    loaded, old = entry.updated_at, entry.photo
    if request.method == 'DELETE':
        entry.photo = ''
    else:
        upload = request.FILES.get('photo')
        if not upload:
            return Response({'photo': 'required'}, status=400)
        if upload.size > PHOTO_MAX_BYTES:
            return Response({'photo': 'too_big'}, status=400)
        try:
            with Image.open(upload) as image:
                image = ImageOps.exif_transpose(image).convert('RGB')
                image.thumbnail((PHOTO_SIZE, PHOTO_SIZE))
                buffer = io.BytesIO()
                image.save(buffer, 'WEBP', quality=84)
        except Exception:  # damaged files: every format of Pillow raises something else (ValueError, SyntaxError…)
            return Response({'photo': 'invalid'}, status=400)
        folder = root() / FOLDER
        folder.mkdir(parents=True, exist_ok=True)
        relative = f'{FOLDER}/{category}-{place}-{secrets.token_hex(8)}.webp'
        (root() / relative).write_bytes(buffer.getvalue())
        entry.photo = relative
    with transaction.atomic():
        # another player saved here while the picture was being made: never their face
        if not HallEntry.objects.select_for_update().filter(pk=entry.pk, updated_at=loaded).exists():
            if entry.photo:
                remove_photo(entry.photo)
            return Response({'detail': 'changed'}, status=409)
        entry.save(update_fields=['photo', 'updated_at'])
    if old and old != entry.photo:
        remove_photo(old)
    return Response(entry_data(entry, superuser=True))


@api_view(['GET'])
@permission_classes([IsApprovedPlayer])
def photo(request, entry_id):
    """A place's photo – approved players only, kept by their browser (the address changes with a new photo)."""
    entry = get_object_or_404(HallEntry, pk=entry_id)
    if not entry.photo:
        raise Http404
    path = (root() / entry.photo).resolve()
    if path.parent != (root() / FOLDER).resolve() or not path.is_file():
        raise Http404
    response = FileResponse(path.open('rb'), content_type='image/webp')
    response['Cache-Control'] = 'private, max-age=2592000'
    return response


# ---------------------------------------------------------------- Sieň legiend


def archives() -> list[dict]:
    """The archived halls, newest first – names, numbers and reasons as they were, never a photo or an account"""
    return [
        {
            'id': archive.pk,
            'label': archive.label,
            'week_from': archive.week_from,
            'week_to': archive.week_to,
            'created_at': archive.created_at,
            'entries': [
                {
                    'category': e.category,
                    'place': e.place,
                    'name': e.name,
                    'count': e.count,
                    'note': {'sk': e.note_sk, 'cs': e.note_cs or e.note_sk},
                }
                for e in archive.entries.all()
            ],
        }
        for archive in HallArchive.objects.prefetch_related('entries')
    ]


class ArchiveSerializer(serializers.Serializer):
    # "KvK 3", "Týždeň 44"
    label = serializers.CharField(max_length=40, trim_whitespace=True)
    categories = serializers.ListField(
        child=serializers.ChoiceField(choices=HallEntry.Category.values), allow_empty=False, max_length=len(PLACES)
    )


@api_view(['POST'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def archive(request):
    """POST {label, categories}: copies the filled places of the categories into a new archive (Gether 3. 11. 2026 –
    the champions of a past KvK or week are not lost when the hall is rewritten). Later edits of the hall and deleted
    accounts do not change it."""
    serializer = ArchiveSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    data = serializer.validated_data
    entries = [
        e for e in HallEntry.objects.select_related('player').filter(category__in=data['categories']) if shown_name(e)
    ]
    if not entries:
        return Response({'categories': 'empty'}, status=400)
    with transaction.atomic():
        saved = HallArchive.objects.create(label=data['label'])
        HallArchiveEntry.objects.bulk_create(
            HallArchiveEntry(
                archive=saved,
                category=e.category,
                place=e.place,
                name=shown_name(e)[:64],
                count=e.count,
                note_sk=e.note_sk,
                note_cs=e.note_cs,
            )
            for e in entries
        )
    return Response({'archive': archives()}, status=201)


class ArchiveEditSerializer(serializers.Serializer):
    """The name and the days of a saved archive, set by hand (Gether 16. 11. 2026: "sprav mi to ručne editovateľné") –
    any days, not only a Monday-to-Sunday week; both or neither."""

    label = serializers.CharField(max_length=40, trim_whitespace=True)
    week_from = serializers.DateField(allow_null=True)
    week_to = serializers.DateField(allow_null=True)

    def validate(self, data):
        if 'week_from' not in data and 'week_to' not in data:
            return data
        start, end = data.get('week_from'), data.get('week_to')
        if bool(start) != bool(end) or (start and end < start):
            raise serializers.ValidationError({'week': 'range'})
        return data


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def archive_delete(request, archive_id):
    """PATCH {label?, week_from + week_to?}: the archive's name and days, only what was changed; DELETE: the archive with all its names"""
    archive = get_object_or_404(HallArchive, pk=archive_id)
    if request.method == 'DELETE':
        archive.delete()
        return Response(status=204)
    serializer = ArchiveEditSerializer(data=request.data, partial=True)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    data = serializer.validated_data
    for name, value in data.items():
        setattr(archive, name, value)
    archive.save(update_fields=list(data))
    return Response({'archive': archives()})


# ---------------------------------------------------------------- the week of the fort destroyers (Gether 7. 11. 2026)


def days(start, end, lang: str = 'sk') -> str:
    """'27. 10. – 2. 11. 2026' ('27 Oct – 2 Nov 2026' in English) – the year once at the end, at the start too when the
    week crosses New Year"""
    if not start or not end:
        return ''
    if lang == 'en':
        first = f'{start.day} {start:%b}' + (f' {start.year}' if start.year != end.year else '')
        return f'{first} – {end.day} {end:%b} {end.year}'
    first = f'{start.day}. {start.month}.' + (f' {start.year}' if start.year != end.year else '')
    return f'{first} – {end.day}. {end.month}. {end.year}'


def forts_amount(count: str) -> str:
    """the number as written – no "pevností" after it (Gether 8. 11. 2026: "daj slovo pevnosti pri číslach preč", the
    title says it already)"""
    return count.strip()


MEDALS = {1: '🥇', 2: '🥈', 3: '🥉'}


def discord_avatar(entry: HallEntry, size: int) -> str:
    """The player's Discord avatar ('' for a name alone or a player without Discord – Discord cannot show the site's SVG).
    Never the photo of the hall: the privacy page promises it is not public (Gether 7. 11. 2026)."""
    player = entry.player
    if not player or player.local:
        return ''
    return player.avatar_url.replace('size=64', f'size={size}')


FORTS_TEXTS = {
    'sk': {
        'title': '🏰 Ničitelia pevností',
        'week': 'Týždeň **{when}**\n',
        'about': 'Najviac zničených pevností za týždeň.',
        'hall': 'Sieň slávy',
    },
    'cs': {
        'title': '🏰 Ničitelé pevností',
        'week': 'Týden **{when}**\n',
        'about': 'Nejvíc zničených pevností za týden.',
        'hall': 'Síň slávy',
    },
    'en': {
        'title': '🏰 Fort destroyers',
        'week': 'Week **{when}**\n',
        'about': 'The most forts destroyed in a week.',
        'hall': 'Hall of Fame',
    },
}

# an empty field: the next ones start a new row
BLANK = '\u200b'


def forts_payload(entries: list[HallEntry], week: HallFortsWeek) -> dict:
    """The new ranking for the channel "sieň slávy" with @everyone – in the website's default language, like the
    event messages. One card: the week, the winner's Discord avatar on the right, the top 3 side by side and the 4th and 5th in the row under them
    (Gether 7. 11. 2026: "prví traja vedľa seba a 4, 5 pod nimi" – Discord puts only text fields side by side, so the
    avatar is the winner's alone)."""
    lang = site.default_lang()
    texts = site.pick(FORTS_TEXTS, lang)
    when = days(week.week_from, week.week_to, lang)
    fields = []
    top = sum(1 for e in entries if e.place <= 3)
    for e in entries:
        if e.place > 3 and len(fields) == top and top % 3:
            # the top had fewer than 3: the 4th and 5th still start their own row
            fields.append({'name': BLANK, 'value': BLANK, 'inline': False})
        rank = MEDALS.get(e.place, f'{e.place}.')
        amount = forts_amount(e.count)
        fields.append({
            'name': f'{rank} {plain(shown_name(e))}'[:256],
            'value': f'**{plain(amount)}**' if amount else BLANK,
            'inline': True,
        })
    embed = {
        'title': texts['title'],
        'description': (texts['week'].format(when=when) if when else '') + texts['about'],
        'color': GOLD,
        'fields': fields,
        'footer': {'text': f"{texts['hall']} · {site.short_name()}"},
    }
    winner = discord_avatar(entries[0], 256) if entries else ''
    if winner:
        embed['thumbnail'] = {'url': winner}
    payload = {
        'username': site.site_name(),
        'content': '@everyone',
        'allowed_mentions': {'parse': ['everyone']},
        'embeds': [embed],
    }
    if settings.SITE_URL:
        embed['url'] = f'{settings.SITE_URL}/hall-of-fame'
        payload['avatar_url'] = f'{settings.SITE_URL}/icons/icon-192.png'
    return payload


class WeekSerializer(serializers.Serializer):
    week_from = serializers.DateField(allow_null=True)
    week_to = serializers.DateField(allow_null=True)

    def validate(self, data):
        start, end = data['week_from'], data['week_to']
        if bool(start) != bool(end):
            raise serializers.ValidationError({'week': 'both'})
        # always a whole week, Monday to Sunday (Gether 7. 11. 2026: "vždy presne daný týždeň od pondelka do nedele")
        if start and not FIRST_YEAR <= start.year <= LAST_YEAR:
            raise serializers.ValidationError({'week': 'year'})
        if start and (start.weekday() != 0 or end != start + timedelta(days=6)):
            raise serializers.ValidationError({'week': 'monday'})
        return data


def forts_entries() -> list[HallEntry]:
    rows = HallEntry.objects.select_related('player').filter(category=HallEntry.Category.FORTS).order_by('place')
    return [e for e in rows if shown_name(e)]


def seen_other(request, week: HallFortsWeek, entries: list[HallEntry]) -> bool:
    """The editor sends what it shows, {seen: {week: its Monday or null, entries: [[place, name, count], …]}}: a page left
    open while the ranking was archived and rewritten elsewhere must not post or file the new names it never showed. A
    request without `seen` is taken as it is (the skill prepis-top-forty reads the ranking right before)."""
    seen = request.data.get('seen') if isinstance(request.data, dict) else None
    if not isinstance(seen, dict):
        return False
    now = {
        'week': week.week_from.isoformat() if week.week_from else None,
        'entries': [[e.place, shown_name(e), e.count] for e in entries],
    }
    return seen != now


def the_week() -> HallFortsWeek:
    """the one row, locked for the rest of the transaction"""
    return HallFortsWeek.objects.select_for_update().get(pk=HallFortsWeek.load().pk)


@api_view(['PUT'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def forts_week(request):
    """PUT {week_from, week_to} (YYYY-MM-DD Monday and Sunday, or both null): the week the fort ranking is of – not
    once it is posted"""
    serializer = WeekSerializer(data=request.data)
    if not serializer.is_valid():
        return locked(HallEntry.Category.FORTS) or Response(serializer.errors, status=400)
    with transaction.atomic():
        week = the_week()
        if refused := locked(HallEntry.Category.FORTS):
            return refused
        week.week_from = serializer.validated_data['week_from']
        week.week_to = serializer.validated_data['week_to']
        week.save(update_fields=['week_from', 'week_to'])
    return Response(week_data(week, superuser=True))


@api_view(['POST'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def forts_publish(request):
    """POST {week_from?, week_to?}: the fort ranking to the channel "sieň slávy" with @everyone (Gether 7. 11. 2026) –
    once; afterwards the category is locked until it is archived. The week is the one in the editor's picker, as in
    forts_archive – what the superadmin sees is what is posted. 409 posted already or `changed`
    since the editor loaded it (seen_other), 400 {detail: empty | week}, 503 no webhook, 502 Discord
    failed (`uncertain`: it may have arrived – look in the channel before trying again)."""
    picked = WeekSerializer(data=request.data if isinstance(request.data, dict) else {})
    with transaction.atomic():
        week = the_week()
        if week.published_at:
            return Response({'detail': 'published'}, status=409)
        entries = forts_entries()
        if seen_other(request, week, entries):
            return Response({'detail': 'changed'}, status=409)
        if not entries:
            return Response({'detail': 'empty'}, status=400)
        valid = picked.is_valid()
        if not valid and 'week_from' in picked.initial_data:
            # never another week than the one sent (an older page sends none: the saved one)
            return Response({'detail': 'week'}, status=400)
        if valid and picked.validated_data['week_from']:
            week.week_from = picked.validated_data['week_from']
            week.week_to = picked.validated_data['week_to']
        if not week.week_from:
            return Response({'detail': 'week'}, status=400)
        saved = HallFortsWeek.objects.values('week_from', 'week_to').get(pk=week.pk)
        url = settings.DISCORD_HALL_WEBHOOK_URL
        if not url:
            return Response({'detail': 'no_webhook'}, status=503)
        # claimed first, posted outside the transaction: a slow Discord must not hold everybody's writes
        week.published_at = timezone.now()
        week.save(update_fields=['week_from', 'week_to', 'published_at'])
    try:
        send(forts_payload(entries, week), url)
    except Exception as exc:
        # as before, the week too: the editor compares with the one it loaded (seen_other)
        HallFortsWeek.objects.filter(pk=week.pk).update(published_at=None, **saved)
        if not isinstance(exc, DiscordError):
            raise
        return Response({'detail': 'discord', 'uncertain': str(exc).startswith(UNCERTAIN)}, status=502)
    return Response(week_data(week, superuser=True))


@api_view(['POST'])
@permission_classes([IsSuperuser])
@throttle_classes([WriteThrottle])
def forts_archive(request):
    """POST {week_from?, week_to?}: the fort ranking into Sieň legiend with its week (Gether 7. 11. 2026: "uloží sa do
    pamäte, nech vieme históriu"), then the category is emptied – photos too – and unlocked; the next 7 days are offered
    as the next week. The week is the one in the editor's picker (8. 11. 2026: an archive got no week when it was not
    saved first) – once posted to Discord the posted one. A posted ranking nobody is left in (deleted accounts) is only
    unlocked, there is nothing to archive."""
    picked = WeekSerializer(data=request.data if isinstance(request.data, dict) else {})
    with transaction.atomic():
        week = the_week()
        entries = forts_entries()
        if seen_other(request, week, entries):
            return Response({'detail': 'changed'}, status=409)
        if not entries and not week.published_at:
            return Response({'detail': 'empty'}, status=400)
        if not week.published_at and picked.is_valid() and picked.validated_data['week_from']:
            week.week_from = picked.validated_data['week_from']
            week.week_to = picked.validated_data['week_to']
        if entries:
            # the week is shown under the title in Sieň legiend
            label = site.pick(FORTS_TEXTS, site.default_lang())['title'].removeprefix('🏰 ')
            saved = HallArchive.objects.create(label=label, week_from=week.week_from, week_to=week.week_to)
            HallArchiveEntry.objects.bulk_create(
                HallArchiveEntry(archive=saved, category=e.category, place=e.place, name=shown_name(e)[:64], count=e.count)
                for e in entries
            )
        # one by one: the delete signal removes each row's photo
        for entry in HallEntry.objects.filter(category=HallEntry.Category.FORTS):
            entry.delete()
        if week.week_to:
            week.week_from, week.week_to = week.week_to + timedelta(days=1), week.week_to + timedelta(days=7)
        week.published_at = None
        week.save()
    return Response({'archive': archives(), 'forts_week': week_data(week, superuser=True)}, status=201)
