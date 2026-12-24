"""Everything only KD 1035 has stays with KD 1035 (Gether 22. 12. 2026): a new kingdom starts with the general website –
guides, calendar, an empty database – and the packs in instances/ are complete."""

import re
import tempfile
from datetime import date, timedelta
from io import StringIO
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.core.management import call_command
from django.test import TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from accounts.forum_views import cookie_name
from config import site
from guides.meta.sync import rendered_guides

from . import backups
from .instance_seed import apply_seed
from .models import Alliance, EventDate, KingdomEvent, Officer, SocialLink

# a pack made by tools/new-kd.sh in its shortest form: no seed, no joke
PLAIN = {
    'id': 'kd3000', 'kd': '3000', 'langs': ['sk', 'cs', 'en'], 'defaultLang': 'sk', 'timeZone': 'Europe/Bratislava',
    'launched': '2026-12-22', 'siteName': 'Kingdom 3000', 'shortName': 'KD 3000', 'seo': {'sk': {}},
}  # fmt: skip
# what is true of KD 1035 only: its number, alliance, leaders and players, the only Czech-Slovak kingdom
ONLY_1035 = re.compile(r'1035|CS35|CZ/SK|Methiu|Hefarion|R4 KD|slovensko-česk|česko-slovensk|NhwP6y9ssM|550189483954751', re.I)


def packs() -> dict[str, dict]:
    folder = next(p for p in (Path(settings.BASE_DIR) / 'instances', Path(settings.BASE_DIR).parent / 'instances') if p.is_dir())
    names = sorted(path.parent.name for path in folder.glob('*/site.json'))
    found = {}
    for name in names:
        with mock.patch.dict('os.environ', {'KD_INSTANCE': name}):
            found[name] = site.load_instance(Path(settings.BASE_DIR))
    return found


class PackTests(TestCase):
    def test_every_pack_is_complete(self):
        found = packs()
        self.assertIn('kd1035', found)
        for name, pack in found.items():
            with self.subTest(name):
                self.assertEqual((pack['id'], f'kd{pack["kd"]}'), (name, name))
                for key in ('timeZone', 'kvkStart', 'siteName', 'shortName', 'alternateNames', 'orgName', 'marquee'):
                    self.assertIn(key, pack)
                for lang in pack['langs']:
                    self.assertEqual([len(pack['seo'][lang][key]) for key in ('home', 'calendar', 'event')], [2, 2, 3])

    def test_only_kd1035_speaks_about_itself(self):
        for name, pack in packs().items():
            if name == site.HOME:
                self.assertNotIn('launched', pack)
                continue
            with self.subTest(name):
                self.assertRegex(pack['launched'], r'^\d{4}-\d{2}-\d{2}$')
                self.assertIsNone(ONLY_1035.search(str(pack)))


