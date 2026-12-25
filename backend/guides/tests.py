import importlib
import json
import re
import tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest import mock
from xml.sax.saxutils import escape

from django.apps import apps as django_apps
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone
from kingdom.models import KingdomEvent

from . import commander_index, roster
from .meta import render as render_module
from .meta import LAST_UPDATE, MODULES, commanders
from .meta.render import (
    COMMANDER_DIR, GEAR_DIR, SPECIALTY_DIR, commander_icons, gear_icons, render, slug, specialty_icon, verified_note,
)  # fmt: skip
from .meta.sync import rendered_guides, sync_guides
from .models import Guide, GuideImage
from .sanitize import clean_html
from .serializers import GuideDetailSerializer
from .slugs import MOVED


class SanitizeTests(TestCase):
    def test_removes_scripts_styles_and_handlers(self):
        html = clean_html(
            '<style>body{display:none}</style><h2 onclick="x()">MGE</h2><script>alert(1)</script>'
            '<a href="javascript:alert(1)">bad</a><img src="/uploads/a.png" onerror="x()">'
        )
        self.assertEqual(html, '<h2>MGE</h2><a rel="noopener noreferrer">bad</a><img src="/uploads/a.png">')

    def test_keeps_tables_and_video_embeds_only(self):
        html = clean_html(
            '<table><tr><td colspan="2">Sun Tzu + Joan</td></tr></table>'
            '<iframe src="https://www.youtube.com/embed/abc"></iframe><iframe src="https://evil.test/"></iframe>'
        )
        self.assertIn('<td colspan="2">Sun Tzu + Joan</td>', html)
        self.assertIn('<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>', html)
        self.assertIn('<iframe></iframe>', html)

    def test_youtube_embeds_use_the_privacy_enhanced_mode(self):
        self.assertEqual(
            clean_html('<iframe src="https://www.youtube.com/embed/x?start=60"></iframe>'),
            '<iframe src="https://www.youtube-nocookie.com/embed/x?start=60"></iframe>',
        )
        for kept in ('https://www.youtube-nocookie.com/embed/x', 'https://player.twitch.tv/?video=1&parent=kd1035.eu'):
            with self.subTest(kept):
                self.assertIn(f'src="{escape(kept)}"', clean_html(f'<iframe src="{escape(kept)}"></iframe>'))

    def test_migration_cleans_guides_saved_before_and_keeps_their_date(self):
        migration = importlib.import_module('guides.migrations.0006_youtube_nocookie')
        guide = Guide.objects.create(category='eventy', title_sk='Video', slug='video', html_sk='<p>x</p>')
        old = '<p>MGE</p><iframe src="https://www.youtube.com/embed/x"></iframe>'
        Guide.objects.filter(pk=guide.pk).update(html_sk=old, html_cs=old)  # as saved before the rewrite
        updated_at = Guide.objects.get(pk=guide.pk).updated_at

        migration.clean_saved_html(django_apps, None)
        guide.refresh_from_db()
        new = '<p>MGE</p><iframe src="https://www.youtube-nocookie.com/embed/x"></iframe>'
        self.assertEqual((guide.html_sk, guide.html_cs), (new, new))
        self.assertEqual(guide.updated_at, updated_at)


