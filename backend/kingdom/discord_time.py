"""Times in Discord messages written out in Slovak, Czech or English (Gether 13. 11. 2026: "nech správy chodia v SK alebo CZ
podľa nastavenia užívateľa, Discord oznámenia do kanála len v SK").

Discord's own <t:…> timestamps are drawn in the language of each reader's Discord app – an English app showed
"Friday, November 13, 2026 8:00 PM (in 11 hours)" in an otherwise Slovak message. So the bot writes the time itself:
in the kingdom's time zone (KD 1035: every player is Slovak or Czech) and with how long until it, counted when the message
goes out.
"""

from datetime import datetime
from zoneinfo import ZoneInfo

from django.conf import settings

# the same as events.LOCAL_TZ (events imports this module): the kingdom's time zone (instances/<id>/site.json)
LOCAL_TZ = ZoneInfo(settings.TIME_ZONE)

WEEKDAYS = {
    'sk': ('pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota', 'nedeľa'),
    'cs': ('pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle'),
    'en': ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'),
}
# the day inside a sentence ("začína v stredu 14. októbra"); English says it without a preposition
ON_WEEKDAYS = {
    'sk': ('v pondelok', 'v utorok', 'v stredu', 'vo štvrtok', 'v piatok', 'v sobotu', 'v nedeľu'),
    'cs': ('v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu', 'v neděli'),
}
# the day of the month takes the genitive: "13. novembra", "13. listopadu"
MONTHS = {
    'sk': (
        'januára', 'februára', 'marca', 'apríla', 'mája', 'júna',
        'júla', 'augusta', 'septembra', 'októbra', 'novembra', 'decembra',
    ),
    'cs': (
        'ledna', 'února', 'března', 'dubna', 'května', 'června',
        'července', 'srpna', 'září', 'října', 'listopadu', 'prosince',
    ),
    'en': (
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
    ),
}
AT = {'sk': 'o', 'cs': 'v', 'en': 'at'}
# Czech "ve" before the hours that start with two consonants: ve dvě, ve tři, ve čtyři, ve dvanáct … ve dvacet tři
CS_VE_HOURS = frozenset({2, 3, 4, 12, 13, 14, 20, 21, 22, 23})
# "o 11 h" / "za 11 h" / "in 11 h"; under a minute (or already started) "teraz" / "teď" / "now"
IN = {'sk': 'o {span}', 'cs': 'za {span}', 'en': 'in {span}'}
NOW = {'sk': 'teraz', 'cs': 'teď', 'en': 'now'}
DAYS = {'sk': ('deň', 'dni', 'dní'), 'cs': ('den', 'dny', 'dní'), 'en': ('day', 'days', 'days')}

# the usual text of an event in the channel, stored with the event; whichever language it was stored in, the message
# goes out in the website's (Gether 22. 12. 2026: "dc upozornenia multilanguage") – a text Gether wrote stays as it is
STANDARD_MESSAGES = {
    'sk': '**{name}** začína {start} ({relative}).',
    'cs': '**{name}** začíná {start} ({relative}).',
    'en': '**{name}** starts {start} ({relative}).',
}


def lang_of(lang: str) -> str:
    return lang if lang in WEEKDAYS else 'sk'


def clock(moment: datetime) -> str:
    """'20:00' in the kingdom's time"""
    return moment.astimezone(LOCAL_TZ).strftime('%H:%M')


def when(moment: datetime, lang: str = 'sk', in_sentence: bool = False) -> str:
    """'piatok 13. novembra 2026 o 20:00' / 'pátek 13. listopadu 2026 ve 20:00' / 'Friday 13 November 2026 at 20:00 CET';
    `in_sentence` after a verb: 'v piatok 13. novembra 2026 o 20:00'"""
    lang = lang_of(lang)
    local = moment.astimezone(LOCAL_TZ)
    weekday = (ON_WEEKDAYS.get(lang, WEEKDAYS[lang]) if in_sentence else WEEKDAYS[lang])[local.weekday()]
    month = MONTHS[lang][local.month - 1]
    day = f'{local.day}' if lang == 'en' else f'{local.day}.'
    at = 've' if lang == 'cs' and local.hour in CS_VE_HOURS else AT[lang]
    # English is the language of kingdoms with players from many countries: the zone is said ("20:00 CET")
    zone = f' {local:%Z}' if lang == 'en' else ''
    return f'{weekday} {day} {month} {local.year} {at} {clock(local)}{zone}'


def span(minutes: int, lang: str = 'sk') -> str:
    """'45 min', '1 h 30 min', '11 h', '1 deň 6 h', '2 dni' – from a day on in whole hours"""
    if minutes >= 24 * 60 - 5:
        minutes = round(minutes / 60) * 60  # a message sent a minute late still says "2 dni", not "1 deň 23 h"
    days, rest = divmod(minutes, 24 * 60)
    hours, mins = divmod(rest, 60)
    one, few, many = DAYS[lang_of(lang)]
    parts = [f'{days} {one if days == 1 else few if days < 5 else many}'] if days else []
    parts += [f'{hours} h'] if hours else []
    parts += [f'{mins} min'] if mins else []
    return ' '.join(parts)


def until(moment: datetime, now: datetime, lang: str = 'sk') -> str:
    """'o 11 h' / 'za 11 h' – how long from `now` (when the message goes out) until `moment`"""
    lang = lang_of(lang)
    minutes = round((moment - now).total_seconds() / 60)
    if minutes < 1:
        return NOW[lang]
    return IN[lang].format(span=span(minutes, lang))
