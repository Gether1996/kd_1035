import io
import json
import sqlite3
import tempfile
import urllib.error
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import Client, SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from guides.models import Guide
from kingdom import snapshot
from kingdom.models import EVENING_BEFORE, KingdomEvent

from . import discord_bot, reminders
from .models import TERMS_VERSION, Alarm, EventReminder, Player, SentReminder, validate_offsets
from .reminder_views import TestMessageThrottle, WriteThrottle, last_delivery

BOT = {'DISCORD_BOT_TOKEN': 'bot-secret-token'}
NO_BOT = {'DISCORD_BOT_TOKEN': ''}
PLAIN_STATIC = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}
Channel = SentReminder.Channel


def utc(*args):
    return datetime(*args, tzinfo=UTC)


def make_player(discord_id='80351110224678912', approved=True, terms=True, **kwargs):
    user = User.objects.create_user(f'discord_{discord_id}', **kwargs)
    return Player.objects.create(
        user=user,
        discord_id=discord_id,
        username='nelly',
        global_name='Nelly',
        approved=approved,
        announced=True,
        terms_version=TERMS_VERSION if terms else '',
    )


def make_event(**kwargs):
    defaults = {'name_sk': 'Ruiny', 'starts_at': utc(2026, 10, 10, 18), 'repeat_days': 7}
    return KingdomEvent.objects.create(**{**defaults, **kwargs})


class OffsetValidationTests(SimpleTestCase):
    def test_model_validators(self):
        for good in ([0], [10080], [60, 10], [1, 2, 3, 4, 5], [EVENING_BEFORE, 60]):
            validate_offsets(good)
        for bad in ([], [1, 2, 3, 4, 5, 6], [10, 10], [-1], [-1081], [EVENING_BEFORE, EVENING_BEFORE], [10081], ['10'], [10.0], [True], None, 10):
            with self.subTest(bad), self.assertRaises(ValidationError):
                validate_offsets(bad)

    def test_offered_times_allow_up_to_six_or_none(self):
        from kingdom.models import validate_player_reminders

        for good in ([], [10, 60], [0, 5, 10, 30, 60, 1440], [EVENING_BEFORE, 180]):
            validate_player_reminders(good)
        for bad in ([1, 2, 3, 4, 5, 6, 7], [60, 60], [10081], [True], 'x'):
            with self.subTest(bad), self.assertRaises(ValidationError):
                validate_player_reminders(bad)


class ApiTestCase(TestCase):
    def setUp(self):
        cache.clear()  # write throttle
        self.client = Client(enforce_csrf_checks=True)
        self.player = make_player()
        self.client.force_login(self.player.user)
        self.token = self.client.get('/api/auth/me/').cookies['csrftoken'].value

    def send(self, method, url, data=None, token=True):
        headers = {'HTTP_X_CSRFTOKEN': self.token} if token else {}
        body = json.dumps(data) if data is not None else ''
        return getattr(self.client, method)(url, body, content_type='application/json', **headers)


