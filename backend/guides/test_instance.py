"""Another kingdom's website from the same code (docs/multi-kd-plan.md): the English-only pack of KD 2492.

The tests run as KD 1035 (KD_INSTANCE unset); these swap settings.INSTANCE for the kd2492 pack and check what the
server writes itself – sitemap, guide pages, link previews, the calendar feed, bot messages, the sign-in language.
"""

import os
from datetime import UTC, datetime
from pathlib import Path
from unittest import mock

from django.conf import settings
from django.test import TestCase, override_settings

from accounts import alarms, reminders
from accounts.views import account_page, lang_of
from config import site
from config.site import load_instance
from kingdom.discord_time import when
from kingdom.models import KingdomEvent

from .meta.render import t, text, verified_note
from .meta.sync import rendered_guides
from .models import Guide



def pack(name: str) -> dict:
    """instances/<name>/site.json, found the way the server finds its own"""
    with mock.patch.dict(os.environ, {'KD_INSTANCE': name}):
        return load_instance(Path(settings.BASE_DIR))


KD2492 = pack('kd2492')


def english():
    return override_settings(INSTANCE=KD2492)


class InstanceConfigTests(TestCase):
    def test_kd1035_is_the_default(self):
        self.assertEqual(site.langs(), ['sk', 'cs'])
        self.assertEqual(site.default_lang(), 'sk')
        self.assertEqual(site.prefix('cs'), '/cz')
        self.assertEqual(site.split_path('cz/guides/x'), ('cs', 'guides/x'))
        self.assertEqual(site.split_path('/guides/x'), ('sk', 'guides/x'))
        self.assertEqual(settings.TIME_ZONE, 'Europe/Bratislava')

    @english()
    def test_english_website_has_no_prefix(self):
        self.assertEqual(site.langs(), ['en'])
        self.assertEqual(site.prefix('en'), '')
        # /cz is no language there: an ordinary path of the default language
        self.assertEqual(site.split_path('cz/guides/x'), ('en', 'cz/guides/x'))
        self.assertEqual(site.lang_or_default('cs'), 'en')
        self.assertEqual(site.short_name(), 'KD 2492')

    def test_localized_falls_back(self):
        event = KingdomEvent(name_sk='Ark', name_cs='', name_en='')
        self.assertEqual(site.localized(event, 'name', 'cs'), 'Ark')
        with english():
            self.assertEqual(site.localized(event, 'name', 'en'), 'Ark')
            event.name_en = 'Ark of Osiris'
            self.assertEqual(site.localized(event, 'name', 'en'), 'Ark of Osiris')


@english()
class EnglishSeoTests(TestCase):
    def setUp(self):
        Guide.objects.all().delete()
        self.guide = Guide.objects.create(
            category='commanderi',
            slug='pary-pre-jazdu',
            title_sk='Páry pre jazdu',
            title_en='Cavalry pairs',
            html_sk='<p>Najlepšie páry.</p>',
            html_en='<p>The best pairs.</p>',
        )

    @override_settings(SITE_URL='https://kd2492.test')
    def test_sitemap_has_one_language_without_alternates(self):
        xml = self.client.get('/sitemap.xml').content.decode()
        self.assertIn('<loc>https://kd2492.test/guides/commanders/pary-pre-jazdu</loc>', xml)
        self.assertNotIn('/cz/', xml)
        self.assertNotIn('hreflang', xml)

    def test_guide_page_in_english(self):
        response = self.client.get('/api/guide-page/guides/commanders/pary-pre-jazdu')
        html = response.content.decode()
        self.assertEqual(response.status_code, 200)
        self.assertIn('<!--# include virtual="/guide-shell/en.head.html" -->', html)
        self.assertIn('<title>Cavalry pairs | KD 2492</title>', html)
        self.assertIn('<meta name="description" content="The best pairs.">', html)
        self.assertIn('<meta property="og:locale" content="en_GB">', html)
        self.assertNotIn('og:locale:alternate', html)
        self.assertNotIn('hreflang', html)
        self.assertIn('"name": "Kingdom 2492"', html)
        self.assertIn('"Guides"', html)
        self.assertNotIn('1035', html)

    def test_unknown_guide_is_an_english_404(self):
        response = self.client.get('/api/guide-page/guides/commanders/nic')
        self.assertEqual(response.status_code, 404)
        self.assertIn('This page does not exist | KD 2492', response.content.decode())

    def test_link_preview(self):
        html = self.client.get('/api/link-preview/guides/commanders/pary-pre-jazdu').content.decode()
        self.assertIn('<meta property="og:title" content="Cavalry pairs">', html)
        self.assertIn('<meta property="og:site_name" content="Kingdom 2492">', html)
        self.assertNotIn('1035', html)

    def test_calendar_preview_rejects_a_foreign_prefix(self):
        self.assertEqual(self.client.get('/api/link-preview/cz/calendar?event=1').status_code, 404)
        self.assertEqual(self.client.get('/api/link-preview/calendar?event=x').status_code, 404)

    def test_calendar_feed(self):
        body = self.client.get('/api/calendar.ics?lang=cs').content.decode()
        self.assertIn('PRODID:-//KD 2492//', body)
        self.assertIn('KD 2492 – events', body)


