"""The pack of a new kingdom, run by tools/new-kd.sh inside the kd1035-artgen image:

  make_pack.py write <number> <langs>   instances/kd<number>/site.json with general texts – nothing of KD 1035
  make_pack.py prune <number>           drops the drawn files that are the same as the shared ones
"""

import json
import sys
from datetime import date
from pathlib import Path

INSTANCES = Path('instances')
SHARED = [INSTANCES / '_general' / 'public', Path('frontend/public')]

# SEO the server writes itself (link previews): home and calendar = title + description, event = its three endings.
# Home and calendar say what seo.home and seo.calendar of the app's dictionaries (sk.ts, cs.ts, en.ts) say.
SEO = {
    'sk': {
        'home': [
            'KD {kd} · Kráľovstvo {kd} v Rise of Kingdoms',
            'Kingdom {kd} v Rise of Kingdoms – KvK ako jeden tím, komunita na Discorde a pomoc nováčikom.',
        ],
        'calendar': [
            'Kalendár eventov · Rise of Kingdoms KD {kd}',
            'Všetky eventy kráľovstva KD {kd} v Rise of Kingdoms na jednom mieste – v tvojom čase aj v hernom čase UTC.',
        ],
        'event': [
            'Kalendár eventov KD {kd} – termín v tvojom čase a pripomienka na Discorde.',
            'Ďalší termín oznámime v kalendári KD {kd}.',
            'Event skončil.',
        ],
    },
    'cs': {
        'home': [
            'KD {kd} · Království {kd} v Rise of Kingdoms',
            'Kingdom {kd} v Rise of Kingdoms – KvK jako jeden tým, komunita na Discordu a pomoc nováčkům.',
        ],
        'calendar': [
            'Kalendář eventů · Rise of Kingdoms KD {kd}',
            'Všechny eventy království KD {kd} v Rise of Kingdoms na jednom místě – ve tvém čase i v herním čase UTC.',
        ],
        'event': [
            'Kalendář eventů KD {kd} – termín ve tvém čase a připomínka na Discordu.',
            'Další termín oznámíme v kalendáři KD {kd}.',
            'Event skončil.',
        ],
    },
    'en': {
        'home': [
            'KD {kd} · Rise of Kingdoms kingdom {kd}',
            'Kingdom {kd} in Rise of Kingdoms – KvK as one team, a Discord community and help for new players.',
        ],
        'calendar': [
            'Event calendar · Rise of Kingdoms KD {kd}',
            'All Rise of Kingdoms events of KD {kd} in one place – in your time and in game time (UTC).',
        ],
        'event': [
            'Event calendar of KD {kd} – the date in your time and a reminder on Discord.',
            'We will announce the next date in the KD {kd} calendar.',
            'The event is over.',
        ],
    },
}


def pack(kd: str, langs: list[str]) -> dict:
    seo = {lang: {key: [line.format(kd=kd) for line in lines] for key, lines in SEO[lang].items()} for lang in langs}
    return {
        'id': f'kd{kd}',
        'kd': kd,
        'langs': langs,
        'defaultLang': langs[0],
        'timeZone': 'Europe/Bratislava',
        'kvkStart': '',
        'kvkMigration': [],
        'launched': date.today().isoformat(),
        'siteName': f'Kingdom {kd}',
        'shortName': f'KD {kd}',
        'alternateNames': [f'KD {kd}', f'Rise of Kingdoms KD {kd}', f'ROK Kingdom {kd}'],
        'orgName': f'Kingdom {kd} – Rise of Kingdoms',
        'marquee': [f'Kingdom {kd}', 'Rise of Kingdoms'],
        'art': {'towerFlags': [], 'tagline': 'RISE OF KINGDOMS', 'discordTagline': 'RISE OF KINGDOMS'},
        'seed': {'alliance': None, 'officers': [], 'links': []},
        'seo': seo,
    }


def write(kd: str, langs: list[str]) -> None:
    unknown = set(langs) - set(SEO)
    if not kd.isdigit() or not langs or unknown:
        sys.exit(f'usage: tools/new-kd.sh <number> <langs>, langs from {",".join(SEO)} (the first one is the default)')
    target = INSTANCES / f'kd{kd}' / 'site.json'
    if target.exists():
        sys.exit(f'{target} already exists')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(pack(kd, langs), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def prune(kd: str) -> None:
    public = INSTANCES / f'kd{kd}' / 'public'
    for path in sorted(public.rglob('*'), reverse=True):
        if path.is_dir():
            if not any(path.iterdir()):
                path.rmdir()
            continue
        shared = next((base / path.relative_to(public) for base in SHARED if (base / path.relative_to(public)).exists()), None)
        # git may have checked the shared text files out with CRLF (Windows)
        if shared and shared.read_bytes().replace(b'\r\n', b'\n') == path.read_bytes().replace(b'\r\n', b'\n'):
            path.unlink()


if __name__ == '__main__':
    command, number, *rest = sys.argv[1:] or ['', '']
    if command == 'write':
        write(number, [lang for lang in ','.join(rest).split(',') if lang])
    elif command == 'prune':
        prune(number)
    else:
        sys.exit(__doc__)