@mock.patch('django.utils.timezone.now', return_value=utc(2026, 10, 8, 12))
class RemindersApiTests(ApiTestCase):
    url = '/api/me/reminders/'

    @override_settings(**NO_BOT)
    def test_list_without_the_bot(self, _now):
        weekly = make_event(player_reminders=[10, 60])
        once = make_event(name_sk='KvK', name_cs='KvK CZ', starts_at=utc(2026, 10, 9, 19), repeat_days=0)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(
            response.json(),
            {
                'discord': True,
                'discord_available': False,
                'lang': 'sk',
                'events': [
                    {
                        'id': once.pk,
                        'name_sk': 'KvK',
                        'name_cs': 'KvK CZ',
                        'name_en': '',
                        'icon': None,
                        'next_start': '2026-10-09T19:00:00Z',
                        'running_until': None,
                        'repeat_days': 0,
                        'duration_minutes': 60,
                        'irregular': False,
                        'offered': [EVENING_BEFORE, 180],
                        'offsets': None,
                    },
                    {
                        'id': weekly.pk,
                        'name_sk': 'Ruiny',
                        'name_cs': '',
                        'name_en': '',
                        'icon': None,
                        'next_start': '2026-10-10T18:00:00Z',
                        'running_until': None,
                        'repeat_days': 7,
                        'duration_minutes': 60,
                        'irregular': False,
                        'offered': [10, 60],
                        'offsets': None,
                    },
                ],
                'last_delivery': None,
            },
        )

    @override_settings(**BOT)
    def test_channel_and_chosen_times(self, _now):
        event = make_event()
        EventReminder.objects.create(player=self.player, event=event, offsets=[60, 10])
        data = self.client.get(self.url).json()
        # Discord DM is the only channel – no web push fields
        self.assertEqual(set(data), {'discord', 'discord_available', 'lang', 'events', 'last_delivery'})
        self.assertTrue(data['discord_available'])
        self.assertEqual(data['events'][0]['offsets'], [60, 10])

    def test_web_push_endpoint_is_gone(self, _now):
        for method in ('post', 'delete'):
            with self.subTest(method):
                response = self.send(method, '/api/me/push/', {'endpoint': 'https://fcm.googleapis.com/x'})
                self.assertEqual(response.status_code, 404)

    def test_only_active_visible_and_upcoming_events(self, _now):
        visible = make_event()
        make_event(name_sk='Neaktívny', is_active=False)
        make_event(name_sk='Skrytý', show_on_web=False)
        make_event(name_sk='Prešiel', starts_at=utc(2026, 10, 1, 18), repeat_days=0)
        make_event(name_sk='Skončil', starts_at=utc(2026, 9, 1, 18), until=datetime(2026, 10, 1).date())
        self.assertEqual([e['id'] for e in self.client.get(self.url).json()['events']], [visible.pk])

    def test_irregular_events_are_listed_before_they_are_planned(self, _now):
        planned = make_event()
        waiting = make_event(name_sk='Silk Road', starts_at=utc(2026, 10, 1, 18), repeat_days=0, irregular=True)
        events = self.client.get(self.url).json()['events']
        self.assertEqual([e['id'] for e in events], [planned.pk, waiting.pk])  # planned first
        self.assertEqual((events[1]['next_start'], events[1]['irregular']), (None, True))
        self.assertIsNone(events[1]['running_until'])
        # Alliance Mobilization mid-week: no next date, but it runs now (5.–12. 10., now is 8. 10.)
        running = make_event(
            name_sk='Alliance Mobilization', starts_at=utc(2026, 10, 5), duration_minutes=7 * 24 * 60, repeat_days=0,
            irregular=True,
        )
        row = next(e for e in self.client.get(self.url).json()['events'] if e['id'] == running.pk)
        self.assertEqual((row['next_start'], row['running_until']), (None, '2026-10-12T00:00:00Z'))
        # players pick it in advance
        self.assertEqual(self.send('put', f'{self.url}{waiting.pk}/', {'offsets': [15]}).status_code, 200)
        # leadership sets the next date: it moves up like any other event
        KingdomEvent.objects.filter(pk=waiting.pk).update(starts_at=utc(2026, 10, 9, 18))
        first = self.client.get(self.url).json()['events'][0]
        self.assertEqual(
            (first['id'], first['next_start'], first['offsets']), (waiting.pk, '2026-10-09T18:00:00Z', [15])
        )

    def test_subscribe_change_and_unsubscribe(self, _now):
        event = make_event()
        url = f'{self.url}{event.pk}/'
        response = self.send('put', url, {'offsets': [10, 1440, 10, 0]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['offsets'], [1440, 10, 0])  # unique, largest first
        self.assertEqual(response.json()['next_start'], '2026-10-10T18:00:00Z')
        self.assertEqual(EventReminder.objects.get().offsets, [1440, 10, 0])

        self.assertEqual(self.send('put', url, {'offsets': [25]}).status_code, 200)  # own time, not offered
        self.assertEqual(EventReminder.objects.get().offsets, [25])

        # the evening before sorts where it falls for a game event (7–8 h)
        response = self.send('put', url, {'offsets': [60, EVENING_BEFORE, 1440]})
        self.assertEqual(response.json()['offsets'], [1440, EVENING_BEFORE, 60])

        self.assertEqual(self.send('delete', url).status_code, 204)
        self.assertFalse(EventReminder.objects.exists())
        self.assertEqual(self.send('delete', url).status_code, 204)  # already gone

    def test_times_set_in_another_tab_stay(self, _now):
        url = f'{self.url}{make_event().pk}/'
        self.send('put', url, {'offsets': [180, 45], 'was': []})
        # a tab that knew nothing of them switches the event on
        self.assertEqual(self.send('put', url, {'offsets': [1440], 'was': []}).json()['offsets'], [1440, 180, 45])
        # one time removed, one added; another one was removed elsewhere
        self.assertEqual(self.send('put', url, {'offsets': [180, 30], 'was': [1440, 180, 60]}).json()['offsets'], [180, 45, 30])
        full = self.send('put', url, {'offsets': [1, 2, 3], 'was': []})  # six
        self.assertEqual((full.status_code, full.json()['saved']), (400, ['180', '45', '30']))
        self.assertEqual(EventReminder.objects.get().offsets, [180, 45, 30])

    def test_invalid_offsets(self, _now):
        url = f'{self.url}{make_event().pk}/'
        bad = [
            {'offsets': []},
            {'offsets': [1, 2, 3, 4, 5, 6]},
            {'offsets': [-1]},
            {'offsets': [10081]},
            {'offsets': ['10']},
            {'offsets': [10.5]},
            {'offsets': [True]},
            {'offsets': None},
            {'offsets': 10},
            {},
            [10],
        ]
        for data in bad:
            with self.subTest(data):
                response = self.send('put', url, data)
                self.assertEqual(response.status_code, 400)
        self.assertFalse(EventReminder.objects.exists())

    def test_hidden_events_are_404(self, _now):
        for event in (make_event(is_active=False), make_event(show_on_web=False)):
            with self.subTest(event=event.pk):
                EventReminder.objects.create(player=self.player, event=event, offsets=[10])
                self.assertEqual(self.send('put', f'{self.url}{event.pk}/', {'offsets': [10]}).status_code, 404)
                self.assertEqual(self.send('delete', f'{self.url}{event.pk}/').status_code, 404)
        self.assertEqual(self.send('put', f'{self.url}999999/', {'offsets': [10]}).status_code, 404)

    def test_settings(self, _now):
        response = self.send('patch', self.url, {'discord': False, 'lang': 'cs'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'discord': False, 'lang': 'cs'})
        self.player.refresh_from_db()
        self.assertEqual((self.player.remind_discord, self.player.lang), (False, 'cs'))
        self.assertEqual(self.send('patch', self.url, {'lang': 'sk'}).json(), {'discord': False, 'lang': 'sk'})
        self.assertEqual(self.send('patch', self.url, {'lang': 'en'}).status_code, 400)
        self.assertEqual(self.send('patch', self.url, {'discord': 'maybe'}).status_code, 400)
        # switching the DMs back on: send times before it were never due (not logged as missed)
        reminder = EventReminder.objects.create(player=self.player, event=make_event(), offsets=[10])
        EventReminder.objects.filter(pk=reminder.pk).update(updated_at=utc(2026, 1, 1))
        self.assertEqual(self.send('patch', self.url, {'discord': True}).status_code, 200)
        reminder.refresh_from_db()
        self.assertGreater(reminder.updated_at, utc(2026, 1, 1))
        self.player.refresh_from_db()
        self.assertEqual(self.player.lang, 'sk')

    def test_writes_need_csrf(self, _now):
        event = make_event()
        self.assertEqual(self.send('put', f'{self.url}{event.pk}/', {'offsets': [10]}, token=False).status_code, 403)
        self.assertEqual(self.send('patch', self.url, {'discord': False}, token=False).status_code, 403)
        self.assertFalse(EventReminder.objects.exists())

    def test_anonymous_and_password_admins_are_refused(self, _now):
        event = make_event()
        calls = [
            ('get', self.url, None),
            ('patch', self.url, {'discord': False}),
            ('put', f'{self.url}{event.pk}/', {'offsets': [10]}),
            ('delete', f'{self.url}{event.pk}/', None),
        ]
        self.client.logout()
        for user in (None, User.objects.create_superuser('boss', password='x')):
            if user:
                self.client.force_login(user)
            # a valid CSRF token, so the refusal comes from the permission check
            self.token = self.client.get('/api/auth/me/').cookies['csrftoken'].value
            for method, url, data in calls:
                with self.subTest(user=user and user.username, method=method, url=url):
                    self.assertEqual(self.send(method, url, data).status_code, 403)
        self.assertFalse(EventReminder.objects.exists())

    def test_writes_are_throttled_per_player(self, _now):
        event = make_event()
        with mock.patch.object(WriteThrottle, 'rate', '3/minute'):
            for _ in range(3):
                self.assertEqual(self.send('put', f'{self.url}{event.pk}/', {'offsets': [10]}).status_code, 200)
            self.assertEqual(self.send('put', f'{self.url}{event.pk}/', {'offsets': [10]}).status_code, 429)
            self.assertEqual(self.client.get(self.url).status_code, 200)  # reading is not limited


def discord_answer(data):
    return io.BytesIO(json.dumps(data).encode())


def discord_refusal(code, body):
    return urllib.error.HTTPError('https://discord.com', code, 'Error', {}, io.BytesIO(json.dumps(body).encode()))


def dm_answers():
    """urlopen for any number of DMs: open the channel, post the message"""
    calls = iter(range(1000))
    return lambda *args, **kwargs: discord_answer({'id': '1234567890123'} if next(calls) % 2 == 0 else {'id': '9'})


@override_settings(**BOT)
class TestDmApiTests(ApiTestCase):
    url = '/api/me/reminders/test/'

    def test_sends_a_test_message_and_stores_nothing(self):
        with mock.patch('urllib.request.urlopen', side_effect=dm_answers()) as urlopen:
            response = self.send('post', self.url)
        self.assertEqual(response.status_code, 200)
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(response.json(), {'ok': True})
        opened, posted = (c.args[0] for c in urlopen.call_args_list)
        self.assertEqual(json.loads(opened.data), {'recipient_id': self.player.discord_id})
        self.assertEqual(json.loads(posted.data)['embeds'][0]['title'], 'Skúšobná správa')
        self.assertFalse(SentReminder.objects.exists())

    @override_settings(SITE_URL='https://kd1035.test')
    def test_in_the_players_language(self):
        Player.objects.filter(pk=self.player.pk).update(lang='cs')
        with mock.patch('urllib.request.urlopen', side_effect=dm_answers()) as urlopen:
            self.send('post', self.url)
        embed = json.loads(urlopen.call_args_list[1].args[0].data)['embeds'][0]
        self.assertEqual(embed['title'], 'Zkušební zpráva')
        self.assertIn('[Změnit připomínky](https://kd1035.test/cz/reminders)', embed['description'])

    def test_blocked_and_unavailable(self):
        cases = [
            (discord_refusal(403, {'message': 'Cannot send messages to this user', 'code': 50007}), 'blocked'),
            # not on a server with the bot
            (discord_refusal(403, {'message': 'Cannot send messages to this user due to having no mutual guilds', 'code': 50278}), 'blocked'),
            (discord_refusal(500, {}), 'unavailable'),
            (discord_refusal(429, {'retry_after': 1}), 'unavailable'),
            (urllib.error.URLError('down'), 'unavailable'),
        ]
        for side_effect, reason in cases:
            cache.clear()
            with self.subTest(reason), mock.patch('urllib.request.urlopen', side_effect=side_effect):
                with self.assertLogs('accounts.reminder_views', 'WARNING') as logs:
                    response = self.send('post', self.url)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), {'ok': False, 'reason': reason})
                # the player's ID only, never the Discord ID
                self.assertIn(f'player {self.player.pk} ', logs.output[0])
                self.assertNotIn(self.player.discord_id, logs.output[0])
        self.assertFalse(SentReminder.objects.exists())

    @override_settings(**NO_BOT)
    def test_without_the_bot_discord_is_not_asked(self):
        with mock.patch('urllib.request.urlopen') as urlopen:
            response = self.send('post', self.url)
        self.assertEqual(response.json(), {'ok': False, 'reason': 'unavailable'})
        urlopen.assert_not_called()

    def test_three_per_ten_minutes_apart_from_the_write_limit(self):
        self.assertEqual(TestMessageThrottle().parse_rate(TestMessageThrottle.rate), (3, 600))
        self.assertNotEqual(TestMessageThrottle.scope, WriteThrottle.scope)
        with mock.patch('urllib.request.urlopen', side_effect=dm_answers()):
            for _ in range(3):
                self.assertEqual(self.send('post', self.url).status_code, 200)
            self.assertEqual(self.send('post', self.url).status_code, 429)
        # other changes on /reminders still work
        self.assertEqual(self.send('patch', '/api/me/reminders/', {'discord': True}).status_code, 200)

    def test_needs_post_csrf_and_a_player(self):
        with mock.patch('urllib.request.urlopen') as urlopen:
            self.assertEqual(self.client.get(self.url).status_code, 405)
            self.assertEqual(self.send('post', self.url, token=False).status_code, 403)
            self.client.logout()
            for user in (None, User.objects.create_superuser('boss', password='x')):
                if user:
                    self.client.force_login(user)
                self.token = self.client.get('/api/auth/me/').cookies['csrftoken'].value
                with self.subTest(user=user and user.username):
                    self.assertEqual(self.send('post', self.url).status_code, 403)
        urlopen.assert_not_called()