class MetaGuidesTests(TestCase):
    def test_rendered_guides_are_clean_bilingual_with_short_excerpts(self):
        for module in MODULES:
            note = verified_note(module.VERIFIED, module.NOTE)
            for guide in module.GUIDES:
                for lang in ('sk', 'cs'):
                    html = render(guide['blocks'], lang, note)
                    # what the sync writes is exactly what the sanitizer keeps
                    self.assertEqual(clean_html(html), html, guide['slug'])
        guides = list(rendered_guides())
        slugs = [g['slug'] for g in guides]
        self.assertEqual(len(slugs), len(set(slugs)))
        self.assertGreaterEqual(len([g for g in guides if g['category'] == 'commanderi']), 9)
        self.assertGreaterEqual(len([g for g in guides if g['category'] == 'vybava']), 7)
        self.assertGreaterEqual(len([g for g in guides if g['category'] == 'eventy']), 10)
        self.assertGreaterEqual(len([g for g in guides if g['category'] == 'tipy']), 1)
        for data in guides:
            self.assertIn(data['category'], Guide.Category.values)
            self.assertIn(data['specialty'], ['', *Guide.Specialty.values], data['slug'])
            self.assertNotEqual(data['html_sk'], data['html_cs'], data['slug'])
            guide = Guide(**data)
            for lang in ('sk', 'cs'):
                self.assertTrue(0 < len(guide.excerpt(lang)) <= 160, data['slug'])

    def test_every_item_in_equipment_tables_has_an_icon(self):
        # a new item from the monthly meta update needs its icon in guides/static/guides/gear (see CLAUDE.md)
        from .meta import equipment

        for guide in equipment.GUIDES:
            for block in guide['blocks']:
                if block[0] != 'table':
                    continue
                for row in block[2]:
                    for column in ('item', 'accessory'):
                        if column in row:
                            self.assertTrue(gear_icons(row[column]), f'{guide["slug"]}: no icon for {row[column]}')
        for path in GEAR_DIR.glob('*'):
            self.assertEqual(path.suffix, '.webp', path.name)
            self.assertLess(path.stat().st_size, 30_000, path.name)

    def test_fetch_gear_icons_saves_a_square_webp(self):
        from io import BytesIO, StringIO
        from unittest import mock

        from django.core.management import CommandError, call_command
        from PIL import Image

        from .management.commands import fetch_gear_icons

        png = BytesIO()
        Image.new('RGBA', (200, 120), (200, 150, 40, 255)).save(png, 'PNG')
        page = b'<img src="/_astro/navars_control.Ab1_x.webp"><img src="/_astro/navars_control.Ab1_x_Q9z.webp">'
        urls = []

        def fetch(url):
            urls.append(url)
            return page if url == fetch_gear_icons.PAGE else png.getvalue()

        with tempfile.TemporaryDirectory() as folder, mock.patch.object(fetch_gear_icons, 'fetch', fetch), \
                mock.patch.object(fetch_gear_icons, 'GEAR_DIR', Path(folder)):  # fmt: skip
            call_command('fetch_gear_icons', 'Navar’s Control', stdout=StringIO())
            with Image.open(Path(folder) / 'navars-control.webp') as icon:
                self.assertEqual((icon.format, icon.size), ('WEBP', (96, 96)))
            self.assertEqual(urls[-1], 'https://codexhelper.com/_astro/navars_control.Ab1_x.webp')
            with self.assertRaises(CommandError):
                call_command('fetch_gear_icons', 'Unknown Blade', stdout=StringIO())

    def test_pair_tables_have_no_f2p_column(self):
        # Gether, 10. 10. 2026: the F2P column goes everywhere
        for guide in commanders.GUIDES:
            for block in guide['blocks']:
                if block[0] == 'pairs':
                    self.assertNotIn('f2p', block[1], guide['slug'])
                    self.assertFalse(any('f2p' in row for row in block[2]), guide['slug'])

    def test_sources_are_named_only_in_the_sources_list(self):
        # Gether, 10. 10. 2026: no "podľa Chadského" in the text, the video is listed under Zdroje
        for module in MODULES:
            note = verified_note(module.VERIFIED, module.NOTE)
            for guide in module.GUIDES:
                for lang in ('sk', 'cs'):
                    html = render(guide['blocks'], lang, note)
                    text = html.split('<h2>Zdroje</h2>')[0]
                    self.assertNotIn('Chadsk', text, guide['slug'])
                    self.assertNotIn('WarDaddy', text, guide['slug'])

    def test_a_source_without_a_link_and_tips_without_dates(self):
        from .meta import tips

        html = render([('sources', [({'sk': 'Gether – overené v hre', 'cs': 'Gether – ověřeno ve hře'}, '')])], 'cs', {})
        self.assertIn('<li>Gether – ověřeno ve hře</li>', html)
        self.assertEqual(clean_html(html), html)
        guides = {g['slug']: g for g in rendered_guides([tips])}
        for guide in guides.values():
            for lang in ('sk', 'cs'):
                html = guide[f'html_{lang}']
                self.assertNotIn('Stav k', html)
                # the text only – a link may carry digits (an X post id: status/2014…)
                visible = re.sub(r'href="[^"]*"', '', html)
                self.assertNotRegex(visible, r'\(\d\d/20\d\d\)|20\d\d')

    def test_every_reward_item_and_figure_exists(self):
        from .meta.render import FIGURE_DIR, ITEM_DIR, PerKingdom

        for module in MODULES:
            for guide in module.GUIDES:
                for block in guide['blocks']:
                    if block[0] == 'rewards':
                        for item, _ in block[1]:
                            self.assertTrue((ITEM_DIR / f'{item}.webp').exists(), item)
                    if block[0] == 'figure':
                        for file in [block[1].home, block[1].other] if isinstance(block[1], PerKingdom) else [block[1]]:
                            self.assertTrue((FIGURE_DIR / file).exists(), file)
        html = render([('rewards', [('gold-key', {'sk': 'Gold key', 'cs': 'Gold key'})])], 'sk', {})
        self.assertEqual(clean_html(html), html)
        self.assertIn('src="/static/guides/items/gold-key.webp"', html)

    def test_lineups_are_portraits_with_the_names_in_alt_and_title(self):
        html = render([('lineups', [('KvK1', [('Ivan IV', 'Achilles'), ('Sun Tzu',)])])], 'sk', {})
        self.assertEqual(clean_html(html), html)
        self.assertIn('<strong>KvK1</strong>', html)
        self.assertIn('<span class="army" title="Ivan IV + Achilles">', html)
        self.assertIn('src="/static/guides/commanders/ivan-iv.webp" alt="Ivan IV" title="Ivan IV"', html)
        self.assertIn('<span class="army" title="Sun Tzu"><img', html)

    def test_every_commander_in_pair_tables_has_a_portrait(self):
        # a new commander from the monthly meta update needs a portrait: manage.py fetch_commander_icons "Name"
        for guide in commanders.GUIDES:
            for block in guide['blocks']:
                if block[0] == 'lineups':  # portraits only, no names next to them
                    for _, armies in block[1]:
                        for name in (name for army in armies for name in army):
                            self.assertEqual(commander_icons(name), [slug(name)], f'{guide["slug"]}: {name}')
                if block[0] != 'pairs':
                    continue
                for row in block[2]:
                    for column in ('primary', 'secondary'):
                        if isinstance(row[column], str):  # t('ktokoľvek', …) is not a commander
                            for name in row[column].split(' / '):
                                self.assertEqual(commander_icons(name), [slug(name)], f'{guide["slug"]}: {name}')
        for path in COMMANDER_DIR.glob('*'):
            self.assertEqual(path.suffix, '.webp', path.name)
            self.assertLess(path.stat().st_size, 30_000, path.name)

    def test_fetch_commander_icons_uses_the_rokstats_hero_id(self):
        from io import BytesIO, StringIO
        from unittest import mock

        from django.core.management import CommandError, call_command
        from PIL import Image

        from .management.commands import fetch_commander_icons

        png = BytesIO()
        Image.new('RGBA', (260, 260), (200, 150, 40, 255)).save(png, 'PNG')
        page = b'{"heroId":9,"slug":"minamoto-no-yoshitsune","url":"/commanders/minamoto-no-yoshitsune"}'
        urls = []

        def fetch(url):
            urls.append(url)
            return page if url == fetch_commander_icons.PAGE else png.getvalue()

        with tempfile.TemporaryDirectory() as folder, mock.patch.object(fetch_commander_icons, 'fetch', fetch), \
                mock.patch.object(fetch_commander_icons, 'COMMANDER_DIR', Path(folder)):  # fmt: skip
            call_command('fetch_commander_icons', 'Minamoto', stdout=StringIO())
            self.assertTrue((Path(folder) / 'minamoto.webp').exists())
            self.assertEqual(urls[-1], 'https://app.rokstats.online/img/commanders/9/portrait')
            with self.assertRaises(CommandError):
                call_command('fetch_commander_icons', 'Nobody', stdout=StringIO())

    def test_every_specialty_has_an_icon(self):
        # a new Guide.Specialty needs its in-game tag: manage.py fetch_specialty_icons
        from PIL import Image

        for specialty in Guide.Specialty.values:
            with Image.open(SPECIALTY_DIR / f'{specialty}.webp') as icon:
                self.assertEqual((icon.format, icon.size), ('WEBP', (96, 96)), specialty)
            self.assertEqual(specialty_icon(specialty), f'/static/guides/specialties/{specialty}.webp')
        self.assertIsNone(specialty_icon(''))
        self.assertIsNone(specialty_icon('siege'))
        self.assertEqual(sorted(path.stem for path in SPECIALTY_DIR.glob('*')), sorted(Guide.Specialty.values))

    def test_troop_tags_have_the_colours_of_their_troops(self):
        """Gether 11. 11. 2026: infantry blue, cavalry green, archers red like the game's Armament Info – a fresh
        fetch_specialty_icons recolours them again"""
        from PIL import Image

        from .management.commands.fetch_specialty_icons import CRIT_DIR, CRIT_TROOPS, TINTS, tinted

        for specialty, (hue, _) in TINTS.items():
            with Image.open(SPECIALTY_DIR / f'{specialty}.webp') as icon:
                self.assertTrue(tinted(icon, hue), specialty)
        with Image.open(SPECIALTY_DIR / 'archer.webp') as icon:
            self.assertTrue(tinted(icon, 0))
        # the crit badge of the equipment stays red like in the game (Gether: "pri kritoch ponechaj všade červené")
        self.assertEqual(sorted(path.stem for path in CRIT_DIR.glob('*')), sorted(CRIT_TROOPS))
        for troop in CRIT_TROOPS:
            with Image.open(CRIT_DIR / f'{troop}.webp') as icon:
                self.assertEqual((icon.format, icon.size), ('WEBP', (96, 96)), troop)
                self.assertTrue(tinted(icon, 0), troop)

    def test_fetch_specialty_icons_reads_the_rokstats_tags(self):
        import json
        from io import BytesIO, StringIO
        from unittest import mock

        from django.core.management import CommandError, call_command
        from PIL import Image

        from .management.commands import fetch_specialty_icons

        png = BytesIO()
        Image.new('RGBA', (99, 99), (200, 60, 50, 255)).save(png, 'PNG')
        tags = {
            str(number): {'slug': specialty, 'icon': f'/icons/type{number}.png'}
            for number, specialty in enumerate(Guide.Specialty.values, start=1)
        }
        page = '<script type="application/json" id="commander-catalog-data">{}</script>'
        urls = []

        def fetch(url, tags=tags):
            urls.append(url)
            if url == fetch_specialty_icons.PAGE:
                return page.format(json.dumps({'tags': tags})).encode()
            return png.getvalue()

        with tempfile.TemporaryDirectory() as folder, tempfile.TemporaryDirectory() as crit, \
                mock.patch.object(fetch_specialty_icons, 'fetch', fetch), \
                mock.patch.object(fetch_specialty_icons, 'SPECIALTY_DIR', Path(folder)), \
                mock.patch.object(fetch_specialty_icons, 'CRIT_DIR', Path(crit)):  # fmt: skip
            call_command('fetch_specialty_icons', stdout=StringIO())
            # the troop tags in the game's red for the crit badge too
            self.assertEqual(sorted(path.stem for path in Path(crit).glob('*.webp')), sorted(fetch_specialty_icons.CRIT_TROOPS))
            with Image.open(Path(crit) / 'infantry.webp') as icon:
                self.assertTrue(fetch_specialty_icons.tinted(icon, 0))
            with Image.open(Path(folder) / 'garrison.webp') as icon:
                self.assertEqual((icon.format, icon.size), ('WEBP', (96, 96)))
            # the fort emblem is cut from Gether's screenshot, not downloaded
            own = sorted(fetch_specialty_icons.OWN)
            self.assertEqual(
                sorted(path.stem for path in Path(folder).glob('*.webp')),
                sorted(set(Guide.Specialty.values) - set(own)),
            )
            self.assertIn('https://app.rokstats.online/icons/type1.png', urls)
            # the troop tags in the colours of their troops (Gether 11. 11. 2026), the others as the game draws them
            tinted = fetch_specialty_icons.tinted
            with Image.open(Path(folder) / 'infantry.webp') as icon:
                self.assertTrue(tinted(icon, 207))
            with Image.open(Path(folder) / 'garrison.webp') as icon:
                self.assertFalse(tinted(icon, 207))
            # recolouring again leaves the files as they are (webp is lossy)
            before = (Path(folder) / 'cavalry.webp').read_bytes()
            out = StringIO()
            call_command('fetch_specialty_icons', '--tint', stdout=out)
            self.assertIn('cavalry already tinted', out.getvalue())
            self.assertEqual((Path(folder) / 'cavalry.webp').read_bytes(), before)

            del tags['4']  # a tag the catalog does not have any more
            with self.assertRaises(CommandError):
                call_command('fetch_specialty_icons', stdout=StringIO())

    def test_gear_icons_follow_the_text(self):
        self.assertEqual(commander_icons('Sun Tzu Prime + Sun Tzu'), ['sun-tzu-prime', 'sun-tzu'])
        self.assertEqual(gear_icons('Horn of Fury + Ring of Doom'), ['horn-of-fury', 'ring-of-doom'])
        self.assertEqual(gear_icons('Pendant of Eternal Night pre Qin Shi Huanga'), ['pendant-of-eternal-night'])
        self.assertEqual(gear_icons({'sk': 'Navar’s Control (KvK)', 'cs': '-'}), ['navars-control'])
        self.assertEqual(gear_icons('epická výbava'), [])

    def test_verified_note(self):
        note = verified_note('2026-07', {'sk': 'A.', 'cs': 'B.', 'en': 'C.'})
        self.assertEqual(note, {'sk': 'Stav k júlu 2026. A.', 'cs': 'Stav k červenci 2026. B.', 'en': 'As of July 2026. C.'})
        # a note without English (older data) falls back to Slovak
        self.assertEqual(verified_note('2026-07', {'sk': 'A.', 'cs': 'B.'})['en'], 'As of July 2026. A.')


