"""The new commanders Julius Caesar Prime (leadership) and Cleopatra Prime (archer), released 14. 12. 2026, in the KvK
evaluation (Gether 19. 12. 2026: "pridaj ich do všetkých výberov commanderov"). Without these rows a march with either
of them would read "this pair is not evaluated".

Points like 0012 – the meta-rok.com field tier list (updated 13. 12. 2026: Z 110–120, S 92–100, A 84–90, B 76–82,
C 66–72), moved by WarDaddyChadski's tests where they say more (Testing Results: Cleo & Caesar, Is Caesar This Good?,
Commander Investment Tier List, 11.–13. 12. 2026) and Chisgule Gaming's open field guide (13. 12. 2026):

- Qin Shi Huang + Cleopatra Prime is Z #1 and beat Qin + Yi Seong-Gye (120) in 5v5 – 122, the best pair now;
- Cleopatra Prime leading the second archer march with Alp Arslan, Caesar, Zhuge Liang or Yi Seong-Gye is S – 97–98;
- Sun Tzu Prime + Caesar drew 2:2 with Sun Tzu Prime + Yi To (116) – 115; Yi To + Caesar is above Yi To + Liu Che
  (110) on meta-rok – 112; Bai Qi + Caesar "dominated" in place of Bai Qi + Liu Che – 104;
- Achilles + Caesar beat Achilles + Gang Gamchan every time (meta-rok only A) – 104; Arthur + Caesar (B, good
  reports) 90; William Marshal or Attila + Caesar (reports only) 88; Zhuge Liang + Caesar (A) 86; Ragnar + Caesar (C) 70;
- Chadski's untested "might be the best" Ivan IV + Caesar and Qin Shi Huang + Caesar – 104 until there are reports;
- Caesar leading a march has the wrong talent tree ("okay" with Vercingetorix, Chisgule) – 60; Alp Arslan leading
  Cleopatra – 85 (0012: a reversed order at most 85 % of the listed one).

Formations: Cleopatra Prime Wedge (meta-rok), Julius Caesar Prime Pincer behind Sun Tzu, Delta with cavalry – only
counts if he leads. The superadmin changes all of it in Premenné; a row already on the server is left as it is."""

import unicodedata
from decimal import Decimal

from django.db import migrations

PAIRS = [
    ('Qin Shi Huang', 'Cleopatra Prime', 122),
    ('Cleopatra Prime', 'Alp Arslan', 98),
    ('Cleopatra Prime', 'Julius Caesar Prime', 98),
    ('Cleopatra Prime', 'Zhuge Liang', 97),
    ('Cleopatra Prime', 'Yi Seong-Gye', 97),
    ('Alp Arslan', 'Cleopatra Prime', 85),
    ('Sun Tzu Prime', 'Julius Caesar Prime', 115),
    ('Yi To', 'Julius Caesar Prime', 112),
    ('Bai Qi', 'Julius Caesar Prime', 104),
    ('Achilles', 'Julius Caesar Prime', 104),
    ('Ivan IV', 'Julius Caesar Prime', 104),
    ('Qin Shi Huang', 'Julius Caesar Prime', 104),
    ('Arthur Pendragon', 'Julius Caesar Prime', 90),
    ('William Marshal', 'Julius Caesar Prime', 88),
    ('Attila', 'Julius Caesar Prime', 88),
    ('Zhuge Liang', 'Julius Caesar Prime', 86),
    ('Ragnar Lodbrok Prime', 'Julius Caesar Prime', 70),
    ('Julius Caesar Prime', 'Vercingetorix', 60),
]
FORMATIONS = {
    'Cleopatra Prime': ['wedge'],
    'Julius Caesar Prime': ['pincer', 'delta'],
}


def fold(name):
    # without diacritics and case, like the page compares names (0012_commander_pairs)
    return unicodedata.normalize('NFD', name).encode('ascii', 'ignore').decode().casefold().strip()


def add(apps, schema_editor):
    CommanderPair = apps.get_model('guides', 'CommanderPair')
    existing = {(fold(p.primary), fold(p.secondary)) for p in CommanderPair.objects.all()}
    CommanderPair.objects.bulk_create(
        CommanderPair(primary=p, secondary=s, points=Decimal(n))
        for p, s, n in PAIRS
        if (fold(p), fold(s)) not in existing
    )
    CommanderFormation = apps.get_model('guides', 'CommanderFormation')
    known = {fold(row.commander) for row in CommanderFormation.objects.all()}
    CommanderFormation.objects.bulk_create(
        CommanderFormation(commander=name, formations=formations)
        for name, formations in FORMATIONS.items()
        if fold(name) not in known
    )


class Migration(migrations.Migration):
    dependencies = [('guides', '0019_crystal_specialty')]

    operations = [migrations.RunPython(add, migrations.RunPython.noop)]