class LastDeliveryTests(ApiTestCase):
    url = '/api/me/reminders/'

    def log(self, player, sent_at, ok=False, error=''):
        return SentReminder.objects.create(
            player=player,
            event=self.event,
            occurrence=sent_at,
            offset=10,
            channel=Channel.DISCORD,
            sent_at=sent_at,
            ok=ok,
            error=error,
        )

    def last(self):
        return self.client.get(self.url).json()['last_delivery']

    def test_an_alarm_that_did_not_arrive(self):
        self.event = make_event()
        self.log(self.player, utc(2026, 10, 1, 18), ok=True)
        at = utc(2026, 10, 2, 18)
        alarm = Alarm.objects.create(player=self.player, target_at=at, remind_at=at)
        self.assertTrue(self.last()['ok'])  # it still waits
        Alarm.objects.filter(pk=alarm.pk).update(sent_at=at, error=discord_bot.BLOCKED_MESSAGE)
        self.assertEqual(self.last(), {'ok': False, 'blocked': True, 'at': '2026-10-02T18:00:00Z'})

    def test_newest_reminder_of_any_event(self):
        self.event = make_event()
        self.assertIsNone(self.last())
        self.log(self.player, utc(2026, 10, 1, 18), ok=True)
        self.assertEqual(self.last(), {'ok': True, 'blocked': False, 'at': '2026-10-01T18:00:00Z'})

        self.log(self.player, utc(2026, 10, 2, 18), error=discord_bot.BLOCKED_MESSAGE)
        self.assertEqual(self.last(), {'ok': False, 'blocked': True, 'at': '2026-10-02T18:00:00Z'})

        self.event = make_event(name_sk='KvK')
        self.log(self.player, utc(2026, 10, 3, 18), error='Discord odpovedal 401: …')
        self.assertEqual(self.last(), {'ok': False, 'blocked': False, 'at': '2026-10-03T18:00:00Z'})

        # a reminder still being sent and other players' reminders do not count
        self.log(self.player, utc(2026, 10, 4, 18))
        self.log(make_player('80351110224678913'), utc(2026, 10, 5, 18), ok=True)
        self.assertEqual(self.last()['at'], '2026-10-03T18:00:00Z')

        # a later delivery ends the warning
        self.log(self.player, utc(2026, 10, 6, 18), ok=True)
        self.assertEqual(self.last(), {'ok': True, 'blocked': False, 'at': '2026-10-06T18:00:00Z'})


