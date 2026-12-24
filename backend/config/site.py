"""The kingdom this website belongs to and its languages (docs/multi-kd-plan.md).

One deployment = one kingdom: KD_INSTANCE in .env names its pack, instances/<id>/site.json – the number, the names,
the languages (the default one at the root of the URLs, the others under a prefix: /cz on KD 1035), the time zone and
the texts the server writes itself (SEO of the link previews). The frontend reads the same file at build time
(frontend/scripts/instance.mjs).
"""

import json
import os
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

# the pack whose seed (kingdom migration 0002), guide sources and pictures are in the shared code
HOME = 'kd1035'
SUPPORTED_LANGS = ('sk', 'cs', 'en')
# URL segment of a language that is not the default one (Czech kept the /cz the web started with)
SEGMENTS = {'sk': 'sk', 'cs': 'cz', 'en': 'en'}
OG_LOCALES = {'sk': 'sk_SK', 'cs': 'cs_CZ', 'en': 'en_GB'}


def load_instance(base_dir: Path) -> dict:
    """site.json of KD_INSTANCE (default kd1035) from INSTANCES_DIR, <backend>/instances or <repo>/instances."""
    name = os.environ.get('KD_INSTANCE') or HOME
    folders = [os.environ.get('INSTANCES_DIR'), base_dir / 'instances', base_dir.parent / 'instances']
    for folder in filter(None, folders):
        path = Path(folder) / name / 'site.json'
        if path.exists():
            data = json.loads(path.read_text(encoding='utf-8'))
            if not set(data['langs']) <= set(SUPPORTED_LANGS) or data['defaultLang'] not in data['langs']:
                raise ImproperlyConfigured(f'{path}: unsupported languages or defaultLang outside langs')
            return data
    if os.environ.get('KD_BUILD_ONLY'):
        # docker build (collectstatic): the pack is mounted only when the container runs
        return {'id': name, 'kd': 0, 'langs': ['sk'], 'defaultLang': 'sk', 'timeZone': 'UTC', 'siteName': '',
                'shortName': '', 'seo': {}}
    raise ImproperlyConfigured(
        f'KD_INSTANCE={name}: instances/{name}/site.json not found (mount ./instances at /app/instances)'
    )


def instance() -> dict:
    return settings.INSTANCE


def is_home() -> bool:
    """KD 1035, where the web started: what the shared code says about it alone is true only here."""
    return settings.INSTANCE['id'] == HOME


def user_agent() -> str:
    """How the bot introduces itself to Discord, which rejects the default Python one."""
    return f"{settings.INSTANCE['id'].upper()}Bot (https://github.com/Gether1996/kd_1035, 1.0)"


def langs() -> list[str]:
    return list(settings.INSTANCE['langs'])


def default_lang() -> str:
    return settings.INSTANCE['defaultLang']


def prefix(lang: str) -> str:
    """'' for the default language, '/cz' for Czech on KD 1035."""
    return '' if lang == default_lang() else f'/{SEGMENTS[lang]}'


def split_path(path: str) -> tuple[str, str]:
    """'cz/guides/x' or '/cz/guides/x' → ('cs', 'guides/x'); a path without a prefix is the default language."""
    clean = path.lstrip('/')
    for lang in langs():
        segment = SEGMENTS[lang]
        if lang != default_lang() and (clean == segment or clean.startswith(segment + '/')):
            return lang, clean[len(segment) + 1 :]
    return default_lang(), clean


def lang_or_default(value) -> str:
    """A language of this website, else its default one (?lang= of the calendar feed, a profile's language…)."""
    return value if value in langs() else default_lang()


def fallbacks(lang: str) -> list[str]:
    """The language, the website's default one, then any – content written in one language still shows."""
    order = [lang, default_lang(), *SUPPORTED_LANGS]
    return list(dict.fromkeys(order))


def localized(obj, field: str, lang: str) -> str:
    """`<field>_<lang>` of a model (title_sk, name_en…) with fallbacks()."""
    for code in fallbacks(lang):
        value = getattr(obj, f'{field}_{code}', '')
        if value:
            return value
    return ''


def pick(texts: dict, lang: str):
    """{'sk': …, 'cs': …, 'en': …} → the text in `lang` with fallbacks() (texts kept in code: bot messages…)."""
    for code in fallbacks(lang):
        if texts.get(code):
            return texts[code]
    return next(iter(texts.values()))


def site_name() -> str:
    return settings.INSTANCE['siteName']


def short_name() -> str:
    return settings.INSTANCE['shortName']


def seo(lang: str) -> dict:
    """The pack's own SEO texts in `lang`: home and calendar (title, description), event preview descriptions."""
    texts = settings.INSTANCE['seo']
    return texts.get(lang) or texts[default_lang()]