class MetaSyncTests(TestCase):
    def setUp(self):
        Guide.objects.all().delete()

    def test_creates_guides_and_second_run_changes_nothing(self):
        stats = sync_guides()
        self.assertEqual(stats['created'], len(list(rendered_guides())))
        self.assertTrue(Guide.objects.filter(auto_update=True, is_published=True).exists())
        before = dict(Guide.objects.values_list('slug', 'updated_at'))
        self.assertEqual(sync_guides(), {'created': 0, 'updated': 0, 'unpublished': 0})
        self.assertEqual(dict(Guide.objects.values_list('slug', 'updated_at')), before)

    def test_updates_only_auto_guides(self):
        sync_guides()
        Guide.objects.filter(slug='cavalry-pairs').update(html_sk='<p>stará meta</p>')
        Guide.objects.filter(slug='infantry-pairs').update(html_sk='<p>môj text</p>', auto_update=False)
        self.assertEqual(sync_guides()['updated'], 1)
        self.assertNotEqual(Guide.objects.get(slug='cavalry-pairs').html_sk, '<p>stará meta</p>')
        self.assertEqual(Guide.objects.get(slug='infantry-pairs').html_sk, '<p>môj text</p>')

    def test_a_new_position_alone_keeps_the_update_date(self):
        sync_guides()
        guide = Guide.objects.get(slug='gathering-pairs')
        Guide.objects.filter(pk=guide.pk).update(order=guide.order + 1)  # as if a guide before it was dropped
        self.assertEqual(sync_guides()['updated'], 0)
        moved = Guide.objects.get(pk=guide.pk)
        self.assertEqual((moved.order, moved.updated_at), (guide.order, guide.updated_at))

    def test_specialties_come_from_the_meta(self):
        sync_guides()
        self.assertEqual(
            dict(Guide.objects.filter(is_published=True).exclude(specialty='').values_list('slug', 'specialty')),
            {
                'cavalry-pairs': 'cavalry', 'infantry-pairs': 'infantry', 'archer-pairs': 'archer',
                'siege-pairs': 'engineering', 'garrison-pairs': 'garrison',
                'rally-pairs': 'conquering', 'barbarian-and-fort-pairs': 'peacekeeping',
                'gathering-pairs': 'gathering', 'cavalry-equipment': 'cavalry', 'infantry-equipment': 'infantry',
                'archer-equipment': 'archer', 'leadership-equipment': 'leadership',
                'maximum-speedups-from-forts': 'barbarian-fort', 'gathering-marches': 'gathering',
                'crystal-tech': 'crystal',
            },
        )  # fmt: skip

    def test_migration_sets_specialties_and_keeps_the_date(self):
        migration = importlib.import_module('guides.migrations.0007_guide_specialty')
        sync_guides()
        # as before migration 0022: the guides stood on their Slovak addresses
        old = {new: slug for slug, new in MOVED.items()}
        for guide in Guide.objects.filter(slug__in=old):
            Guide.objects.filter(pk=guide.pk).update(slug=old[guide.slug])
        # the migration knows the specialties of the meta modules (and of guides dropped from them later)
        # tips and the siege guide (11. 10. 2026) came later – their icon is set by the sync itself; a deployed
        # migration is never edited
        later = {'pary-pre-siege'}
        meta = {
            old.get(g['slug'], g['slug']): g['specialty']
            for g in rendered_guides()
            if g['specialty'] and g['category'] != 'tipy' and old.get(g['slug']) not in later
        }
        self.assertEqual({slug: s for slug, s in migration.SPECIALTIES.items() if slug in meta}, meta)
        Guide.objects.update(specialty='')  # as before the migration
        Guide.objects.filter(slug='pary-pre-pechotu').update(specialty='archer')  # already set by hand
        before = dict(Guide.objects.values_list('slug', 'updated_at'))

        migration.set_specialties(django_apps, None)
        self.assertEqual(Guide.objects.get(slug='pary-pre-rally').specialty, 'conquering')
        self.assertEqual(Guide.objects.get(slug='pary-pre-pechotu').specialty, 'archer')
        self.assertEqual(Guide.objects.get(slug='pary-pre-f2p-a-zaciatok').specialty, '')
        self.assertEqual(dict(Guide.objects.values_list('slug', 'updated_at')), before)

    def test_every_meta_guide_has_an_english_address(self):
        slugs = {g['slug'] for g in rendered_guides()}
        self.assertEqual(slugs & set(MOVED), set())
        # a guide dropped from the meta stays in the table, hidden
        self.assertEqual(set(MOVED.values()) - slugs, {'leadership-pairs'})
        self.assertEqual(len(set(MOVED.values())), len(MOVED))

    def test_migration_gives_english_addresses_and_keeps_the_date(self):
        migration = importlib.import_module('guides.migrations.0022_english_slugs')
        Guide.objects.all().delete()
        for slug in ('pary-pre-jazdu', 'reset-commandera', 'commander-reset', 'moj-navod'):
            Guide.objects.create(category='tipy', slug=slug, title_sk=slug, html_sk='<p>x</p>')
        event = KingdomEvent.objects.create(
            name_sk='Event', starts_at=datetime(2026, 12, 1, tzinfo=UTC), guide=Guide.objects.get(slug='pary-pre-jazdu')
        )
        before = dict(Guide.objects.values_list('pk', 'updated_at'))
        for _ in range(2):  # a second run changes nothing
            migration.rename(django_apps, None)
            # an address already taken, and a guide written by hand, stay as they are
            self.assertEqual(
                set(Guide.objects.values_list('slug', flat=True)),
                {'cavalry-pairs', 'reset-commandera', 'commander-reset', 'moj-navod'},
            )
        self.assertEqual(dict(Guide.objects.values_list('pk', 'updated_at')), before)
        event.refresh_from_db()
        self.assertEqual(event.guide.slug, 'cavalry-pairs')

    def test_hand_written_guide_with_the_same_slug_is_left_alone(self):
        Guide.objects.create(category='vybava', slug='cavalry-equipment', title_sk='Môj set', html_sk='<p>môj</p>')
        sync_guides()
        self.assertEqual(Guide.objects.get(slug='cavalry-equipment').title_sk, 'Môj set')

    def test_auto_guide_dropped_from_the_content_is_unpublished(self):
        Guide.objects.create(category='vybava', slug='stary-navod', title_sk='x', html_sk='<p>x</p>', auto_update=True)
        Guide.objects.create(category='vybava', slug='rucny-navod', title_sk='y', html_sk='<p>y</p>')
        self.assertEqual(sync_guides()['unpublished'], 1)
        self.assertFalse(Guide.objects.get(slug='stary-navod').is_published)
        self.assertTrue(Guide.objects.get(slug='rucny-navod').is_published)


class AdminAutoUpdateTests(TestCase):
    def setUp(self):
        self.client.force_login(get_user_model().objects.create_superuser('boss', password='test-only'))
        self.guide = Guide.objects.create(
            category='vybava', slug='set', title_sk='Set', html_sk='<p>a</p>', auto_update=True
        )

    def save(self, **changes):
        data = {
            'category': 'vybava', 'title_sk': 'Set', 'title_cs': '', 'slug': 'set', 'is_published': 'on',
            'auto_update': 'on', 'order': 0, 'html_sk': '<p>a</p>', 'html_cs': '',
            'images-TOTAL_FORMS': 0, 'images-INITIAL_FORMS': 0, 'images-MIN_NUM_FORMS': 0, 'images-MAX_NUM_FORMS': 1000,
        }  # fmt: skip
        data.update(changes)
        response = self.client.post(f'/admin/guides/guide/{self.guide.pk}/change/', data)
        self.assertEqual(response.status_code, 302)
        self.guide.refresh_from_db()

    def test_saving_without_content_change_keeps_auto_update(self):
        self.save(html_sk='<p>a</p>\r\n', order=3)  # browsers send CRLF
        self.assertTrue(self.guide.auto_update)

    def test_setting_the_specialty_keeps_auto_update(self):
        self.save(specialty='archer')
        self.assertEqual((self.guide.specialty, self.guide.auto_update), ('archer', True))

    def test_hand_edit_turns_auto_update_off(self):
        self.save(html_sk='<p>b</p>')
        self.assertFalse(self.guide.auto_update)

    def test_ticking_the_checkbox_while_editing_keeps_it_on(self):
        Guide.objects.filter(pk=self.guide.pk).update(auto_update=False)
        with mock.patch('guides.admin._meta_slugs', return_value={'set'}):
            self.save(html_sk='<p>c</p>')  # ticking the box in the same save keeps it on
        self.assertTrue(self.guide.auto_update)

    def test_a_guide_of_its_own_cannot_be_updated_automatically(self):
        # the sync hides every auto-updated guide the meta modules do not write
        Guide.objects.filter(pk=self.guide.pk).update(auto_update=False)
        with mock.patch('guides.admin.messages.warning') as warning:
            self.save(html_sk='<p>c</p>')
        warning.assert_called_once()
        self.assertEqual((self.guide.auto_update, self.guide.html_sk), (False, '<p>c</p>'))
        # a new one with the box ticked too
        data = {
            'category': 'vybava', 'title_sk': 'Nový', 'title_cs': '', 'slug': 'novy', 'is_published': 'on', 'auto_update': 'on',
            'order': 0, 'html_sk': '<p>n</p>', 'html_cs': '',
            'images-TOTAL_FORMS': 0, 'images-INITIAL_FORMS': 0, 'images-MIN_NUM_FORMS': 0, 'images-MAX_NUM_FORMS': 1000,
        }  # fmt: skip
        self.assertEqual(self.client.post('/admin/guides/guide/add/', data).status_code, 302)
        self.assertFalse(Guide.objects.get(slug='novy').auto_update)

    def test_moving_or_hiding_a_guide_keeps_its_date(self):
        old = timezone.now() - timedelta(days=30)
        Guide.objects.filter(pk=self.guide.pk).update(updated_at=old, auto_update=False)
        self.save(order=5, auto_update='')
        self.save(order=5, auto_update='', is_published='')
        self.assertEqual((self.guide.order, self.guide.is_published, self.guide.updated_at), (5, False, old))
        self.save(order=5, auto_update='', title_sk='Set 2')
        self.assertGreater(self.guide.updated_at, old)

    def test_a_meta_guide_keeps_its_address_and_is_hidden_not_deleted(self):
        # the next start would create it again on the old address
        page = f'/admin/guides/guide/{self.guide.pk}'
        with mock.patch('guides.admin._meta_slugs', return_value={'set'}):
            self.save(slug='set-2', auto_update='')
            self.assertEqual((self.guide.slug, self.guide.auto_update), ('set', False))
            self.assertEqual(self.client.post(f'{page}/delete/', {'post': 'yes'}).status_code, 403)
            bulk = {'action': 'delete_selected', '_selected_action': [self.guide.pk], 'post': 'yes'}
            self.client.post('/admin/guides/guide/', bulk)
            self.assertTrue(Guide.objects.filter(pk=self.guide.pk).exists())
        self.save(slug='set-2', auto_update='')
        self.assertEqual(self.guide.slug, 'set-2')
        self.assertEqual(self.client.post(f'{page}/delete/', {'post': 'yes'}).status_code, 302)
        self.assertFalse(Guide.objects.filter(pk=self.guide.pk).exists())

    def test_an_image_is_added_or_deleted_never_replaced(self):
        image = GuideImage.objects.create(guide=self.guide, image='guides/2026/12/old.png')
        rows = {
            'images-TOTAL_FORMS': 1, 'images-INITIAL_FORMS': 1, 'images-0-id': image.pk, 'images-0-guide': self.guide.pk,
        }  # fmt: skip
        self.save(**rows, **{'images-0-image': SimpleUploadedFile('new.png', b'x', 'image/png')})
        self.assertEqual(self.guide.images.get().image.name, 'guides/2026/12/old.png')
        self.save(**rows, **{'images-0-DELETE': 'on'})
        self.assertFalse(self.guide.images.exists())
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            gif = SimpleUploadedFile('new.gif', b'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;', 'image/gif')
            self.save(**{'images-TOTAL_FORMS': 1, 'images-0-guide': self.guide.pk, 'images-0-image': gif})
            self.assertTrue(self.guide.images.get().image.name.endswith('.gif'))

    def test_a_field_the_next_sync_restores_warns(self):
        for change in ({'order': 3}, {'category': 'eventy'}, {'specialty': 'archer'}):
            with self.subTest(change=change), mock.patch('guides.admin.messages.warning') as warning:
                self.save(**change)
                warning.assert_called_once()
                self.assertIn('aktualizovať automaticky', warning.call_args.args[1])
                self.assertTrue(self.guide.auto_update)
                self.save()  # back
        with mock.patch('guides.admin.messages.warning') as warning:
            self.save()  # nothing changed
            self.save(order=3, html_sk='<p>b</p>')  # a hand edit: the guide is no longer updated
        warning.assert_not_called()
        self.assertFalse(self.guide.auto_update)


