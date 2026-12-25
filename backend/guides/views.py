import json
import re
from datetime import date
from xml.sax.saxutils import escape

from django.conf import settings
from django.db.models import Max
from django.http import Http404, HttpResponse, HttpResponsePermanentRedirect
from django.shortcuts import render
from django.utils import timezone
from django.utils.cache import patch_vary_headers
from django.utils.safestring import mark_safe
from django.views.decorators.clickjacking import xframe_options_exempt
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from config import site

from . import armory, meta
from .commander_index import commander_index, field_lineups
from .models import Guide, category_segment
from .roster import march_commanders
from .serializers import GuideDetailSerializer, GuideListSerializer
from .slugs import published

# Pages of the Angular app (the same English paths in every language; the default language at the root, the others under their
# prefix – /cz on KD 1035, config/site.py)
# the tools (/tools/…) are for signed-in, approved players since 24. 12. 2026 – not for search engines; the migration
# calculator is open to everyone (for players who are not in the kingdom yet)
STATIC_PAGES = ['', '/about', '/calendar', '/terms', '/privacy', '/guides', '/tools/migration', '/glossary', '/news'] + [
    f'/guides/{category_segment(c)}' for c in Guide.Category.values
]


def static_pages():
    """Another kingdom's /news is empty until the first news after its start (`launched` of the pack) – not for Google
    on that day. What came out since is only in the app (changes.ts), so from the next day the page is listed."""
    launched = site.instance().get('launched')
    fresh = bool(launched) and date.fromisoformat(launched) >= timezone.localdate()
    return [page for page in STATIC_PAGES if page != '/news' or not fresh]


# Guide address without the language prefix (config.site.split_path): guides/<category segment>/<slug>
GUIDE_PATH = re.compile(r'^guides/([a-z]+)/([-\w]+)/?$')


def site_meta(lang):
    """Home page title and description (seo.home of the app's dictionaries) – the kingdom's own, from its pack."""
    return tuple(site.seo(lang)['home'])


# What the head of a guide page needs from the app's dictionaries (sk.ts, cs.ts): the breadcrumbs (nav.home,
# nav.guides, guides.categories.*.title) and the meta of a missing guide (notFound.title, notFound.text)
GUIDE_PAGE_TEXT = {
    'sk': {
        'home': 'Domov',
        'guides': 'Návody',
        'categories': {'commanderi': 'Commanderi', 'vybava': 'Výbava', 'eventy': 'Eventy', 'tipy': 'Tipy a triky'},
        'not_found': (
            'Táto stránka neexistuje',
            'Odkaz je zrejme zastaraný alebo s preklepom – pokračuj na úvod alebo do návodov.',
        ),
    },
    'cs': {
        'home': 'Domů',
        'guides': 'Návody',
        'categories': {'commanderi': 'Commandeři', 'vybava': 'Výbava', 'eventy': 'Eventy', 'tipy': 'Tipy a triky'},
        'not_found': (
            'Tato stránka neexistuje',
            'Odkaz je nejspíš zastaralý nebo s překlepem – pokračuj na úvod nebo do návodů.',
        ),
    },
    'en': {
        'home': 'Home',
        'guides': 'Guides',
        'categories': {'commanderi': 'Commanders', 'vybava': 'Equipment', 'eventy': 'Events', 'tipy': 'Tips and tricks'},
        'not_found': (
            'This page does not exist',
            'The link is probably outdated or has a typo – continue to the home page or the guides.',
        ),
    },
}
# Calendar page title and description (seo.calendar of the dictionaries) and the description of an event's preview
# (kingdom.preview: a run with its date / an event without one / a one-off event that is over) – the kingdom's own
# texts from its pack (instances/<id>/site.json, seo), keep the tone of calendar.intro and calendar.irregularText.
def calendar_meta(lang):
    return tuple(site.seo(lang)['calendar'])


def event_meta(lang):
    return tuple(site.seo(lang)['event'])


class GuideList(ListAPIView):
    serializer_class = GuideListSerializer
    queryset = Guide.objects.filter(is_published=True)


class GuideDetail(RetrieveAPIView):
    serializer_class = GuideDetailSerializer
    queryset = Guide.objects.filter(is_published=True)
    lookup_field = 'slug'

    def get_object(self):
        guide = published(Guide.objects, self.kwargs['slug'])
        if guide is None:
            raise Http404
        return guide