class MessageTests(TestCase):
    def setUp(self):
        self.event = make_event(name_cs='Ruiny CZ')

    def test_duration(self):
        cases = {
            0: '0 min',
            10: '10 min',
            60: '1 h',
            90: '1 h 30 min',
            1440: '1 deň',
            1500: '1 deň 1 h',
            1800: '1 deň 6 h',
            1505: '1 deň 1 h 5 min',
            1441: '1 deň 1 min',
            2880: '2 dni',
            3075: '2 dni 3 h 15 min',
            7200: '5 dní',
        }
        for minutes, text in cases.items():
            self.assertEqual(reminders.duration(minutes, 'sk'), text)
        self.assertEqual(reminders.duration(1440, 'cs'), '1 den')
        self.assertEqual(reminders.duration(1800, 'cs'), '1 den 6 h')
        self.assertEqual(reminders.duration(4320, 'cs'), '3 dny')
        self.assertEqual(reminders.duration(10080, 'cs'), '7 dní')

    @override_settings(SITE_URL='https://kd1035.test')
    def test_discord_message_in_the_players_language(self):
        start = utc(2026, 10, 10, 18)
        # the time too in the player's language – Discord's <t:…> took the language of the app (Gether 13. 11. 2026)
        with mock.patch('django.utils.timezone.now', return_value=utc(2026, 10, 10, 17)):
            embed = reminders.discord_message(self.event, start, 'sk')['embeds'][0]
            czech = reminders.discord_message(self.event, start, 'cs')['embeds'][0]
        self.assertEqual(embed['title'], 'Ruiny')
        self.assertIn('Začiatok: sobota 10. októbra 2026 o 20:00 (o 1 h)', embed['description'])
        self.assertIn('Začátek: sobota 10. října 2026 ve 20:00 (za 1 h)', czech['description'])
        self.assertNotIn('<t:', embed['description'] + czech['description'])
        self.assertIn('[Zmeniť pripomienky](https://kd1035.test/reminders)', embed['description'])
        self.assertEqual(
            embed['footer']['text'], 'KD 1035 · pripomienku si nastavil na webe v časti Pripomienky eventov'
        )
        self.assertNotIn('url', embed)

        self.event.guide = Guide.objects.create(
            category='eventy', title_sk='Ruiny', slug='ruiny-x', html_sk='<p>x</p>'
        )
        embed = reminders.discord_message(self.event, start, 'cs')['embeds'][0]
        self.assertEqual(embed['title'], 'Ruiny CZ')
        self.assertEqual(embed['url'], 'https://kd1035.test/cz/guides/events/ruiny-x')
        self.assertIn('Začátek:', embed['description'])
        self.assertIn('[Změnit připomínky](https://kd1035.test/cz/reminders)', embed['description'])
        self.assertEqual(
            embed['footer']['text'], 'KD 1035 · připomínku sis nastavil na webu v části Připomínky eventů'
        )

    def test_page_path(self):
        self.assertEqual(reminders.page_path(self.event, 'sk'), '/reminders')
        self.assertEqual(reminders.page_path(self.event, 'cs'), '/cz/reminders')
        self.event.guide = Guide.objects.create(
            category='eventy', title_sk='Ruiny', slug='ruiny-y', html_sk='<p>x</p>', is_published=False
        )
        self.assertEqual(reminders.page_path(self.event, 'sk'), '/reminders')
        self.event.guide.is_published = True
        self.assertEqual(reminders.page_path(self.event, 'cs'), '/cz/guides/events/ruiny-y')

    @override_settings(SITE_URL='https://kd1035.test')
    def test_test_message_looks_like_a_reminder(self):
        embed = reminders.test_message('sk')['embeds'][0]
        reminder = reminders.discord_message(self.event, utc(2026, 10, 10, 18), 'sk')['embeds'][0]
        self.assertEqual(embed['title'], 'Skúšobná správa')
        self.assertEqual(
            embed['description'],
            'Pripomienky ti budú chodiť sem.\n[Zmeniť pripomienky](https://kd1035.test/reminders)',
        )
        self.assertEqual((embed['color'], embed['footer']), (reminder['color'], reminder['footer']))
        embed = reminders.test_message('cs')['embeds'][0]
        self.assertEqual(embed['title'], 'Zkušební zpráva')
        self.assertIn('Připomínky ti budou chodit sem.', embed['description'])
        self.assertIn('(https://kd1035.test/cz/reminders)', embed['description'])