class SiteStatusTests(TestCase):
    def test_reports_the_meta_check_or_a_newer_guide_change(self):
        Guide.objects.all().delete()
        self.assertEqual(self.client.get('/api/status/').json(), {'updated': LAST_UPDATE, 'meta_verified': LAST_UPDATE})

        guide = Guide.objects.create(category='vybava', slug='novy', title_sk='Nový', html_sk='<p>x</p>')
        Guide.objects.filter(pk=guide.pk).update(updated_at=datetime(2030, 1, 2, 12, tzinfo=UTC))
        self.assertEqual(self.client.get('/api/status/').json()['updated'], '2030-01-02')

        Guide.objects.filter(pk=guide.pk).update(is_published=False)  # hidden guides do not count
        self.assertEqual(self.client.get('/api/status/').json()['updated'], LAST_UPDATE)


class CommanderIndexTests(TestCase):
    def setUp(self):
        Guide.objects.all().delete()
        sync_guides()
        commander_index._cache.clear()

    def entries(self, name):
        return next(item['entries'] for item in commander_index.commander_index() if item['name'] == name)

    def test_api_lists_ivan_iv_with_achilles_from_the_cavalry_guide(self):
        response = self.client.get('/api/commanders/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Cache-Control'], 'public, max-age=3600')
        ivan = next(item for item in response.json() if item['name'] == 'Ivan IV')
        self.assertEqual(ivan['icon'], '/static/guides/commanders/ivan-iv.webp')
        self.assertIn(
            {
                'slug': 'cavalry-pairs',
                'category': 'commanderi',
                'title_sk': 'Páry commanderov pre jazdu',
                'title_cs': 'Páry commanderů pro jízdu',
                'title_en': 'Commander pairs for cavalry',
                'role': 'primary',
                'partners': [{'name': 'Achilles', 'icon': '/static/guides/commanders/achilles.webp'}],
                'context_sk': '',
                'context_cs': '',
                'context_en': '',
            },
            ivan['entries'],
        )
        # the context is the troops column of a pair table or the label of a line-up
        contexts = {(e['slug'], e['context_sk'], e['context_cs']) for e in self.entries('Ivan IV')}
        self.assertIn(('how-to-pair-commanders', 'Jazda – pole', 'Jízda – pole'), contexts)
        self.assertIn(('cavalry-pairs', 'Tri bez Attilu', 'Tři bez Attily'), contexts)

    def test_every_commander_has_a_portrait_and_entries(self):
        index = commander_index.commander_index()
        self.assertEqual([item['name'] for item in index], sorted((item['name'] for item in index), key=str.casefold))
        for item in index:
            self.assertTrue(item['entries'], item['name'])
            for icon in [item['icon']] + [p['icon'] for e in item['entries'] for p in e['partners']]:
                self.assertTrue((COMMANDER_DIR / icon.rsplit('/', 1)[1]).exists(), icon)
            self.assertNotIn('f2p', item['entries'][0])
        self.assertEqual(len({item['icon'] for item in index}), len(index))

    def test_alternatives_anyone_and_single_commanders(self):
        marshal = self.entries('William Marshal')
        self.assertIn(['Attila', 'Gang Gamchan'], [[p['name'] for p in e['partners']] for e in marshal])
        self.assertIn(('primary', []), [(e['role'], e['partners']) for e in self.entries('Casimir III')])
        # a 1-tuple of a line-up: a commander to focus on, no partner
        self.assertIn(('solo', 'KvK2'), [(e['role'], e['context_sk']) for e in self.entries('Saladin')])

    def test_a_pair_repeated_in_a_line_up_is_listed_once(self):
        arthur = [(e['slug'], e['role'], e['partners'][0]['name']) for e in self.entries('Arthur Pendragon')]
        self.assertEqual(arthur.count(('cavalry-pairs', 'primary', 'Ivan IV')), 1)

    def test_hidden_or_hand_edited_guides_drop_out(self):
        def slugs():
            return {e['slug'] for item in commander_index.commander_index() for e in item['entries']}

        self.assertIn('rally-pairs', slugs())
        with self.assertNumQueries(1):  # cached: only the published slugs are read
            slugs()
        Guide.objects.filter(slug='rally-pairs').update(is_published=False)
        Guide.objects.filter(slug='infantry-pairs').update(auto_update=False)
        self.assertEqual(slugs() & {'rally-pairs', 'infantry-pairs'}, set())
        self.assertNotIn('Nebuchadnezzar II', [item['name'] for item in commander_index.commander_index()])

    def test_api_gives_the_line_ups_of_the_field_guides_in_their_order(self):
        response = self.client.get('/api/commanders/lineups/')
        self.assertEqual(response['Cache-Control'], 'public, max-age=3600')
        guides = {g['troop']: g for g in response.json()}
        self.assertEqual(set(guides), {'cavalry', 'infantry', 'archer'})
        for guide in guides.values():
            self.assertTrue(guide['pairs'] and guide['lineups'], guide['slug'])
            for pair in guide['pairs'] + [p for lineup in guide['lineups'] for p in lineup]:
                self.assertTrue(pair['primary'] and pair['secondary'], guide['slug'])
        first = guides['cavalry']['lineups'][0]
        self.assertEqual(first[0]['primary'][0]['name'], 'Arthur Pendragon')
        self.assertIn(['Attila', 'Gang Gamchan'], [[c['name'] for c in p['primary']] for p in guides['cavalry']['pairs']])
        Guide.objects.filter(slug='cavalry-pairs').update(is_published=False)
        Guide.objects.filter(slug='archer-pairs').update(auto_update=False)
        self.assertEqual([g['troop'] for g in self.client.get('/api/commanders/lineups/').json()], ['infantry'])

    def test_a_pair_row_without_both_commanders_fails_loudly(self):
        # the monthly meta update may change the columns of a pair table – the finder must not silently lose pairs
        row = {'primary': 'Attila', 'why': '…'}
        guide = {'slug': 'x', 'title': {'sk': 'X', 'cs': 'X'}, 'blocks': [('pairs', ['primary', 'why'], [row])]}
        with self.assertRaisesMessage(ValueError, 'x: pair row without secondary'):
            commander_index.build_index([guide])


