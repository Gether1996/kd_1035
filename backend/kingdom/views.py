import re
from datetime import UTC, date, datetime, time, timedelta

from django.conf import settings
from django.http import HttpResponse, HttpResponseNotFound
from django.utils import timezone
from django.utils.text import slugify
from django.views.decorators.http import require_safe
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from config import site

from . import events, ical
from .event_icons import icon_url
from .models import Alliance, EventRun, EventVariant, KingdomEvent, SocialLink
from .serializers import AllianceSerializer, SocialLinkSerializer

# the calendar page asks for a month grid (at most 6 weeks) and a day more on each side for other time zones
MAX_CALENDAR_DAYS = 62
MAX_OCCURRENCES = 500
# the subscribed calendar: the last two weeks (a running MGE or Ark stays in it) and two months ahead
FEED_PAST = timedelta(days=14)
FEED_AHEAD = timedelta(days=60)
DATE = re.compile(r'\d{4}-\d{2}-\d{2}')
# days a link or query may ask for: the run lookups add and subtract weeks, so 9999-12-31 or 0001-01-01 would overflow
DAYS = date(2000, 1, 1), date(2100, 12, 31)


def parse_day(raw: str | None) -> date:
    """A YYYY-MM-DD day from a query, ValueError when it is missing, malformed, impossible (2026-02-30) or out of
    DAYS."""
    if not raw or not DATE.fullmatch(raw):
        raise ValueError(raw)
    day = date.fromisoformat(raw)
    if not DAYS[0] <= day <= DAYS[1]:
        raise ValueError(raw)
    return day


@api_view(['GET'])
def health(request):
    return Response({'status': 'ok'})


class AllianceList(ListAPIView):
    serializer_class = AllianceSerializer
    queryset = Alliance.objects.filter(is_active=True).prefetch_related('officers')


class SocialLinkList(ListAPIView):
    serializer_class = SocialLinkSerializer
    queryset = SocialLink.objects.filter(is_active=True)


def iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat().replace('+00:00', 'Z')