@override_settings(**BOT)
class SendRemindersTests(TestCase):
    """The event starts on Saturday 10. 10. 2026 at 18:00 UTC (20:00 in Bratislava)."""

    start = utc(2026, 10, 10, 18)

    def setUp(self):
        self.player = make_player()
        self.event = make_event()
        self.reminder = EventReminder.objects.create(player=self.player, event=self.event, offsets=[60, 10])
        # set up well before the send times below (a reminder picked after its send time was never due)
        EventReminder.objects.filter(pk=self.reminder.pk).update(updated_at=utc(2026, 10, 1))
        KingdomEvent.objects.filter(pk=self.event.pk).update(updated_at=utc(2026, 10, 1))
        self.dm = self.patch('accounts.discord_bot.send_dm')

    def patch(self, target, **kwargs):
        patcher = mock.patch(target, **kwargs)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def run_at(self, *args):
        return reminders.send_personal_reminders(now=utc(*args))

    def sent(self):
        return sorted(SentReminder.objects.values_list('offset', 'channel', 'ok'))

    def test_sends_once_within_the_window(self):
        self.assertEqual(self.run_at(2026, 10, 10, 16, 59), 0)  # 61 min before
        self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 1)  # 60 min
        self.assertEqual(self.dm.call_count, 1)
        self.assertEqual(self.dm.call_args.args[0], '80351110224678912')
        self.assertEqual(self.sent(), [(60, Channel.DISCORD, True)])

        # next ticks of the worker
        self.assertEqual(self.run_at(2026, 10, 10, 17, 0, 30), 0)
        self.assertEqual(self.run_at(2026, 10, 10, 17, 9, 59), 0)
        self.assertEqual(self.run_at(2026, 10, 10, 17, 50, 20), 1)  # 10 min before
        self.assertEqual(self.dm.call_count, 2)
        self.assertEqual(self.sent(), [(10, Channel.DISCORD, True), (60, Channel.DISCORD, True)])

    def test_reminder_more_than_ten_minutes_late_is_skipped(self):
        self.assertEqual(self.run_at(2026, 10, 10, 17, 10, 1), 0)  # the 60-min one is 10 min 1 s late
        self.assertEqual(self.run_at(2026, 10, 10, 17, 59, 59), 1)  # the 10-min one is 9 min 59 s late
        # the late one is never sent, but logged as not delivered (the overview and /reminders show it)
        self.assertEqual(self.sent(), [(10, Channel.DISCORD, True), (60, Channel.DISCORD, False)])
        self.assertEqual(SentReminder.objects.get(offset=60).error, reminders.MISSED_MESSAGE)
        self.assertEqual(self.dm.call_count, 1)

    def test_a_send_time_before_the_choice_or_the_date_is_not_missed(self):
        # picked "1 h before" at 17:30 for an 18:00 start: never due, nothing logged
        EventReminder.objects.filter(pk=self.reminder.pk).update(updated_at=utc(2026, 10, 10, 17, 30))
        self.assertEqual(self.run_at(2026, 10, 10, 17, 30, 30), 0)
        self.assertEqual(self.sent(), [])
        # the same for an event whose date was set (or changed) after the send time
        EventReminder.objects.filter(pk=self.reminder.pk).update(updated_at=utc(2026, 10, 1))
        KingdomEvent.objects.filter(pk=self.event.pk).update(updated_at=utc(2026, 10, 10, 17, 30))
        self.assertEqual(self.run_at(2026, 10, 10, 17, 30, 30), 0)
        self.assertEqual(self.sent(), [])

    def test_weekly_occurrences_utc_and_local(self):
        # the week after the end of summer time: UTC events stay at 18:00 UTC, local ones at 20:00 Bratislava
        local = make_event(name_sk='Lokálny', time_basis=KingdomEvent.TimeBasis.LOCAL)
        EventReminder.objects.create(player=self.player, event=local, offsets=[10])
        self.reminder.offsets = [10]
        self.reminder.save()
        self.run_at(2026, 10, 31, 17, 50)
        self.run_at(2026, 10, 31, 18, 50)
        self.assertEqual(
            sorted(SentReminder.objects.values_list('event__name_sk', 'occurrence')),
            [('Lokálny', utc(2026, 10, 31, 19)), ('Ruiny', utc(2026, 10, 31, 18))],
        )

    def test_evening_before_a_game_event(self):
        # a game event at 00:00 UTC on Monday 26. 10. (winter time since Sunday): 18:00 our time = 17:00 UTC
        game = make_event(name_sk='MGE', starts_at=utc(2026, 10, 12), repeat_days=14)
        EventReminder.objects.create(player=self.player, event=game, offsets=[EVENING_BEFORE])
        self.reminder.delete()
        self.assertEqual(self.run_at(2026, 10, 25, 16, 59), 0)
        self.assertEqual(self.run_at(2026, 10, 25, 17, 5), 1)
        self.assertEqual(self.run_at(2026, 10, 25, 17, 8), 0)
        self.assertEqual(
            list(SentReminder.objects.values_list('offset', 'occurrence')), [(EVENING_BEFORE, utc(2026, 10, 26))]
        )
        # in summer time two weeks earlier it went out at 16:00 UTC
        self.assertEqual(self.run_at(2026, 10, 11, 16, 1), 1)

    def test_two_times_on_the_same_minute_are_one_message(self):
        # winter: 18:00 our time the day before = 7 h before a game event at 00:00 UTC
        game = make_event(name_sk='MGE', starts_at=utc(2026, 10, 12), repeat_days=14)
        EventReminder.objects.create(player=self.player, event=game, offsets=[EVENING_BEFORE, 420])
        self.reminder.delete()
        self.assertEqual(self.run_at(2026, 10, 25, 17, 0), 1)
        self.assertEqual(self.run_at(2026, 10, 25, 17, 1), 0)
        self.assertEqual(self.dm.call_count, 1)
        self.assertEqual(self.sent(), [(EVENING_BEFORE, Channel.DISCORD, True), (420, Channel.DISCORD, True)])
        # in summer they are an hour apart: two messages
        self.dm.reset_mock()
        self.assertEqual(self.run_at(2026, 10, 11, 16, 0), 1)
        self.assertEqual(self.run_at(2026, 10, 11, 17, 0), 1)
        self.assertEqual(self.dm.call_count, 2)

    def test_discord_failure_is_recorded_and_not_retried(self):
        self.dm.side_effect = discord_bot.BotError('Hráč nemá povolené súkromné správy.')
        with self.assertLogs('accounts.reminders', 'WARNING') as logs:
            self.run_at(2026, 10, 10, 17, 0)
        self.assertNotIn('bot-secret-token', ''.join(logs.output))
        row = SentReminder.objects.get(channel=Channel.DISCORD)
        self.assertEqual((row.ok, row.error), (False, 'Hráč nemá povolené súkromné správy.'))
        self.run_at(2026, 10, 10, 17, 1)
        self.assertEqual(self.dm.call_count, 1)

    def test_a_blocked_player_is_logged_with_the_text_the_web_recognises(self):
        # the same BotError send_dm raises for Discord 50007 – BLOCKED_MESSAGE and `blocked` never drift apart
        self.dm.side_effect = discord_bot._error(discord_refusal(403, {'code': 50007}))
        self.assertTrue(self.dm.side_effect.blocked)
        self.assertFalse(self.dm.side_effect.temporary)
        with self.assertLogs('accounts.reminders', 'WARNING'):
            self.run_at(2026, 10, 10, 17, 0)
        self.assertEqual(SentReminder.objects.get().error, discord_bot.BLOCKED_MESSAGE)
        self.assertTrue(last_delivery(self.player)['blocked'])

    def test_discord_rate_limit_retries_on_the_next_tick(self):
        self.dm.side_effect = discord_bot.BotError('Discord limit (429), skúsiť o 1.5 s', temporary=True)
        other = make_player('90351110224678912')
        EventReminder.objects.create(player=other, event=self.event, offsets=[60])
        with self.assertLogs('accounts.reminders', 'WARNING'):
            self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 0)
        # the round stopped after the first refusal and released the row
        self.assertEqual(self.dm.call_count, 1)
        self.assertFalse(SentReminder.objects.exists())

        self.dm.side_effect = None
        self.assertEqual(self.run_at(2026, 10, 10, 17, 0, 30), 2)
        self.assertEqual(self.dm.call_count, 3)  # both players, half a minute later
        self.assertEqual(SentReminder.objects.filter(channel=Channel.DISCORD, ok=True).count(), 2)

    def test_unexpected_error_does_not_stop_the_round(self):
        other = make_player('90351110224678912')
        EventReminder.objects.create(player=other, event=self.event, offsets=[60])
        self.dm.side_effect = [RuntimeError('bug'), None]
        with self.assertLogs('accounts.reminders', 'ERROR'):
            self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 2)
        self.assertEqual(sorted(SentReminder.objects.values_list('ok', flat=True)), [False, True])

    def test_player_choices(self):
        self.player.remind_discord = False
        self.player.save()
        self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 0)  # Discord DMs switched off
        self.player.remind_discord = True
        self.player.save()
        self.player.user.is_active = False  # blocked in the admin
        self.player.user.save()
        self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 0)
        self.assertFalse(SentReminder.objects.exists())
        self.dm.assert_not_called()

    def test_inactive_or_hidden_event_sends_nothing(self):
        for changes in ({'is_active': False}, {'show_on_web': False}):
            with self.subTest(**changes):
                visible = {'is_active': True, 'show_on_web': True}
                KingdomEvent.objects.filter(pk=self.event.pk).update(**{**visible, **changes})
                self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 0)
        self.dm.assert_not_called()

    @override_settings(**NO_BOT)
    def test_nothing_is_sent_without_the_bot(self):
        self.assertEqual(self.run_at(2026, 10, 10, 17, 0), 0)
        self.assertFalse(SentReminder.objects.exists())
        self.dm.assert_not_called()

    def test_messages_in_the_players_language(self):
        self.player.lang = 'cs'
        self.player.save()
        self.event.name_cs = 'Ruiny CZ'
        self.event.save()
        self.run_at(2026, 10, 10, 17, 0)
        self.assertEqual(self.dm.call_args.args[1]['embeds'][0]['title'], 'Ruiny CZ')

    def test_prune_keeps_thirty_days(self):
        self.run_at(2026, 10, 10, 17, 0)
        self.run_at(2026, 10, 10, 17, 50)
        SentReminder.objects.filter(offset=60).update(sent_at=timezone.now() - timedelta(days=31))
        self.assertEqual(reminders.prune_sent(), 1)
        self.assertEqual(list(SentReminder.objects.values_list('offset', flat=True)), [10])

    def test_irregular_event_reminds_again_after_each_new_date(self):
        self.event.repeat_days = 0
        self.event.irregular = True
        self.event.save()
        self.reminder.offsets = [60]
        self.reminder.save()
        self.run_at(2026, 10, 10, 17, 0)  # first date, 20:00 in Bratislava
        reminders.prune_sent(now=utc(2026, 10, 11))  # over, but the choice stays for the next date
        self.assertTrue(EventReminder.objects.exists())
        self.event.starts_at = utc(2026, 10, 15, 18)  # leadership sets the next date
        self.event.save()
        self.run_at(2026, 10, 15, 17, 0)
        self.assertEqual(
            sorted(SentReminder.objects.filter(channel=Channel.DISCORD).values_list('occurrence', flat=True)),
            [utc(2026, 10, 10, 18), utc(2026, 10, 15, 18)],
        )

    def test_prune_drops_choices_for_events_that_are_over(self):
        # a one-off event (no repeat) that already took place: the choice has no purpose any more
        self.event.repeat_days = 0
        self.event.save()
        reminders.prune_sent(now=utc(2026, 10, 10, 17))
        self.assertTrue(EventReminder.objects.exists())  # still ahead
        reminders.prune_sent(now=utc(2026, 10, 10, 19))
        self.assertFalse(EventReminder.objects.exists())