class MentionCoverageTests(SimpleTestCase):
    """A commander a meta guide names must be in the pair finder (Huo Qubing was only in Sunset Canyon, 3. 11. 2026)
    or in commanders.MENTION_ONLY with a reason."""

    def uncovered(self, pair_guides=commanders.GUIDES):
        others = [guide for module in MODULES if module is not commanders for guide in module.GUIDES]
        indexed = {item['name'] for item in commander_index.build_index(pair_guides)}
        mentioned = commander_index.mentioned_commanders(list(pair_guides) + others)
        return {
            name: sorted(slugs)
            for name, slugs in mentioned.items()
            if name not in indexed and name not in commanders.MENTION_ONLY
        }

    def test_every_mentioned_commander_has_a_pair_or_a_reason(self):
        missing = self.uncovered()
        self.assertEqual(
            missing,
            {},
            'named in guides but missing in the pair finder – add a pair from a dated source to guides/meta/'
            'commanders.py, or the name to MENTION_ONLY with a reason: '
            + '; '.join(f'{name} ({", ".join(slugs)})' for name, slugs in sorted(missing.items())),
        )

    def test_mention_only_is_not_stale(self):
        mentioned = commander_index.mentioned_commanders()
        indexed = {item['name'] for item in commander_index.build_index()}
        self.assertEqual(sorted(commanders.MENTION_ONLY - set(mentioned)), [], 'no guide names them any more')
        self.assertEqual(sorted(commanders.MENTION_ONLY & indexed), [], 'they have a pair now')

    def test_a_commander_left_only_in_an_event_guide_is_reported(self):
        def without_huo(guide):
            blocks = [
                (block[0], block[1], [row for row in block[2] if row['primary'] != 'Huo Qubing'])
                if block[0] == 'pairs'
                else block
                for block in guide['blocks']
            ]
            return {**guide, 'blocks': blocks}

        pair_guides = [without_huo(guide) for guide in commanders.GUIDES]
        self.assertEqual(self.uncovered(pair_guides), {'Huo Qubing': ['sunset-canyon']})

    def test_longest_name_wins_and_sources_do_not_count(self):
        guide = {
            'slug': 'x',
            'blocks': [
                ('ul', [{'sk': 'Sun Tzu Prime + Richard.', 'cs': 'Joan of Arc'}, 'Sun Tzuov štýl']),
                ('sources', [('Huo Qubing Guide', 'https://example.com/huo-qubing')]),
            ],
        }
        self.assertEqual(
            commander_index.mentioned_commanders([guide]),
            {'Sun Tzu Prime': {'x'}, 'Richard': {'x'}, 'Joan of Arc': {'x'}},
        )


class MarchCommanderTests(TestCase):
    """guides/roster.py: the commanders a march may name (Gether 11. 10. 2026: older ones too, no golden keys or
    gathering)."""

    def setUp(self):
        Guide.objects.all().delete()
        sync_guides()
        commander_index._cache.clear()

    def test_every_roster_commander_has_a_portrait_and_a_unique_name(self):
        self.assertEqual(roster.missing_portraits(), [])
        names = [name for name, _ in roster.ROSTER]
        self.assertEqual(len(names), len(set(names)))
        self.assertFalse(set(names) & roster.EXCLUDED)

    def test_api_offers_older_commanders_but_not_golden_keys_or_gatherers(self):
        response = self.client.get('/api/commanders/marches/')
        self.assertEqual(response.status_code, 200)
        items = {item['name']: item for item in response.json()}
        # asked for by players: not in the meta, not in the golden keys
        for name in ('Yi Seong-Gye', 'Alexander Nevsky', 'Joan of Arc Prime', 'Richard', 'Saladin'):
            self.assertTrue(items[name]['pick'], name)
        self.assertEqual(items['Jan Žižka']['icon'], '/static/guides/commanders/jan-zizka.webp')
        # golden keys, gathering and epic commanders of our guides: listed for their portraits, not offered
        for name in ('Cao Cao', 'Seondeok', 'Constance', 'Sun Tzu', 'Joan of Arc'):
            self.assertFalse(items[name]['pick'], name)
        # not in our guides and from the golden keys or gathering: not listed at all
        for name in ('Mulan', 'Julius Caesar', 'Cleopatra VII'):
            self.assertNotIn(name, items)
        # every commander of our guides is listed (Gonzalo de Cordoba is missing on rokstats)
        self.assertLessEqual({c['name'] for c in commander_index.commander_index()}, set(items))
        self.assertTrue(items['Gonzalo de Cordoba']['pick'])

    def test_a_hidden_or_hand_edited_siege_guide_keeps_its_commanders_pickable(self):
        for change in ({'is_published': False}, {'is_published': True, 'auto_update': False}):
            Guide.objects.filter(slug='siege-pairs').update(**change)
            picked = {item['name'] for item in roster.march_commanders() if item['pick']}
            self.assertLessEqual({'Gonzalo de Cordoba', 'Gajah Mada'}, picked)

    def test_api_gives_the_troop_and_the_meta_rank_of_every_commander(self):
        items = {item['name']: item for item in self.client.get('/api/commanders/marches/').json()}
        # a commander added by the monthly meta update needs his troop type in roster.TROOPS
        self.assertEqual([name for name, item in items.items() if not item['troop']], [])
        self.assertEqual(items['Hector']['troop'], 'leadership')
        self.assertEqual(items['Gonzalo de Cordoba']['troop'], 'engineering')
        # the rank in the pair guide of the type: the first pair first, primary before secondary
        order = roster.meta_order()
        self.assertEqual(order['cavalry'][:2], ['Ivan IV', 'Achilles'])
        self.assertEqual(order['infantry'][0], 'Sun Tzu Prime')
        self.assertEqual(order['archer'][0], 'Qin Shi Huang')
        self.assertEqual(order['engineering'][:2], ['Gonzalo de Cordoba', 'Gajah Mada'])
        self.assertEqual(items['Ivan IV']['meta'], {'cavalry': 0})
        self.assertEqual(items['Qin Shi Huang']['meta']['archer'], 0)
        self.assertEqual(items['Minamoto']['meta'], {})
        self.assertLessEqual({name for names in order.values() for name in names}, set(items))
        self.assertEqual(set(roster.TROOPS) - set(items), set())

    def test_march_portraits_do_not_change_the_guides(self):
        # a new portrait in the folder would put an icon into every guide cell naming that commander
        roster_only = {roster.portrait_name(name) for name, _ in roster.ROSTER} - {
            Path(c['icon']).stem for c in commander_index.build_index()
        }
        before = list(rendered_guides())
        with mock.patch.dict(
            render_module.ICONS, {'commanders': [i for i in render_module.ICONS['commanders'] if i not in roster_only]}
        ):
            self.assertEqual(list(rendered_guides()), before)


