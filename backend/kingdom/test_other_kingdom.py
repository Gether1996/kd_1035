"""What another, English-only kingdom's website sends to Discord and to calendars (Gether 22. 12. 2026)."""

import json
import re
from datetime import UTC, date, datetime, timedelta
from importlib import import_module
from types import SimpleNamespace
from unittest import mock

from django.apps import apps
from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from django.utils import timezone

from accounts.hall import forts_payload
from accounts.notices import over_cap_text

from . import discord, event_templates, events
from .channel_api import preview_message
from .models import Alliance, EventNotification, EventRun, EventVariant, KingdomEvent, Officer

ENGLISH = {
    'id': 'kd2492', 'kd': '2492', 'langs': ['en'], 'defaultLang': 'en', 'timeZone': 'Europe/Bratislava',
    'siteName': 'Kingdom 2492', 'shortName': 'KD 2492', 'seo': {'en': {}},
}  # fmt: skip
SLOVAK_OR_CZECH = re.compile(r'[áäčďéíĺľňóôŕřšťúůýž]|začína|1035', re.IGNORECASE)
START = datetime(2026, 12, 12, 19, tzinfo=UTC)


@override_settings(INSTANCE=ENGLISH, SITE_URL='https://kd2492.eu')
class EnglishKingdomTests(TestCase):
    def event(self, **fields) -> KingdomEvent:
        return KingdomEvent.objects.create(name_sk='Lov na draka', name_en='Dragon hunt', starts_at=START, **fields)

    def test_reasons_of_a_refused_event_are_english(self):
        self.client.force_login(User.objects.create_superuser('gether', password='x'))
        start = timezone.now() + timedelta(days=3)
        event = KingdomEvent.objects.create(name_sk='Ruins', starts_at=start, irregular=True)
        url = f'/api/events/manage/{event.pk}/'
        for values in (
            {'notify_discord': True, 'reminders': []},
            {'reminders': [-5]},
            {'player_reminders': [99999]},
            {'mention_role_id': 'abc'},
            {'until': '2020-01-01'},
            {'repeat_days': 7},
            {'duration_minutes': 2_000_000},
            {'duration_minutes': 0, 'message': 'Ends {end}'},
            {'duration_minutes': 'x'},
            {'message': 'x' * 3400},
            {'message': '{start}' * 400},
        ):
            with self.subTest(values=values):
                refused = self.client.patch(url, values, content_type='application/json')
                self.assertEqual(refused.status_code, 400)
                self.assertNotRegex(json.dumps(refused.json(), ensure_ascii=False), SLOVAK_OR_CZECH)
        twin = {'name_sk': 'Ruins', 'name_en': 'Ruins', 'starts_at': start.isoformat()}
        refused = self.client.post('/api/events/manage/', twin, content_type='application/json')
        self.assertIn('already exists', str(refused.json()))
        for value in ('2020-01-01T00:00:00Z', 'x'):
            refused = self.client.put(f'{url}date/', {'start': value}, content_type='application/json')
            # a list like every other reason: the calendar shows its first sentence
            self.assertRegex(refused.json()['start'][0], '^(The date|Enter)')

    def test_the_editor_offers_the_icons_in_english(self):
        self.client.force_login(User.objects.create_superuser('gether', password='x'))
        labels = [icon['label'] for icon in self.client.get('/api/events/manage/').json()['icons']]
        self.assertIn('20 GH (gold head)', labels)
        self.assertNotRegex(' '.join(labels), SLOVAK_OR_CZECH.pattern + r'|\(typ |vajce|kladivo')

    def test_the_standard_text_is_english_whatever_language_it_was_saved_in(self):
        before = START - timedelta(minutes=15)
        for stored in (event_templates.MESSAGE, '**{name}** začíná {start} ({relative}).'):
            self.assertEqual(
                events.render(KingdomEvent(name_sk='Lov na draka', name_en='Dragon hunt', message=stored), START, before),
                '**Dragon hunt** starts Saturday 12 December 2026 at 20:00 CET (in 15 min).',
            )

    def test_a_text_the_superadmin_wrote_stays(self):
        event = KingdomEvent(name_sk='Lov', message='Come at {start}!')
        self.assertEqual(events.render(event, START, START), 'Come at Saturday 12 December 2026 at 20:00 CET!')

    def test_a_message_without_a_text_and_a_typed_run(self):
        event = self.event(mention_everyone=True)
        variant = EventVariant.objects.create(
            event=event, name_sk='Tréning', name_en='Training Day', max_reward_sk='8 100 minút', max_reward_en='8,100 minutes'
        )
        EventRun.objects.create(event=event, start=START, variant=variant)
        row = EventNotification(event=event, title='Dragon hunt', event_start=START, occurrence_start=START)
        payload = discord.build_payload(row)
        self.assertEqual(payload['username'], 'Kingdom 2492')
        self.assertRegex(payload['content'], r'^@everyone \*\*Dragon hunt\*\* starts Saturday 12 December 2026 at 20:00 CET \(.+\)\.')
        self.assertIn('Training Day', payload['content'])
        self.assertIn('8,100 minutes', payload['content'])
        self.assertIsNone(SLOVAK_OR_CZECH.search(payload['content']))

    def test_an_event_without_a_text_is_planned_under_its_english_name(self):
        row = events.notification_for(self.event(message=''), START, 15)
        self.assertEqual(row.title, 'Dragon hunt')
        self.assertTrue(discord.channel_line(row).startswith('**Dragon hunt** starts Saturday 12 December 2026 at 20:00 CET'))

    @override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook')
    def test_a_new_english_name_plans_the_channel_messages_again(self):
        event = self.event(notify_discord=True, reminders=[60], message='{name}!')
        with mock.patch('django.utils.timezone.now', return_value=START - timedelta(hours=5)):
            events.replan(event)
            self.client.force_login(User.objects.create_superuser('gether', password='x'))
            response = self.client.patch(
                f'/api/events/manage/{event.pk}/', {'name_en': 'Lizard hunt'}, content_type='application/json'
            )
        self.assertEqual(response.status_code, 200, response.content)
        row = event.notifications.get()
        self.assertEqual((row.title, row.message), ('Lizard hunt', 'Lizard hunt!'))

    def test_the_preview_is_announced_in_english(self):
        self.assertTrue(preview_message(self.event(), START)['content'].startswith('Preview: '))

    def test_every_event_a_new_server_starts_with(self):
        KingdomEvent.objects.all().delete()
        event_templates.create_initial_events()
        self.assertGreater(KingdomEvent.objects.count(), 15)
        for event in KingdomEvent.objects.all():
            self.assertIsNone(SLOVAK_OR_CZECH.search(events.render(event, START, START)), event.name_sk)

    def test_the_weekly_fort_destroyers(self):
        week = SimpleNamespace(week_from=date(2026, 12, 14), week_to=date(2026, 12, 20))
        payload = forts_payload([], week)
        text = str(payload)
        self.assertIn('14 Dec – 20 Dec 2026', text)
        self.assertIn('Hall of Fame · KD 2492', text)
        self.assertIsNone(SLOVAK_OR_CZECH.search(text))

    def test_bonuses_over_the_cap(self):
        problem = {'stats': {'damage': 24.5}, 'stats_problem': ['damage']}
        self.assertRegex(over_cap_text(problem, 'en'), r'24\.5% \(max [\d.]+%\)$')
        self.assertRegex(over_cap_text(problem, 'sk'), r'24,5 % \(max [\d,]+ %\)$')