class SiteStatus(APIView):
    """Footer "information updated on": the later of the monthly meta check and the last change of a guide."""

    def get(self, request):
        verified = date.fromisoformat(meta.LAST_UPDATE)
        changed = Guide.objects.filter(is_published=True).aggregate(last=Max('updated_at'))['last']
        updated = max(verified, timezone.localdate(changed)) if changed else verified
        return Response({'updated': updated.isoformat(), 'meta_verified': verified.isoformat()})


class CommanderIndex(APIView):
    """Commander finder on /guides: every commander of the commander guides with the pairs recommended for them."""

    def get(self, request):
        response = Response(commander_index())
        # changes with the monthly meta update or when a guide is hidden in the admin – an hour late is fine
        response['Cache-Control'] = 'public, max-age=3600'
        return response


class FieldLineups(APIView):
    """The pair tables and line-ups of the field guides – the line-up on /tools/what-can-i-build."""

    def get(self, request):
        response = Response(field_lineups())
        response['Cache-Control'] = 'public, max-age=3600'
        return response


class MarchCommanders(APIView):
    """The commanders a march may name (guides/roster.py) with their portraits; pick=False are no longer offered."""

    def get(self, request):
        response = Response(march_commanders())
        response['Cache-Control'] = 'public, max-age=3600'
        return response


class Armory(APIView):
    """Every equipment item, set and armament inscription a march may name (guides/armory.py)."""

    def get(self, request):
        response = Response(armory.catalog())
        response['Cache-Control'] = 'public, max-age=3600'
        return response


def sitemap(request):
    """sitemap.xml with every page in every language of the website (hreflang alternates), with published guides."""
    origin = settings.SITE_URL or f'{request.scheme}://{request.get_host()}'
    entries = [(path, None) for path in static_pages()]
    entries += [(g.get_absolute_url(), g.updated_at) for g in Guide.objects.filter(is_published=True)]

    def url(path, prefix=''):
        return escape(origin + (prefix + path or '/'))

    langs = site.langs()
    rows = []
    for path, updated in entries:
        # alternates only where the website has another language
        alternates = (
            ''.join(f'<xhtml:link rel="alternate" hreflang="{lang}" href="{url(path, site.prefix(lang))}"/>' for lang in langs)
            + f'<xhtml:link rel="alternate" hreflang="x-default" href="{url(path)}"/>'
            if len(langs) > 1
            else ''
        )
        lastmod = f'<lastmod>{updated.date().isoformat()}</lastmod>' if updated else ''
        for lang in langs:
            rows.append(f'<url><loc>{url(path, site.prefix(lang))}</loc>{lastmod}{alternates}</url>')

    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
        + ''.join(rows)
        + '</urlset>\n'
    )
    return HttpResponse(xml, content_type='application/xml')


def link_preview(request, path):
    """
    Open Graph page of a guide for link-preview bots (Discord, Facebook…), which do not run JavaScript.

    Guide pages are rendered in the browser, so their app shell has only the generic site meta. nginx sends known
    preview bots here (frontend/nginx/default.conf.template); the page carries the same title and intro as the guide.
    """
    lang, rest = site.split_path(path)
    match = GUIDE_PATH.match(rest)
    prefix = site.prefix(lang)
    origin = settings.SITE_URL or f'{request.scheme}://{request.get_host()}'
    guide = published(Guide.objects, match[2]) if match else None

    site_title, site_description = site_meta(lang)
    if not guide:
        # unknown, unpublished or malformed address: nothing about the guide, only the site itself
        return preview_page(
            request, lang, origin, 404, title=site_title, description=site_description, url=origin + (prefix or '/')
        )

    title = site.localized(guide, 'title', lang)
    url = origin + prefix + guide.get_absolute_url()
    return preview_page(
        request,
        lang,
        origin,
        200,
        title=title,
        page_title=f'{title} | {site.short_name()}',
        description=guide.excerpt(lang) or site_description,
        url=url,
        canonical=url,
        og_type='article',
        modified=guide.updated_at,
    )