class EnglishMessagesTests(TestCase):
    def test_time_in_english(self):
        moment = datetime(2026, 11, 13, 19, tzinfo=UTC)
        self.assertEqual(when(moment, 'en'), 'Friday 13 November 2026 at 20:00 CET')
        self.assertEqual(when(moment, 'sk'), 'piatok 13. novembra 2026 o 20:00')

    @english()
    def test_bot_texts(self):
        self.assertEqual(reminders.texts('en')['manage'], 'Change reminders')
        self.assertEqual(site.pick(alarms.TEXTS, 'en')['title'], 'Alarm')
        # a language the website does not have: its default one
        self.assertEqual(reminders.texts('xx')['manage'], 'Change reminders')

    @english()
    def test_sign_in_language(self):
        self.assertEqual(lang_of('/calendar'), 'en')
        self.assertEqual(account_page('/calendar'), '/account')

    def test_sign_in_language_kd1035(self):
        self.assertEqual(lang_of('/cz/calendar'), 'cs')
        self.assertEqual(account_page('/cz/calendar'), '/cz/account')
        self.assertEqual(account_page('/calendar'), '/account')


class MetaGuidesEnglishTests(TestCase):
    def test_text_falls_back_to_slovak(self):
        self.assertEqual(text(t('a', 'b'), 'en'), 'a')
        self.assertEqual(text(t('a', 'b', 'c'), 'en'), 'c')
        self.assertEqual(verified_note('2026-07', t('A.', 'B.', 'C.'))['en'], 'As of July 2026. C.')

    def test_kd1035_stores_no_english(self):
        guide = next(rendered_guides())
        self.assertEqual((guide['title_en'], guide['html_en']), ('', ''))
        self.assertTrue(guide['html_cs'])

    @english()
    def test_english_website_stores_english(self):
        guide = next(rendered_guides())
        self.assertTrue(guide['title_en'])
        self.assertTrue(guide['html_en'])
        self.assertEqual(guide['html_cs'], '')
        self.assertNotEqual(guide['html_en'], guide['html_sk'])


@english()
class PlayerLanguageTests(TestCase):
    def test_new_player_gets_the_default_language(self):
        from accounts.models import Player

        self.assertEqual(Player._meta.get_field('lang').get_default(), 'en')

    def test_profile_refuses_a_language_of_another_kingdom(self):
        from accounts.serializers import only_site_lang
        from rest_framework.exceptions import ValidationError

        self.assertEqual(only_site_lang('en'), 'en')
        with self.assertRaises(ValidationError):
            only_site_lang('cs')



class InstanceSeedTests(TestCase):
    """init_instance on the first start of KD 2492: migration 0002 seeded KD 1035's alliance and links."""

    def test_kd1035_keeps_its_seed(self):
        from kingdom.instance_seed import apply_seed
        from kingdom.models import Alliance

        self.assertEqual(apply_seed(), [])
        self.assertTrue(Alliance.objects.filter(tag='CS35').exists())

    @english()
    def test_english_kingdom_gets_its_own(self):
        from kingdom.event_templates import MESSAGE
        from kingdom.instance_seed import apply_seed
        from kingdom.models import Alliance, Officer, SocialLink

        event = KingdomEvent.objects.create(name_sk='Ark of Osiris', message=MESSAGE, starts_at=datetime(2026, 11, 1, tzinfo=UTC))
        own = KingdomEvent.objects.create(name_sk='Own', message='Custom', starts_at=datetime(2026, 11, 1, tzinfo=UTC))
        apply_seed()
        self.assertEqual([str(a) for a in Alliance.objects.all()], ['[LT92] Looney Tunes'])
        self.assertEqual([(o.name, o.title_en) for o in Officer.objects.all()], [('JusTKris', 'R5'), ('ᴸᵀStrinkaa', 'R5')])
        self.assertFalse(SocialLink.objects.filter(url__contains='550189483954751').exists())
        event.refresh_from_db()
        own.refresh_from_db()
        self.assertEqual(event.message, '**{name}** starts {start} ({relative}).')
        self.assertEqual(own.message, 'Custom')
        # a second run changes nothing
        apply_seed()
        self.assertEqual(Alliance.objects.count(), 1)