class LooneyTunesTests(TestCase):
    """kingdom/0034 and 0035 fill in the tag and leadership of the running KD 2492 – and touch nothing else."""

    def test_only_the_empty_tag_of_looney_tunes(self):
        home = list(Alliance.objects.values_list('tag', 'name'))
        empty = Alliance.objects.create(tag='', name='Looney Tunes')
        edited = Alliance.objects.create(tag='LTX', name='Looney Tunes')
        fill_tag = import_module('kingdom.migrations.0034_looney_tunes_tag').fill_tag
        fill_tag(apps, None)
        empty.refresh_from_db()
        edited.refresh_from_db()
        self.assertEqual((empty.tag, edited.tag), ('LT92', 'LTX'))
        self.assertEqual(list(Alliance.objects.exclude(name='Looney Tunes').values_list('tag', 'name')), home)

    def test_the_leadership_only_of_an_alliance_without_one(self):
        home = set(Officer.objects.values_list('name', flat=True))
        empty = Alliance.objects.create(tag='LT92', name='Looney Tunes')
        edited = Alliance.objects.create(tag='LTX', name='Looney Tunes')
        Officer.objects.create(alliance=edited, name='Somebody', title_sk='R4', title_cs='R4')
        migration = import_module('kingdom.migrations.0035_looney_tunes_leadership')
        migration.add_leadership(apps, None)
        migration.add_leadership(apps, None)
        self.assertEqual([(o.name, o.title_en, o.discord_id) for o in empty.officers.all()], [
            ('JusTKris', 'R5', '748932387118907473'), ('ᴸᵀStrinkaa', 'R5', '232155862746005504'),
        ])  # fmt: skip
        self.assertEqual([o.name for o in edited.officers.all()], ['Somebody'])
        self.assertEqual(set(Officer.objects.exclude(alliance__name='Looney Tunes').values_list('name', flat=True)), home)