class GuideApiTests(TestCase):
    def setUp(self):
        Guide.objects.all().delete()  # drop the seeded guides
        self.guide = Guide.objects.create(
            category='vybava', title_sk='Najlepšia výbava', slug='najlepsia-vybava', html_sk='<p>Text&nbsp;SK</p><script>x</script>'
        )
        Guide.objects.create(category='vybava', title_sk='Skrytý', slug='skryty', html_sk='<p>x</p>', is_published=False)

    def test_a_table_of_contents_keeps_its_links(self):
        html = clean_html('<a href="#boje">Boje</a><h2 id="boje">Boje</h2>')
        self.assertIn('href="#g-boje"', html)
        self.assertIn('<h2 id="g-boje">', html)
        self.assertEqual(clean_html(html), html)  # saved again: no second prefix

    def test_html_is_sanitized_on_save(self):
        self.guide.refresh_from_db()
        self.assertEqual(self.guide.html_sk, '<p>Text&nbsp;SK</p>')

    def test_pictures_only_from_this_site(self):
        from .sanitize import clean_html

        self.assertEqual(clean_html('<img src="/uploads/a.webp" alt="a">'), '<img src="/uploads/a.webp" alt="a">')
        for outside in ('https://evil.example/p.gif', '//evil.example/p.gif', 'data:image/png;base64,AA', '/&#9;/evil.example/p.gif', '/&#10;/evil.example/p.gif'):
            self.assertEqual(clean_html(f'<img src="{outside}" alt="a">'), '<img alt="a">', outside)
        self.assertEqual(clean_html('<img srcset="/static/a.webp 1x, /static/b.webp 2x">'), '<img srcset="/static/a.webp 1x, /static/b.webp 2x">')
        self.assertEqual(clean_html('<img srcset="/static/a.webp 1x, https://evil.example/b 2x">'), '<img>')
        self.assertNotIn('evil', clean_html('<picture><source srcset="https://evil.example/a.png"><img src="/static/a.webp"></picture>'))
        self.assertEqual(clean_html('<p style="background: URL( https://evil.example/p.gif )">x</p>'), '<p>x</p>')
        self.assertEqual(clean_html('<p style="color: red">x</p>'), '<p style="color: red">x</p>')
        for hidden in ('background-image: image-set("https://evil.example/a.png" 1x)', 'background: u' + '\\' + 'rl(x)'):
            self.assertEqual(clean_html(f"<p style='{hidden}'>x</p>"), '<p>x</p>', hidden)

    def test_list_hides_unpublished_and_has_no_html(self):
        response = self.client.get('/api/guides/')
        self.assertEqual(response.headers['X-Robots-Tag'], 'noindex')  # Google may read it, not list it
        data = response.json()
        self.assertEqual([g['slug'] for g in data], ['najlepsia-vybava'])
        self.assertNotIn('html_sk', data[0])
        self.assertEqual((data[0]['specialty'], data[0]['specialty_icon']), ('', None))
        self.assertEqual(data[0]['excerpt_sk'], 'Text SK')

    def test_list_has_the_icon_of_the_specialty(self):
        Guide.objects.filter(pk=self.guide.pk).update(specialty='garrison')
        data = self.client.get('/api/guides/').json()
        self.assertEqual(
            (data[0]['specialty'], data[0]['specialty_icon']), ('garrison', '/static/guides/specialties/garrison.webp')
        )
        self.assertEqual(data[0]['excerpt_cs'], 'Text SK')  # falls back to Slovak

    def test_detail(self):
        data = self.client.get('/api/guides/najlepsia-vybava/').json()
        self.assertEqual(data['html_sk'], '<p>Text&nbsp;SK</p>')
        self.assertEqual(self.client.get('/api/guides/skryty/').status_code, 404)

    def test_excerpt_prefers_first_paragraph(self):
        g = Guide(html_sk='<h2>Predmety</h2><p></p><p>Prvý <b>odsek</b>.</p><ul><li>bod</li></ul>')
        self.assertEqual(g.excerpt(), 'Prvý odsek.')
        self.assertEqual(Guide(html_sk='<h2>Nadpis</h2><ul><li>A</li><li>B</li></ul>').excerpt(), 'Nadpis A B')

    def test_uploaded_image_file_is_removed_with_the_guide(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        png = (
            b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89'
            b'\x00\x00\x00\rIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfe\xa7\x9a\xa0\xa0\x00\x00\x00\x00IEND\xaeB`\x82'
        )
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            image = self.guide.images.create(image=SimpleUploadedFile('set.png', png, content_type='image/png'))
            path = Path(image.image.path)
            self.assertTrue(path.exists())
            self.assertTrue(image.image.url.startswith('/uploads/guides/'))
            # only once the delete is saved: one taken back would leave the guide with a broken picture
            with self.captureOnCommitCallbacks() as callbacks:
                self.guide.delete()
            self.assertTrue(path.exists())
            for callback in callbacks:
                callback()
            self.assertFalse(path.exists())

    @override_settings(SITE_URL='https://kd1035.test')
    def test_sitemap_lists_guides_in_both_languages(self):
        xml = self.client.get('/sitemap.xml').content.decode()
        self.assertIn('<loc>https://kd1035.test/</loc>', xml)
        self.assertIn('<loc>https://kd1035.test/cz/guides/equipment/najlepsia-vybava</loc>', xml)
        self.assertIn('hreflang="cs" href="https://kd1035.test/cz/about"', xml)
        self.assertIn('<loc>https://kd1035.test/cz/terms</loc>', xml)
        self.assertIn('<loc>https://kd1035.test/privacy</loc>', xml)
        self.assertIn('<loc>https://kd1035.test/cz/privacy</loc>', xml)
        # the guides hub
        self.assertIn('<loc>https://kd1035.test/guides</loc>', xml)
        self.assertIn('<loc>https://kd1035.test/cz/guides</loc>', xml)
        self.assertIn('hreflang="cs" href="https://kd1035.test/cz/guides"', xml)
        self.assertNotIn('skryty', xml)




class GuideEventsTests(TestCase):
    """The detail of a guide lists the next dates of the events linked to it ("V kalendári" on the guide page)."""

    NOW = datetime(2026, 10, 30, 12, tzinfo=UTC)

    def setUp(self):
        Guide.objects.all().delete()
        self.guide = Guide.objects.create(category='eventy', title_sk='MGE', slug='mge', html_sk='<p>x</p>')

    def event(self, name, starts_at, **kwargs):
        return KingdomEvent.objects.create(
            name_sk=name, starts_at=starts_at, guide=self.guide, **{'duration_minutes': 0, **kwargs}
        )

    def get(self, slug='mge'):
        with mock.patch('django.utils.timezone.now', return_value=self.NOW):
            return self.client.get(f'/api/guides/{slug}/')

    def test_lists_running_and_next_runs_of_visible_events_only(self):
        # MGE every 56 days, 6 days long: the run from 26 October is still on
        mge = self.event('MGE', datetime(2026, 8, 31, tzinfo=UTC), repeat_days=56, duration_minutes=6 * 24 * 60)
        ark = self.event('Ark of Osiris', datetime(2026, 11, 7, 12, tzinfo=UTC), repeat_days=14)
        self.event('Vypnutý', datetime(2026, 11, 1, tzinfo=UTC), is_active=False)
        self.event('Skrytý', datetime(2026, 11, 1, tzinfo=UTC), show_on_web=False)
        self.event('Skončený', datetime(2026, 10, 1, tzinfo=UTC))  # one-off, over
        KingdomEvent.objects.create(name_sk='Iný návod', starts_at=datetime(2026, 11, 1, tzinfo=UTC))

        data = self.get().json()['events']
        self.assertEqual([e['id'] for e in data], [mge.pk, ark.pk])
        self.assertEqual(
            data[0],
            {
                'id': mge.pk,
                'name_sk': 'MGE',
                'name_cs': '',
                'name_en': '',
                'icon': '/static/kingdom/events/mge.webp',  # guessed from the name
                'start': '2026-10-26T00:00:00Z',
                'end': '2026-11-01T00:00:00Z',
                'irregular': False,
                'repeat_days': 56,
            },
        )
        self.assertEqual((data[1]['start'], data[1]['end']), ('2026-11-07T12:00:00Z', None))

    def test_irregular_event_without_a_date_comes_last_with_no_start(self):
        waiting = self.event('Silk Road', datetime(2026, 10, 1, 18, tzinfo=UTC), irregular=True, duration_minutes=60)
        dated = self.event('Shadow Legion', datetime(2026, 11, 5, 19, tzinfo=UTC), irregular=True, duration_minutes=60)
        data = self.get().json()['events']
        self.assertEqual([(e['id'], e['start'], e['end']) for e in data], [
            (dated.pk, '2026-11-05T19:00:00Z', '2026-11-05T20:00:00Z'),
            (waiting.pk, None, None),
        ])  # fmt: skip
        self.assertTrue(data[1]['irregular'])

    def test_at_most_four_events(self):
        for day in range(1, 7):
            self.event(f'Event {day}', datetime(2026, 11, day, tzinfo=UTC))
        names = [e['name_sk'] for e in self.get().json()['events']]
        self.assertEqual(names, ['Event 1', 'Event 2', 'Event 3', 'Event 4'])

    def test_unpublished_guide_is_404_without_looking_for_events(self):
        self.event('MGE', datetime(2026, 11, 1, tzinfo=UTC))
        Guide.objects.filter(pk=self.guide.pk).update(is_published=False)
        with mock.patch.object(GuideDetailSerializer, 'get_events') as get_events:
            self.assertEqual(self.get().status_code, 404)
        get_events.assert_not_called()

    def test_list_payload_is_unchanged(self):
        self.event('MGE', datetime(2026, 11, 1, tzinfo=UTC))
        data = self.client.get('/api/guides/').json()
        self.assertEqual(
            set(data[0]),
            {
                'slug', 'category', 'specialty', 'specialty_icon', 'title_sk', 'title_cs', 'title_en', 'excerpt_sk',
                'excerpt_cs', 'excerpt_en', 'updated_at',
            },
        )  # fmt: skip

class LinkPreviewTests(TestCase):
    """Guide pages for link-preview bots (nginx rewrites /[cz/]guides/<category>/<slug> to /api/link-preview/…)."""

    def setUp(self):
        Guide.objects.all().delete()  # drop the seeded guides
        self.guide = Guide.objects.create(
            category='commanderi',
            title_sk='Páry pre jazdu',
            title_cs='Páry pro jízdu',
            slug='cavalry-pairs',
            html_sk='<h2>Úvod</h2><p>Najlepšie páry <b>pre jazdu</b>.</p>',
            html_cs='<p>Nejlepší páry pro jízdu.</p>',
        )

    def preview(self, path):
        response = self.client.get(f'/api/link-preview/{path}')
        return response, response.content.decode()

    def test_slovak_guide(self):
        response, html = self.preview('guides/commanders/cavalry-pairs')
        self.assertEqual(response.status_code, 200)
        self.assertIn('<html lang="sk">', html)
        self.assertIn('<title>Páry pre jazdu | KD 1035</title>', html)
        self.assertIn('<meta property="og:title" content="Páry pre jazdu">', html)
        self.assertIn('<meta property="og:description" content="Najlepšie páry pre jazdu.">', html)
        self.assertIn('<meta name="description" content="Najlepšie páry pre jazdu.">', html)
        self.assertIn('<meta property="og:url" content="http://testserver/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<meta property="og:image" content="http://testserver/og-image.jpg">', html)
        self.assertIn('<meta property="og:type" content="article">', html)
        self.assertIn('<meta property="og:locale" content="sk_SK">', html)
        self.assertIn('<meta name="theme-color" content="#f5c451">', html)
        self.assertIn('<meta property="article:modified_time" content="', html)
        self.assertEqual(response['Cache-Control'], 'public, max-age=300')
        self.assertEqual(response['X-Robots-Tag'], 'noindex')
        self.assertIn('User-Agent', response['Vary'])

    def test_czech_guide(self):
        response, html = self.preview('cz/guides/commanders/cavalry-pairs/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('<html lang="cs">', html)
        self.assertIn('<meta property="og:title" content="Páry pro jízdu">', html)
        self.assertIn('<meta property="og:description" content="Nejlepší páry pro jízdu.">', html)
        self.assertIn('<meta property="og:locale" content="cs_CZ">', html)
        self.assertIn('<link rel="canonical" href="http://testserver/cz/guides/commanders/cavalry-pairs">', html)

    def test_czech_falls_back_to_slovak_title_and_excerpt(self):
        Guide.objects.filter(pk=self.guide.pk).update(title_cs='', html_cs='')
        response, html = self.preview('cz/guides/commanders/cavalry-pairs')
        self.assertEqual(response.status_code, 200)
        self.assertIn('<meta property="og:title" content="Páry pre jazdu">', html)
        self.assertIn('<meta property="og:description" content="Najlepšie páry pre jazdu.">', html)
        self.assertIn('<meta property="og:locale" content="cs_CZ">', html)

    def test_moved_guide_points_to_its_current_category(self):
        _, html = self.preview('guides/equipment/cavalry-pairs')
        self.assertIn('<link rel="canonical" href="http://testserver/guides/commanders/cavalry-pairs">', html)

    def test_title_and_excerpt_are_escaped(self):
        Guide.objects.filter(pk=self.guide.pk).update(
            title_sk='<script>alert(1)</script> "páry"', html_sk='<p>A &lt;b&gt; &amp; "B"</p>'
        )
        _, html = self.preview('guides/commanders/cavalry-pairs')
        self.assertNotIn('<script>', html)
        self.assertNotIn('<b>', html)
        self.assertIn('content="&lt;script&gt;alert(1)&lt;/script&gt; &quot;páry&quot;"', html)
        self.assertIn('<h1>&lt;script&gt;alert(1)&lt;/script&gt; &quot;páry&quot;</h1>', html)
        self.assertIn('<meta property="og:description" content="A &lt;b&gt; &amp; &quot;B&quot;">', html)

    def test_unpublished_or_unknown_guide_is_a_generic_404(self):
        Guide.objects.filter(pk=self.guide.pk).update(is_published=False)
        for path in ('guides/commanders/cavalry-pairs', 'guides/commanders/neexistuje'):
            with self.subTest(path):
                response, html = self.preview(path)
                self.assertEqual(response.status_code, 404)
                self.assertIn('<title>KD 1035 · Slovenské a české kráľovstvo v Rise of Kingdoms</title>', html)
                self.assertIn('<meta property="og:type" content="website">', html)
                self.assertIn('<meta property="og:url" content="http://testserver/">', html)
                self.assertEqual(response['X-Robots-Tag'], 'noindex')
                # nothing about the hidden guide leaks out
                for leak in ('Páry', 'jazdu', 'canonical', 'modified_time'):
                    self.assertNotIn(leak, html)

    def test_unparsable_path_is_a_generic_404_in_the_language_of_the_prefix(self):
        response, html = self.preview('cz/guides/commanders')
        self.assertEqual(response.status_code, 404)
        self.assertIn('<html lang="cs">', html)
        self.assertIn('<title>KD 1035 · České a slovenské království v Rise of Kingdoms</title>', html)
        self.assertIn('<meta property="og:url" content="http://testserver/cz">', html)
        self.assertIn('<meta property="og:locale" content="cs_CZ">', html)

        response, html = self.preview('about')
        self.assertEqual(response.status_code, 404)
        self.assertIn('<html lang="sk">', html)
        self.assertIn('<title>KD 1035 · Slovenské a české kráľovstvo v Rise of Kingdoms</title>', html)

    @override_settings(SITE_URL='https://kd1035.test')
    def test_urls_use_site_url(self):
        _, html = self.preview('cz/guides/commanders/cavalry-pairs')
        self.assertIn('<link rel="canonical" href="https://kd1035.test/cz/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<meta property="og:url" content="https://kd1035.test/cz/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<meta property="og:image" content="https://kd1035.test/og-image.jpg">', html)


class GuidePageTests(TestCase):
    """The first HTML of a guide page (nginx proxies /[cz/]guides/<category>/<slug> to /api/guide-page/… with SSI)."""

    def setUp(self):
        Guide.objects.all().delete()  # drop the seeded guides
        self.guide = Guide.objects.create(
            category='commanderi',
            title_sk='Páry pre jazdu',
            title_cs='Páry pro jízdu',
            slug='cavalry-pairs',
            html_sk='<h2>Úvod</h2><p>Najlepšie páry <b>pre jazdu</b>.</p>',
            html_cs='<p>Nejlepší páry pro jízdu.</p>',
        )

    def page(self, path):
        response = self.client.get(f'/api/guide-page/{path}')
        return response, response.content.decode()

    def json_ld(self, html):
        return json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html)[1])

    def test_slovak_guide(self):
        response, html = self.page('guides/commanders/cavalry-pairs')
        self.assertEqual(response.status_code, 200)
        # the deployed shell around the guide's tags, in the language of the address
        self.assertTrue(html.startswith('<!--# include virtual="/guide-shell/sk.head.html" -->'))
        self.assertIn('<!--# include virtual="/guide-shell/sk.tail.html" -->', html)
        self.assertIn('<title>Páry pre jazdu | KD 1035</title>', html)
        self.assertIn('<meta name="description" content="Najlepšie páry pre jazdu.">', html)
        self.assertIn('<meta property="og:title" content="Páry pre jazdu | KD 1035">', html)
        self.assertIn('<meta property="og:description" content="Najlepšie páry pre jazdu.">', html)
        self.assertIn('<meta property="og:url" content="http://testserver/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<meta property="og:image" content="http://testserver/og-image.jpg">', html)
        self.assertIn('<meta property="og:locale" content="sk_SK">', html)
        self.assertIn('<link rel="canonical" href="http://testserver/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<link rel="alternate" hreflang="sk" href="http://testserver/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<link rel="alternate" hreflang="cs" href="http://testserver/cz/guides/commanders/cavalry-pairs">', html)
        self.assertIn(
            '<link rel="alternate" hreflang="x-default" href="http://testserver/guides/commanders/cavalry-pairs">', html
        )
        self.assertNotIn('robots', html)
        crumbs = next(n for n in self.json_ld(html)['@graph'] if n['@type'] == 'BreadcrumbList')['itemListElement']
        self.assertEqual(
            [(c['name'], c['item']) for c in crumbs],
            [
                ('Domov', 'http://testserver/'),
                ('Návody', 'http://testserver/guides'),
                ('Commanderi', 'http://testserver/guides/commanders'),
                ('Páry pre jazdu', 'http://testserver/guides/commanders/cavalry-pairs'),
            ],
        )
        self.assertEqual(response['Cache-Control'], 'no-cache')
        self.assertIn('User-Agent', response['Vary'])
        self.assertFalse(response.has_header('X-Frame-Options'))  # nginx sends the site's own
        self.assertFalse(response.has_header('X-Robots-Tag'))

    def test_czech_guide(self):
        response, html = self.page('cz/guides/commanders/cavalry-pairs/')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(html.startswith('<!--# include virtual="/guide-shell/cs.head.html" -->'))
        self.assertIn('<!--# include virtual="/guide-shell/cs.tail.html" -->', html)
        self.assertIn('<title>Páry pro jízdu | KD 1035</title>', html)
        self.assertIn('<meta name="description" content="Nejlepší páry pro jízdu.">', html)
        self.assertIn('<meta property="og:locale" content="cs_CZ">', html)
        self.assertIn('<meta property="og:locale:alternate" content="sk_SK">', html)
        self.assertIn('<link rel="canonical" href="http://testserver/cz/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<link rel="alternate" hreflang="sk" href="http://testserver/guides/commanders/cavalry-pairs">', html)
        crumbs = next(n for n in self.json_ld(html)['@graph'] if n['@type'] == 'BreadcrumbList')['itemListElement']
        self.assertEqual(
            [c['name'] for c in crumbs], ['Domů', 'Návody', 'Commandeři', 'Páry pro jízdu']
        )
        self.assertEqual(crumbs[0]['item'], 'http://testserver/cz')

    def test_czech_falls_back_to_slovak_title_and_excerpt(self):
        Guide.objects.filter(pk=self.guide.pk).update(title_cs='', html_cs='')
        _, html = self.page('cz/guides/commanders/cavalry-pairs')
        self.assertIn('<title>Páry pre jazdu | KD 1035</title>', html)
        self.assertIn('<meta name="description" content="Najlepšie páry pre jazdu.">', html)

    def test_moved_guide_redirects_to_its_current_category(self):
        response = self.client.get('/api/guide-page/cz/guides/equipment/cavalry-pairs')
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response['Location'], '/cz/guides/commanders/cavalry-pairs')
        self.assertEqual(response['Cache-Control'], 'no-cache')  # it may move back

    def test_the_old_slovak_address_redirects_to_the_english_one(self):
        for old, new in (
            ('cz/guides/commanders/pary-pre-jazdu', '/cz/guides/commanders/cavalry-pairs'),
            ('guides/tips/pary-pre-jazdu', '/guides/commanders/cavalry-pairs'),
        ):
            response = self.client.get(f'/api/guide-page/{old}')
            self.assertEqual((response.status_code, response['Location']), (301, new))
        # the app gets the guide with its new address, a preview bot its meta with the new canonical
        self.assertEqual(self.client.get('/api/guides/pary-pre-jazdu/').json()['slug'], 'cavalry-pairs')
        html = self.client.get('/api/link-preview/guides/commanders/pary-pre-jazdu').content.decode()
        self.assertIn('<link rel="canonical" href="http://testserver/guides/commanders/cavalry-pairs">', html)
        Guide.objects.filter(pk=self.guide.pk).update(is_published=False)
        self.assertEqual(self.page('guides/commanders/pary-pre-jazdu')[0].status_code, 404)
        self.assertEqual(self.client.get('/api/guides/pary-pre-jazdu/').status_code, 404)

    def test_unpublished_or_unknown_guide_is_a_404_with_noindex(self):
        Guide.objects.filter(pk=self.guide.pk).update(is_published=False)
        for path, lang, title in (
            ('guides/commanders/cavalry-pairs', 'sk', 'Táto stránka neexistuje | KD 1035'),
            ('guides/commanders/neexistuje', 'sk', 'Táto stránka neexistuje | KD 1035'),
            ('cz/guides/tips/neexistuje', 'cs', 'Tato stránka neexistuje | KD 1035'),
            ('cz/guides/commanders', 'cs', 'Tato stránka neexistuje | KD 1035'),
        ):
            with self.subTest(path):
                response, html = self.page(path)
                self.assertEqual(response.status_code, 404)
                # the app still starts and shows its 404 page with the links home and to the guides
                self.assertTrue(html.startswith(f'<!--# include virtual="/guide-shell/{lang}.head.html" -->'))
                self.assertIn(f'<title>{title}</title>', html)
                self.assertIn('<meta name="robots" content="noindex">', html)
                self.assertIn(f'<meta property="og:url" content="http://testserver/{path}">', html)
                # nothing about the hidden guide leaks out (its address is in og:url, as in the browser)
                for leak in ('Páry', 'Najlepšie', 'canonical', 'hreflang', 'BreadcrumbList'):
                    self.assertNotIn(leak, html)

    def test_title_and_excerpt_are_escaped(self):
        Guide.objects.filter(pk=self.guide.pk).update(
            title_sk='</script><!--# include virtual="/x" --> "páry"', html_sk='<p>A &lt;b&gt; &amp; "B"</p>'
        )
        _, html = self.page('guides/commanders/cavalry-pairs')
        # only the two includes of the template reach nginx's SSI, and nothing closes the JSON-LD script early
        self.assertEqual(html.count('<!--#'), 2)
        self.assertEqual(html.count('</script>'), 1)
        self.assertIn('<title>&lt;/script&gt;&lt;!--# include virtual=&quot;/x&quot; --&gt; &quot;páry&quot; | KD 1035</title>', html)
        self.assertIn('<meta name="description" content="A &lt;b&gt; &amp; &quot;B&quot;">', html)
        crumbs = next(n for n in self.json_ld(html)['@graph'] if n['@type'] == 'BreadcrumbList')['itemListElement']
        self.assertEqual(crumbs[-1]['name'], '</script><!--# include virtual="/x" --> "páry"')

    @override_settings(SITE_URL='https://kd1035.test')
    def test_urls_use_site_url(self):
        _, html = self.page('cz/guides/commanders/cavalry-pairs')
        self.assertIn('<link rel="canonical" href="https://kd1035.test/cz/guides/commanders/cavalry-pairs">', html)
        self.assertIn('<meta property="og:image" content="https://kd1035.test/og-image.jpg">', html)
        self.assertEqual(self.json_ld(html)['@graph'][0]['url'], 'https://kd1035.test/')