@xframe_options_exempt  # nginx sends the site's own X-Frame-Options (security-headers.conf)
def guide_page(request, path):
    """
    The head of a guide page for everyone – search engines get the guide's meta without running JavaScript.

    Guide pages are rendered in the browser, so the app shell alone would carry the home page's title. nginx proxies
    /[cz/]guides/<category>/<slug> here with SSI on (frontend/nginx/default.conf.template): the template includes the
    deployed shell (guide-shell/<lang>.head.html and .tail.html, frontend/scripts/guide-shell.mjs) around the
    title, description, canonical, hreflang, Open Graph and JSON-LD that the app's Seo service sets in the browser.
    An unknown or hidden guide is a real 404 with noindex; a guide on its old address (another category, a Slovak slug) redirects (301).
    """
    lang, rest = site.split_path(path)
    match = GUIDE_PATH.match(rest)
    prefix = site.prefix(lang)
    origin = settings.SITE_URL or f'{request.scheme}://{request.get_host()}'
    guide = published(Guide.objects, match[2]) if match else None
    text = GUIDE_PAGE_TEXT[lang]
    instance = site.instance()
    graph = [
        {
            '@type': 'WebSite',
            '@id': f'{origin}/#website',
            'name': instance['siteName'],
            'alternateName': instance['alternateNames'],
            'url': f'{origin}/',
            'inLanguage': site.langs(),
        },
        {
            '@type': 'Organization',
            '@id': f'{origin}/#kingdom',
            'name': instance['orgName'],
            'url': f'{origin}/',
            'logo': f'{origin}/icons/icon-512.png',
            'description': site_meta(lang)[1],
        },
    ]
    context = {'lang': lang, 'image': f'{origin}/og-image.jpg', **locales(lang)}

    if not guide:
        title, description = text['not_found']
        context.update(
            title=f'{title} | {site.short_name()}', description=description, url=f'{origin}/{path}', noindex=True
        )
        status = 404
    else:
        if (match[1], match[2]) != (category_segment(guide.category), guide.slug):
            moved = HttpResponsePermanentRedirect(prefix + guide.get_absolute_url())
            # browsers keep a 301 for good – a guide moved back would then redirect in a circle
            moved['Cache-Control'] = 'no-cache'
            return moved
        title = site.localized(guide, 'title', lang)
        guide_path = guide.get_absolute_url()
        crumbs = [
            (text['home'], prefix or '/'),
            (text['guides'], f'{prefix}/guides'),
            (text['categories'].get(guide.category, guide.get_category_display()), f'{prefix}/guides/{category_segment(guide.category)}'),
            (title, prefix + guide_path),
        ]
        graph.append(
            {
                '@type': 'BreadcrumbList',
                'itemListElement': [
                    {'@type': 'ListItem', 'position': i, 'name': name, 'item': origin + link}
                    for i, (name, link) in enumerate(crumbs, 1)
                ],
            }
        )
        langs = site.langs()
        context.update(
            title=f'{title} | {site.short_name()}',
            description=guide.excerpt(lang) or site_meta(lang)[1],
            url=origin + prefix + guide_path,
            # hreflang alternates only where the website has another language
            alternates=[(code, origin + site.prefix(code) + guide_path) for code in langs] if len(langs) > 1 else [],
            url_default=origin + guide_path,
        )
        status = 200

    # like Django's json_script: no "</script>" (or an SSI comment) can come out of a guide title
    ld = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False)
    context['json_ld'] = mark_safe(ld.translate({ord('<'): '\\u003C', ord('>'): '\\u003E', ord('&'): '\\u0026'}))
    response = render(request, 'guide_page.html', context, status=status)
    # the shell names the build's hashed scripts: never serve an old one after a deploy (like the other pages)
    response['Cache-Control'] = 'no-cache'
    # link-preview bots get another page under the same address (link_preview)
    patch_vary_headers(response, ['User-Agent'])
    return response


def preview_page(request, lang: str, origin: str, status: int, **context):
    """link_preview.html (Open Graph tags for link-preview bots) with the headers every preview needs.

    `context` gives title, description and url; page_title (default: title), og_type (website), canonical and
    modified are optional. Shared by guide and calendar event previews (kingdom.preview).
    """
    context = {
        'lang': lang,
        'page_title': context['title'],
        'og_type': 'website',
        'image': f'{origin}/og-image.jpg',
        'site_name': site.site_name(),
        **locales(lang),
        **context,
    }
    response = render(request, 'link_preview.html', context, status=status)
    response['Cache-Control'] = 'public, max-age=300'
    # bot-only HTML must never compete with the real page in search results
    response['X-Robots-Tag'] = 'noindex'
    # served under the public page address to bots only (shared caches must not hand it to browsers)
    patch_vary_headers(response, ['User-Agent'])
    return response


def locales(lang):
    """og:locale of the page and of the website's other language ('' on a website with one)."""
    other = next((code for code in site.langs() if code != lang), None)
    return {'locale': site.OG_LOCALES[lang], 'locale_alternate': site.OG_LOCALES[other] if other else ''}