def calendar_range(params) -> tuple[date, date]:
    """?from=YYYY-MM-DD&to=YYYY-MM-DD (both days included), by default the current month with the leading and
    trailing days of its weeks (Monday to Sunday)."""
    raw = params.get('from'), params.get('to')
    if raw == (None, None):
        today = timezone.localdate()
        first = today.replace(day=1)
        last = (first + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        return first - timedelta(days=first.weekday()), last + timedelta(days=6 - last.weekday())
    try:
        first, last = map(parse_day, raw)
    except ValueError:  # one of them missing, malformed, impossible (2026-02-30) or out of range
        raise ValidationError({'detail': 'Zadaj from aj to v tvare RRRR-MM-DD.'}) from None
    if not 0 <= (last - first).days < MAX_CALENDAR_DAYS:
        raise ValidationError({'detail': f'Rozsah musí mať 1 až {MAX_CALENDAR_DAYS} dní (from ≤ to).'})
    return first, last


def guide_data(guide) -> dict | None:
    if not guide or not guide.is_published:
        return None
    return {
        'category': guide.category,
        'slug': guide.slug,
        'title_sk': guide.title_sk,
        'title_cs': guide.title_cs,
        'title_en': guide.title_en,
    }


def event_data(event: KingdomEvent) -> dict:
    """What anyone may see about an event – never the Discord text, roles or anything about players."""
    return {
        'id': event.pk,
        'name_sk': event.name_sk,
        'name_cs': event.name_cs,
        'name_en': event.name_en,
        'icon': icon_url(event.icon),
        'offered': event.player_reminders or [],
        'guide': guide_data(event.guide),
    }


def variant_data(variant: EventVariant) -> dict:
    """The type of one run (20 GH: Training Day…) and what its top reward takes; icon None = the event's icon."""
    return {
        'name_sk': variant.name_sk,
        'name_cs': variant.name_cs,
        'name_en': variant.name_en,
        'icon': icon_url(variant.icon),
        'max_reward_sk': variant.max_reward_sk,
        'max_reward_cs': variant.max_reward_cs,
        'max_reward_en': variant.max_reward_en,
    }


def run_variants(visible, start: datetime, end: datetime) -> dict:
    """(event id, run start) → EventVariant of the runs leadership has given a type, a run still running at `start`
    included."""
    longest = max((e.duration_minutes for e in visible), default=0)
    runs = EventRun.objects.filter(
        event__in=visible, start__gte=start - timedelta(minutes=longest), start__lt=end
    ).select_related('variant')
    return {(run.event_id, run.start): run.variant for run in runs}


class EventCalendar(APIView):
    """Public calendar (/calendar): occurrences of active events shown on the web that overlap the days asked for
    (Europe/Bratislava), a running multi-day event included, plus every irregular event with its next (or running)
    date – null while leadership has not announced one."""

    # public and the same for everyone: no session, nothing to protect with CSRF
    authentication_classes = []

    def get(self, request):
        first, last = calendar_range(request.query_params)
        start = datetime.combine(first, time.min, tzinfo=events.LOCAL_TZ)
        end = datetime.combine(last + timedelta(days=1), time.min, tzinfo=events.LOCAL_TZ)
        visible = list(KingdomEvent.objects.filter(is_active=True, show_on_web=True).select_related('guide'))
        now = timezone.now()

        variants = run_variants(visible, start, end)

        occurrences = []
        for begin, event in events.calendar(visible, start, end, MAX_OCCURRENCES, now):
            length = timedelta(minutes=event.duration_minutes)
            variant = variants.get((event.pk, begin))
            data = event_data(event)
            if variant:
                # the run's own art in the month and on the home page, when the type has one
                data['icon'] = icon_url(variant.icon) or data['icon']
            occurrences.append(
                {
                    **data,
                    'variant': variant_data(variant) if variant else None,
                    'start': iso(begin),
                    'end': iso(begin + length) if length else None,
                    'repeat_days': event.repeat_days,
                    'irregular': event.irregular,
                }
            )
        # irregular events have no cycle: the calendar lists them all, the next date first, then those still waiting
        # (no date yet, or the last one is over – players may pick them in advance)
        irregular = []
        # its next date may be months ahead of the days asked for
        types = run_variants([e for e in visible if e.irregular], now, now + timedelta(days=400))
        for event in visible:
            if not event.irregular:
                continue
            begin = next(events.overlapping(event, now), None)
            length = timedelta(minutes=event.duration_minutes)
            variant = begin and types.get((event.pk, begin))
            data = event_data(event)
            if variant:
                data['icon'] = icon_url(variant.icon) or data['icon']
            irregular.append(
                {
                    **data,
                    'variant': variant_data(variant) if variant else None,
                    'start': iso(begin) if begin else None,
                    'end': iso(begin + length) if begin and length else None,
                }
            )
        irregular.sort(key=lambda e: (e['start'] is None, e['start'] or '', e['name_sk']))
        response = Response(
            {'from': first.isoformat(), 'to': last.isoformat(), 'occurrences': occurrences, 'irregular': irregular}
        )
        # stored, but asked again on every visit: a date or an event the superadmin just changed shows after a reload
        # (Gether 14. 10. 2026 – with max-age=300 the browser kept the old calendar 5 minutes)
        response['Cache-Control'] = 'no-cache'
        return response


def site_origin(request) -> str:
    return settings.SITE_URL or f'{request.scheme}://{request.get_host()}'


def run_data(event: KingdomEvent, begin: datetime, day: date, origin: str, lang: str) -> dict:
    """A run as an iCalendar VEVENT: its name in the language (config.site fallbacks) and a link to its day (the
    kingdom's time zone) in our calendar. The UID stays the same for the run, so a calendar updates it instead of
    adding a copy."""
    name = site.localized(event, 'name', lang)
    url = f'{origin}{site.prefix(lang)}/calendar?event={event.pk}&on={day.isoformat()}'
    length = timedelta(minutes=event.duration_minutes)
    return {
        'uid': f'{event.pk}-{ical.stamp(begin)}@{settings.INSTANCE["id"]}',
        'name': name,
        'start': begin,
        'end': begin + length if length else None,
        'url': url,
        'description': f'{site.site_name()}: {url}',
    }


# GET and HEAD, like the subscription (calendar_feed): some calendar apps check a link with HEAD first
@require_safe
def event_ics(request, pk):
    """GET /api/events/<id>/ics?on=YYYY-MM-DD[&lang=<lang>] – the run of a public event shown on that day
    (Europe/Bratislava, normally its first day) as an .ics file for the visitor's own calendar.

    A hidden or inactive event, no run that day or a bad date is a bare 404 that names nothing.
    """
    try:
        day = parse_day(request.GET.get('on'))
    except ValueError:  # missing, malformed, 2026-02-30 or 9999-12-31
        day = None
    event = KingdomEvent.objects.filter(pk=pk, is_active=True, show_on_web=True).first() if day else None
    begin = events.run_on(event, day) if event else None
    if begin is None:
        return HttpResponseNotFound(content_type='text/plain; charset=utf-8')

    lang = site.lang_or_default(request.GET.get('lang'))
    body = ical.event_file(**run_data(event, begin, day, site_origin(request), lang), now=timezone.now())
    response = HttpResponse(body, content_type='text/calendar; charset=utf-8')
    filename = f'{settings.INSTANCE["id"]}-{slugify(site.localized(event, 'name', lang)) or "event"}-{day.isoformat()}.ics'
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    response['Cache-Control'] = 'public, max-age=300'
    response['X-Robots-Tag'] = 'noindex'
    return response


# GET and HEAD: some calendar apps check a subscription with HEAD first
@require_safe
def calendar_feed(request):
    """GET /api/calendar.ics[?lang=<lang>] – every public event from two weeks ago to two months ahead as a calendar the
    visitor subscribes to (Google, Apple, Outlook); a `lang` the website does not have means its default one.

    Daily events are left out (60 entries each would bury the rest), so is everything hidden or inactive. Irregular
    events only from now, like on the web. No VALARM: players set their own alerts in the calendar.
    """
    lang = site.lang_or_default(request.GET.get('lang'))
    now = timezone.now()
    visible = KingdomEvent.objects.filter(is_active=True, show_on_web=True).exclude(repeat_days=1)
    origin = site_origin(request)
    vevents = [
        ical.vevent_lines(**run_data(event, begin, begin.astimezone(events.LOCAL_TZ).date(), origin, lang), now=now)
        for begin, event in events.calendar(visible, now - FEED_PAST, now + FEED_AHEAD, MAX_OCCURRENCES, now)
    ]
    body = ical.calendar_file(vevents, name=f'{site.short_name()} – eventy' if lang != 'en' else f'{site.short_name()} – events')
    response = HttpResponse(body, content_type='text/calendar; charset=utf-8')
    response['Content-Disposition'] = f'inline; filename="{settings.INSTANCE["id"]}.ics"'
    response['Cache-Control'] = 'public, max-age=900'
    response['X-Robots-Tag'] = 'noindex'
    return response