class ArmoryTests(TestCase):
    """guides/armory.py: every item and inscription a march may name (Gether 12. 10. 2026)."""

    def test_every_item_has_an_icon_a_slot_and_its_set(self):
        from . import armory

        data = armory.armory()
        self.assertGreaterEqual(len(data['items']), 140)
        for item in data['items']:
            self.assertIn(item['slot'], armory.SLOTS, item['name'])
            self.assertTrue((GEAR_DIR / f'{item["id"]}.webp').exists(), item['name'])
            # a crit raises the stats, never drops one
            self.assertLessEqual(set(item['stats']), set(item['crit']), item['name'])
            # every legendary item has iconic levels, accessories too (Gether 12. 10. 2026)
            if item['rarity'] == 'legendary':
                self.assertTrue(item.get('iconic'), item['name'])
        ids = armory.items()
        for item_set in data['sets']:
            self.assertTrue(item_set['pieces'])
            self.assertTrue(all(ids[piece].get('set') == item_set['id'] for piece in item_set['pieces']))

    def test_formations_and_inscriptions(self):
        from . import armory

        data = armory.armory()
        names = {f['name'] for f in data['formations']}
        # only formations with an icon (Gether 12. 10. 2026)
        for formation in data['formations']:
            self.assertTrue((armory.FORMATION_DIR / f'{formation["id"]}.webp').exists(), formation['name'])
        self.assertNotIn('Testudo', names)
        self.assertLessEqual({'Arch', 'Delta', 'Hollow Square', 'Pincer', 'Wedge', 'V'}, names)
        everything = [i['id'] for f in data['formations'] for i in f['inscriptions']] + [i['id'] for i in data['common']]
        self.assertEqual(len(everything), len(set(everything)))
        for formation in data['formations']:
            # a special and a rare inscription on each of the four armaments
            pieces = {(i['piece'], i['rarity']) for i in formation['inscriptions']}
            self.assertEqual(len(pieces), 8, formation['name'])
        self.assertTrue(all(i['rarity'] == 'common' for i in data['common']))

    def test_api(self):
        response = self.client.get('/api/armory/')
        self.assertEqual(response['Cache-Control'], 'public, max-age=3600')
        item = next(i for i in response.json()['items'] if i['id'] == 'sacred-dominion')
        self.assertEqual((item['slot'], item['icon']), ('weapon', '/static/guides/gear/sacred-dominion.webp'))


