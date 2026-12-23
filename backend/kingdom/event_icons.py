"""Event icons: game art from the event calendar of codexhelper.com (used with Gether's consent, 8. 10. 2026).

`manage.py fetch_event_icons` downloads them into kingdom/static/kingdom/events/<slug>.webp (96×96). Events the
calendar there does not have (Alliance Mobilization, Shadow Legion, Silk Road, Karuak) got their icons cut out
of Gether's screenshots of the game. A KingdomEvent keeps the slug in `icon`; a new event gets one guessed from its name. An
event without an icon shows a monogram on the website.
"""

from pathlib import Path

from django.conf import settings

ICON_DIR = Path(__file__).resolve().parent / 'static' / 'kingdom' / 'events'

# our slug: (codexhelper file name, None = cut out of a screenshot by hand; label in the admin)
ICONS = {
    'alliance-mobilization': (None, 'Alliance Mobilization'),
    'shadow-legion': (None, 'Shadow Legion'),
    'silk-road': (None, 'Silk Road'),
    # the masked Ceroli shaman of Karuak Ceremony and Karuak Boss in the game (Gether 11. 10. 2026)
    'karuak': (None, 'Karuak (Ceremony, Boss)'),
    'mge': ('mge_icon', 'MGE'),
    'ark': ('ark', 'Ark of Osiris'),
    'wheel': ('wheel', 'Wheel of Fortune'),
    'mtg': ('mtg', 'More Than Gems'),
    'esmeralda': ('esmeralda_house', 'Esmeralda'),
    # the egg is Holy Knight's Treasure, the hammer Hunt for History – they take turns (codexhelper.com calendar)
    'egg': ('egg', "Holy Knight's Treasure (vajce)"),
    'egg-hammer': ('egg_hammer', "Holy Knight's Treasure / Hunt for History"),
    'hammer': ('hammer', 'Hunt for History (kladivo)'),
    'gold-head': ('legendary_head', '20 GH (zlatá hlava)'),
    # a type of 20 GH (EventVariant): the target from the game's event list (Gether's screenshot, 18. 10. 2026)
    'training-day': (None, 'Training Day (typ 20 GH)'),
    # the hourglass of Now Or Never, another type of 20 GH (Gether's screenshot, 29. 10. 2026)
    'now-or-never': (None, 'Now Or Never (typ 20 GH)'),
    # the knight with a target of Lord of War, the third type of 20 GH (Gether's screenshot, 12. 11. 2026)
    'lord-of-war': (None, 'Lord of War (typ 20 GH)'),
    # the sword with an arrow of Game of Power, the fourth type of 20 GH (Gether's screenshot, 27. 11. 2026)
    'game-of-power': (None, 'Game of Power (typ 20 GH)'),
    'golden-kingdom': ('golden_kingdom', 'Golden Kingdom'),
    'ceroli': ('ceroli', 'Ceroli / Karuak'),
    'realm-of-mystique': ('realm_of_mystique', 'Realm of Mystique'),
    'armament': ('reveal', 'Armament, Reveal Thyself'),
    'dhalruk': ('dhalruk', "Dhalruk's Puzzle Box"),
    'olympia': ('olympia', 'Champions of Olympia'),
}

# lower-case part of the Slovak name → icon; the first match wins
GUESSES = [
    ('mge', 'mge'),
    ('mightiest governor', 'mge'),
    ('ark of osiris', 'ark'),
    ('wheel of fortune', 'wheel'),
    ('more than gems', 'mtg'),
    ('mtg', 'mtg'),
    ('esmeralda', 'esmeralda'),
    ('holy knight', 'egg'),
    ('hunt for history', 'hammer'),
    ('training day', 'training-day'),
    ('now or never', 'now-or-never'),
    ('lord of war', 'lord-of-war'),
    ('game of power', 'game-of-power'),
    ('20 gh', 'gold-head'),
    ('gold head', 'gold-head'),
    ('golden kingdom', 'golden-kingdom'),
    ('karuak', 'karuak'),
    ('ceroli', 'ceroli'),
    ('realm of mystique', 'realm-of-mystique'),
    ('armament', 'armament'),
    ('dhalruk', 'dhalruk'),
    ('olympia', 'olympia'),
    ('alliance mobilization', 'alliance-mobilization'),
    ('shadow legion', 'shadow-legion'),
    ('silk road', 'silk-road'),
]


def guess(name: str) -> str:
    name = name.lower()
    return next((icon for part, icon in GUESSES if part in name), '')


def icon_path(slug: str) -> Path:
    return ICON_DIR / f'{slug}.webp'


def icon_url(slug: str) -> str | None:
    """/static/kingdom/events/<slug>.webp, or None when the event has no icon (or the file is missing)."""
    if slug not in ICONS or not icon_path(slug).exists():
        return None
    # a plain path like the guide icons (guides/meta/render.py): whitenoise serves it without the manifest
    return f'{settings.STATIC_URL}kingdom/events/{slug}.webp'


# the Slovak notes in the labels, for the editor of an English website (the admin is Slovak everywhere)
ENGLISH = {
    '— bez ikony (monogram) —': '— no icon (monogram) —',
    '(vajce)': '(egg)',
    '(kladivo)': '(hammer)',
    '(zlatá hlava)': '(gold head)',
    '(typ 20 GH)': '(a type of 20 GH)',
}


def choices(lang: str = 'sk') -> list[tuple[str, str]]:
    found = [('', '— bez ikony (monogram) —')] + [
        (slug, label) for slug, (_, label) in ICONS.items() if icon_path(slug).exists()
    ]
    if lang != 'en':
        return found
    for slovak, english in ENGLISH.items():
        found = [(slug, label.replace(slovak, english)) for slug, label in found]
    return found