@override_settings(**BOT)
class DiscordBotTests(SimpleTestCase):
    def response(self, data):
        return io.BytesIO(json.dumps(data).encode())

    def refused(self, code, body):
        return urllib.error.HTTPError('https://discord.com', code, 'Error', {}, io.BytesIO(json.dumps(body).encode()))

    def test_opens_the_dm_channel_and_posts(self):
        answers = [self.response({'id': '1234567890123'}), self.response({'id': '99'})]
        with mock.patch('urllib.request.urlopen', side_effect=answers) as urlopen:
            discord_bot.send_dm('80351110224678912', {'embeds': [{'title': 'Ruiny'}]})
        opened, posted = (c.args[0] for c in urlopen.call_args_list)
        self.assertEqual(opened.full_url, 'https://discord.com/api/v10/users/@me/channels')
        self.assertEqual(json.loads(opened.data), {'recipient_id': '80351110224678912'})
        self.assertEqual(opened.get_header('Authorization'), 'Bot bot-secret-token')
        self.assertTrue(opened.get_header('User-agent').startswith('KD1035Bot'))
        self.assertEqual(posted.full_url, 'https://discord.com/api/v10/channels/1234567890123/messages')
        self.assertEqual(json.loads(posted.data), {'embeds': [{'title': 'Ruiny'}], 'allowed_mentions': {'parse': []}})

    def test_errors_without_the_token(self):
        cases = [
            (self.refused(403, {'message': 'Cannot send messages to this user', 'code': 50007}), 'súkromné správy'),
            (self.refused(429, {'message': 'You are being rate limited.', 'retry_after': 1.5}), 'o 1.5 s'),
            (self.refused(401, {'message': '401: Unauthorized'}), 'Discord odpovedal 401'),
            (self.refused(502, {}), 'Discord odpovedal 502'),
            (urllib.error.URLError('down'), 'nedostupný'),
        ]
        temporary = {'o 1.5 s', 'Discord odpovedal 502', 'nedostupný'}
        for side_effect, text in cases:
            with self.subTest(text), mock.patch('urllib.request.urlopen', side_effect=side_effect):
                with self.assertRaises(discord_bot.BotError) as ctx:
                    discord_bot.send_dm('80351110224678912', {'content': 'x'})
                self.assertIn(text, str(ctx.exception))
                self.assertEqual(ctx.exception.temporary, text in temporary)
                # only 50007 means the bot cannot reach the player, with exactly the text /reminders recognises
                self.assertEqual(ctx.exception.blocked, text == 'súkromné správy')
                if ctx.exception.blocked:
                    self.assertEqual(str(ctx.exception), discord_bot.BLOCKED_MESSAGE)
                self.assertNotIn('bot-secret-token', str(ctx.exception))

    def test_no_answer_to_the_post_itself_is_not_tried_again(self):
        # the channel opened, the message post timed out: it may have arrived – a retry could send it twice
        answers = [self.response({'id': '1234567890123'}), TimeoutError('timed out')]
        with mock.patch('urllib.request.urlopen', side_effect=answers):
            with self.assertRaises(discord_bot.BotError) as ctx:
                discord_bot.send_dm('80351110224678912', {'content': 'x'})
        self.assertEqual(str(ctx.exception), discord_bot.UNCERTAIN_MESSAGE)
        self.assertFalse(ctx.exception.temporary)
        # an answer cut off while it was read (not an OSError) is the same
        import http.client

        answers = [self.response({'id': '1234567890123'}), http.client.IncompleteRead(b'')]
        with mock.patch('urllib.request.urlopen', side_effect=answers):
            with self.assertRaises(discord_bot.BotError) as ctx:
                discord_bot.send_dm('80351110224678912', {'content': 'x'})
        self.assertEqual(str(ctx.exception), discord_bot.UNCERTAIN_MESSAGE)
        # no answer while opening the channel: nothing was sent, so it is tried again
        with mock.patch('urllib.request.urlopen', side_effect=TimeoutError('timed out')):
            with self.assertRaises(discord_bot.BotError) as ctx:
                discord_bot.send_dm('80351110224678912', {'content': 'x'})
        self.assertTrue(ctx.exception.temporary)

    @override_settings(DISCORD_BOT_TOKEN='')
    def test_disabled_without_token(self):
        self.assertFalse(discord_bot.enabled())
        with mock.patch('urllib.request.urlopen') as urlopen, self.assertRaises(discord_bot.BotError):
            discord_bot.send_dm('80351110224678912', {'content': 'x'})
        urlopen.assert_not_called()