@override_settings(INSTANCE=PLAIN)
class PlainKingdomTests(TestCase):
    def test_the_first_start_leaves_nothing_of_kd1035(self):
        self.assertTrue(Officer.objects.exists())  # migration 0002
        call_command('init_instance', stdout=StringIO())
        self.assertFalse(Alliance.objects.exists())
        self.assertFalse(Officer.objects.exists())
        self.assertFalse(SocialLink.objects.exists())
        self.assertEqual(apply_seed(), [])

    def test_the_guides_do_not_name_kd1035(self):
        for guide in rendered_guides():
            for field, value in guide.items():
                self.assertIsNone(ONLY_1035.search(str(value)), f'{guide["slug"]}.{field}')
        html = {guide['slug']: guide['html_sk'] for guide in rendered_guides()}
        self.assertIn('Overené v hre', html['maximum-speedups-from-forts'])
        # the screenshots of a rally without the tag [CS35]
        figures = {name for text in html.values() for name in re.findall(r'figures/(fort-rally[\w-]+)', text)}
        self.assertEqual(figures, {'fort-rally-main-zaklada-general', 'fort-rally-farma-zaklada-general'})
        self.assertIn('len v kráľovstvách Season of Conquest.', html['commander-reset'])

    def test_the_events_do_not_name_kd1035(self):
        call_command('seed_initial_events', stdout=StringIO())
        self.assertGreater(KingdomEvent.objects.count(), 15)
        for event in KingdomEvent.objects.values():
            self.assertIsNone(ONLY_1035.search(str(event)), event['name_sk'])
        # when its irregular events ran is another kingdom's history
        self.assertTrue(EventDate.objects.exists())
        apply_seed()
        self.assertFalse(EventDate.objects.filter(start__lte=timezone.now()).exists())
        # run again on a live website: its own history stays
        event = KingdomEvent.objects.filter(irregular=True).first()
        EventDate.objects.create(event=event, start=timezone.now() - timedelta(days=3))
        apply_seed()
        self.assertEqual(EventDate.objects.filter(start__lte=timezone.now()).count(), 1)

    def test_its_own_names(self):
        self.assertEqual(site.user_agent().split(' ')[0], 'KD3000Bot')
        self.assertEqual(cookie_name(), 'kd3000_forum')
        # KD 1035's joke and its reactions are not here
        self.assertEqual(self.client.get('/api/reactions/brana-8/').status_code, 404)

    def test_the_news_are_in_the_sitemap_from_the_day_after_the_start(self):
        start = date.fromisoformat(site.instance()['launched'])
        for day, listed in ((start - timedelta(days=1), False), (start, False), (start + timedelta(days=1), True)):
            with self.subTest(day=day), mock.patch('guides.views.timezone.localdate', return_value=day):
                xml = self.client.get('/sitemap.xml').content.decode()
                self.assertIn('/glossary</loc>', xml)
                self.assertEqual('/news</loc>' in xml, listed)


@override_settings(INSTANCE=PLAIN)
class PlainBackupTests(TransactionTestCase):
    # SQLite cannot back up a database with an open transaction (TestCase)
    serialized_rollback = True

    def test_backups_carry_the_kingdom_and_old_names_are_pruned_too(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            # written before the backups of other kingdoms had their own name
            for day in (1, 2):
                (folder / f'kd1035_2000-01-0{day}_000000.sqlite3.gz').write_bytes(b'')
                (folder / f'kd1035_2000-01-0{day}_000000_uploads.tar.gz').write_bytes(b'')
            archive = backups.create_backup(folder, keep=2)
            self.assertTrue(archive.name.startswith('kd3000_'))
            self.assertEqual([p.name for p in backups.databases(folder)], ['kd1035_2000-01-02_000000.sqlite3.gz', archive.name])
            self.assertFalse((folder / 'kd1035_2000-01-01_000000_uploads.tar.gz').exists())
            self.assertTrue((folder / 'kd1035_2000-01-02_000000_uploads.tar.gz').exists())
            self.assertTrue(backups.pre_restore_copy(folder).name.startswith('pre-restore_kd3000_'))


class HomeKingdomTests(TestCase):
    def test_kd1035_keeps_its_own(self):
        self.assertEqual(apply_seed(), [])
        self.assertTrue(Officer.objects.filter(name='Hefarion').exists())
        self.assertEqual(site.user_agent(), 'KD1035Bot (https://github.com/Gether1996/kd_1035, 1.0)')
        self.assertEqual((cookie_name(), backups.prefix()), ('kd1035_forum', 'kd1035_'))
        self.assertEqual(self.client.get('/api/reactions/brana-8/').status_code, 200)
        self.assertIn('/news</loc>', self.client.get('/sitemap.xml').content.decode())
        html = {guide['slug']: guide for guide in rendered_guides()}
        self.assertIn('Gether, R4 KD 1035 – overené v hre', html['maximum-speedups-from-forts']['html_sk'])
        self.assertIn('Season of Conquest – to je aj KD 1035.', html['commander-reset']['html_sk'])
        self.assertIn('Season of Conquest – to je i KD 1035.', html['commander-reset']['html_cs'])