class NewInfantryCommandersTests(TestCase):
    """Selim I and Yi To (Gether 17. 11. 2026): pickable as infantry, their portraits, their pairs and formations in the
    KvK evaluation"""

    def test_in_the_roster_as_infantry_with_portraits(self):
        for name in ('Selim I', 'Yi To'):
            self.assertIn(name, dict(roster.ROSTER))
            self.assertEqual(roster.TROOPS[name], 'infantry')
        self.assertNotIn('Selim I', roster.missing_portraits())
        self.assertNotIn('Yi To', roster.missing_portraits())
        listed = {item['name']: item for item in roster.march_commanders()}
        # Yi To leads the infantry guide's picker, right after Sun Tzu Prime
        self.assertEqual(listed['Yi To']['meta']['infantry'], 1)
        self.assertTrue(listed['Selim I']['pick'])

    def test_evaluation_pairs_and_formations_once(self):
        from .models import CommanderFormation, CommanderPair

        add = importlib.import_module('guides.migrations.0018_yi_to_selim').add
        CommanderPair.objects.filter(primary__in=['Sun Tzu Prime', 'Yi To', 'Bai Qi'], secondary='Yi To').delete()
        CommanderPair.objects.filter(primary='Yi To').delete()
        CommanderFormation.objects.filter(commander__in=['Yi To', 'Selim I']).delete()
        # a row the superadmin already set stays
        CommanderPair.objects.create(primary='Bai Qi', secondary='Yi To', points=90)
        add(django_apps, None)
        add(django_apps, None)
        rows = dict(
            ((p.primary, p.secondary), p.points)
            for p in CommanderPair.objects.filter(primary__in=['Sun Tzu Prime', 'Yi To', 'Bai Qi'])
            if 'Yi To' in (p.primary, p.secondary)
        )
        self.assertEqual(rows, {('Sun Tzu Prime', 'Yi To'): 116, ('Yi To', 'Liu Che'): 110, ('Bai Qi', 'Yi To'): 90})
        self.assertEqual(CommanderFormation.objects.get(commander='Yi To').formations, ['pincer', 'arch'])
        self.assertEqual(CommanderFormation.objects.get(commander='Selim I').formations, ['pincer'])


class GuideDateTests(SimpleTestCase):
    def test_a_guide_checked_later_than_its_module_says_so(self):
        """Gether 17. 11. 2026: the infantry guide had the November pairs under "Stav k októbru 2026" """
        html = {g['slug']: g['html_sk'] for g in rendered_guides([commanders])}
        self.assertIn('Stav k decembru 2026', html['infantry-pairs'])
        self.assertIn('Stav k novembru 2026', html['garrison-pairs'])
        self.assertIn('Stav k októbru 2026', html['siege-pairs'])


class CaesarCleopatraPrimeTests(TestCase):
    """Julius Caesar Prime and Cleopatra Prime (Gether 19. 12. 2026): pickable with their troop type and portraits, in
    the pair guides, their pairs and formations in the KvK evaluation"""

    def test_in_the_roster_with_portraits_and_in_the_guides(self):
        self.assertEqual(roster.TROOPS['Julius Caesar Prime'], 'leadership')
        self.assertEqual(roster.TROOPS['Cleopatra Prime'], 'archer')
        for name in ('Julius Caesar Prime', 'Cleopatra Prime'):
            self.assertIn(name, dict(roster.ROSTER))
            self.assertNotIn(name, roster.missing_portraits())
        listed = {item['name']: item for item in roster.march_commanders()}
        self.assertTrue(listed['Julius Caesar Prime']['pick'])
        # Qin Shi Huang + Cleopatra Prime leads the archer guide
        self.assertEqual(listed['Cleopatra Prime']['meta']['archer'], 1)
        self.assertIn('cavalry', listed['Julius Caesar Prime']['meta'])
        self.assertIn('infantry', listed['Julius Caesar Prime']['meta'])
        # the old gathering Cleopatra VII and the golden-key Julius Caesar stay out
        self.assertNotIn('Cleopatra VII', listed)
        self.assertNotIn('Julius Caesar', listed)

    def test_evaluation_pairs_and_formations_once(self):
        from .models import CommanderFormation, CommanderPair

        add = importlib.import_module('guides.migrations.0020_caesar_cleopatra_prime').add
        new = ['Julius Caesar Prime', 'Cleopatra Prime']
        CommanderPair.objects.filter(primary__in=new).delete()
        CommanderPair.objects.filter(secondary__in=new).delete()
        CommanderFormation.objects.filter(commander__in=new).delete()
        # a row the superadmin already set stays
        CommanderPair.objects.create(primary='Achilles', secondary='Julius Caesar Prime', points=95)
        add(django_apps, None)
        add(django_apps, None)
        rows = {
            (p.primary, p.secondary): p.points
            for p in CommanderPair.objects.all()
            if {p.primary, p.secondary} & set(new)
        }
        self.assertEqual(len(rows), 18)
        self.assertEqual(rows[('Qin Shi Huang', 'Cleopatra Prime')], 122)
        self.assertEqual(rows[('Sun Tzu Prime', 'Julius Caesar Prime')], 115)
        self.assertEqual(rows[('Achilles', 'Julius Caesar Prime')], 95)
        self.assertEqual(CommanderFormation.objects.get(commander='Cleopatra Prime').formations, ['wedge'])
        self.assertEqual(CommanderFormation.objects.get(commander='Julius Caesar Prime').formations, ['pincer', 'delta'])