@override_settings(STORAGES=PLAIN_STATIC)
class ReminderAdminTests(TestCase):
    url = '/admin/accounts/eventreminder/'

    def setUp(self):
        self.player = make_player()
        Player.objects.filter(pk=self.player.pk).update(ingame_name='GetheR')
        self.event = make_event()
        self.reminder = EventReminder.objects.create(player=self.player, event=self.event, offsets=[1440, 90, 0])
        self.admin = User.objects.create_superuser('boss', password='x')

    def test_superuser_sees_who_subscribed(self):
        self.client.force_login(User.objects.create_user('r4', password='x', is_staff=True))
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_login(self.admin)
        response = self.client.get(self.url)
        self.assertContains(response, 'Nelly')
        self.assertContains(response, 'GetheR')
        self.assertContains(response, '1 deň, 1 h 30 min, pri začiatku')
        self.assertEqual(self.client.get(f'{self.url}add/').status_code, 403)
        detail = self.client.get(f'{self.url}{self.reminder.pk}/change/')
        self.assertEqual(detail.status_code, 200)
        self.assertNotContains(detail, 'name="offsets"')  # read only
        # web push is gone, so are its browser subscriptions
        self.assertEqual(self.client.get('/admin/accounts/pushsubscription/').status_code, 404)

    def test_superuser_sees_failed_deliveries(self):
        self.client.force_login(self.admin)
        SentReminder.objects.create(
            player=self.player, event=self.event, occurrence=utc(2026, 10, 10, 18), offset=10,
            channel=SentReminder.Channel.DISCORD, error='Hráč nemá povolené súkromné správy.',
        )  # fmt: skip
        response = self.client.get('/admin/accounts/sentreminder/', {'ok__exact': '0'})
        self.assertContains(response, 'Hráč nemá povolené súkromné správy.')
        self.assertEqual(self.client.get('/admin/accounts/sentreminder/add/').status_code, 403)

    def test_deleting_a_subscribed_player_or_event_still_works(self):
        self.client.force_login(self.admin)
        response = self.client.post(f'/admin/accounts/player/{self.player.pk}/delete/', {'post': 'yes'})
        self.assertEqual(response.status_code, 302)
        self.assertFalse(EventReminder.objects.exists())
        other = make_player('90351110224678912')
        EventReminder.objects.create(player=other, event=self.event, offsets=[10])
        response = self.client.post(f'/admin/kingdom/kingdomevent/{self.event.pk}/delete/', {'post': 'yes'})
        self.assertEqual(response.status_code, 302)
        self.assertFalse(EventReminder.objects.exists())


class SnapshotPrivacyTests(TransactionTestCase):
    serialized_rollback = True  # starts with the content seeded by migrations, like a real database

    def test_export_contains_no_reminders(self):
        player = make_player()
        event = make_event()
        EventReminder.objects.create(player=player, event=event, offsets=[10])
        SentReminder.objects.create(
            player=player, event=event, occurrence=event.starts_at, offset=10, channel=Channel.DISCORD
        )

        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            path = folder / 'db.sqlite3'
            with override_settings(SNAPSHOT_PATH=path, SNAPSHOT_BASE_PATH=folder / 'base'):
                self.assertTrue(snapshot.export_snapshot())
                conn = sqlite3.connect(path)
                try:
                    for table in ('accounts_eventreminder', 'accounts_sentreminder'):
                        self.assertEqual(conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0], 0, table)
                    # the event itself is site content and stays
                    self.assertEqual(conn.execute('SELECT COUNT(*) FROM kingdom_kingdomevent').fetchone()[0], 1)
                    dump = '\n'.join(conn.iterdump())
                finally:
                    conn.close()
        self.assertNotIn('80351110224678912', dump)
