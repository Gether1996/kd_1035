import http.client
import io
import json
import sqlite3
import tempfile
import urllib.error
from datetime import timedelta
from decimal import Decimal
from pathlib import Path
from unittest import mock
from urllib.parse import parse_qs, urlsplit

from django.conf import settings
from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from django.contrib.auth.models import Group, User
from django.core.cache import cache
from django.core.management import CommandError, call_command
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from kingdom import snapshot
from kingdom.models import KingdomEvent

from . import discord_oauth
from .models import (
    EventNote,
    EventReminder,
    HallArchive,
    MarchNotice,
    Player,
    PlayerEvaluation,
    PlayerSettings,
    SentReminder,
    Violation,
)

DISCORD = {'DISCORD_CLIENT_ID': '1234567890', 'DISCORD_CLIENT_SECRET': 'shh', 'SITE_URL': 'https://kd1035.test'}
CALLBACK = 'https://kd1035.test/api/auth/discord/callback/'
PROFILE = {
    'id': '80351110224678912',
    'username': 'nelly',
    'global_name': 'Nelly',
    'avatar': 'a_8342729096ea3675442027381ff50dfe',
}
PLAIN_STATIC = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}


def make_player(discord_id='80351110224678912', ingame_name='', **kwargs):
    user = User.objects.create_user(f'discord_{discord_id}', **kwargs)
    return Player.objects.create(
        user=user, discord_id=discord_id, username='nelly', global_name='Nelly', ingame_name=ingame_name, announced=True
    )


class PlayerTests(TestCase):
    def test_avatar_url(self):
        player = Player(discord_id='80351110224678912', avatar='8342729096ea3675442027381ff50dfe')
        self.assertEqual(
            player.avatar_url,
            'https://cdn.discordapp.com/avatars/80351110224678912/8342729096ea3675442027381ff50dfe.png?size=64',
        )
        player.avatar = ''
        # (80351110224678912 >> 22) % 6 == 5
        self.assertEqual(player.avatar_url, 'https://cdn.discordapp.com/embed/avatars/5.png')

    def test_name_prefers_display_name(self):
        self.assertEqual(Player(username='nelly', global_name='Nelly').name, 'Nelly')
        self.assertEqual(Player(username='nelly').name, 'nelly')


@override_settings(**DISCORD)
class DiscordOAuthTests(TestCase):
    def response(self, data):
        return io.BytesIO(json.dumps(data).encode())

    def test_authorize_url(self):
        url = urlsplit(discord_oauth.authorize_url('abc', CALLBACK))
        self.assertEqual(f'{url.scheme}://{url.netloc}{url.path}', 'https://discord.com/oauth2/authorize')
        self.assertEqual(
            parse_qs(url.query),
            {
                'response_type': ['code'],
                'client_id': ['1234567890'],
                'scope': ['identify'],
                'state': ['abc'],
                'redirect_uri': [CALLBACK],
                'prompt': ['none'],
            },
        )

    def test_exchange_code_posts_form_with_client_credentials(self):
        with mock.patch('urllib.request.urlopen', return_value=self.response({'access_token': 'tok'})) as urlopen:
            self.assertEqual(discord_oauth.exchange_code('the-code', CALLBACK), 'tok')
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, 'https://discord.com/api/v10/oauth2/token')
        self.assertEqual(request.get_method(), 'POST')
        self.assertEqual(request.get_header('Content-type'), 'application/x-www-form-urlencoded')
        self.assertEqual(request.get_header('Authorization'), 'Basic MTIzNDU2Nzg5MDpzaGg=')  # 1234567890:shh
        self.assertTrue(request.get_header('User-agent').startswith('KD1035Bot'))
        self.assertEqual(
            parse_qs(request.data.decode()),
            {'grant_type': ['authorization_code'], 'code': ['the-code'], 'redirect_uri': [CALLBACK]},
        )

    def test_fetch_user_with_bearer_token(self):
        with mock.patch('urllib.request.urlopen', return_value=self.response(PROFILE)) as urlopen:
            self.assertEqual(discord_oauth.fetch_user('tok'), PROFILE)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, 'https://discord.com/api/v10/users/@me')
        self.assertEqual(request.get_header('Authorization'), 'Bearer tok')

    def test_errors_raise_oauth_error_without_the_token(self):
        refused = urllib.error.HTTPError(
            'https://discord.com', 401, 'Unauthorized', {}, io.BytesIO(b'{"message": "401: Unauthorized"}')
        )
        cut = urllib.error.HTTPError('https://discord.com', 502, 'Bad Gateway', {}, mock.Mock(read=mock.Mock(side_effect=http.client.IncompleteRead(b''))))
        for side_effect in (refused, cut, urllib.error.URLError('down'), TimeoutError(), http.client.IncompleteRead(b'')):
            with mock.patch('urllib.request.urlopen', side_effect=side_effect):
                with self.assertRaises(discord_oauth.OAuthError) as ctx:
                    discord_oauth.fetch_user('secret-token')
                self.assertNotIn('secret-token', str(ctx.exception))
        with mock.patch('urllib.request.urlopen', return_value=self.response({'token_type': 'Bearer'})):
            with self.assertRaises(discord_oauth.OAuthError):
                discord_oauth.exchange_code('x', CALLBACK)
        with mock.patch('urllib.request.urlopen', return_value=self.response({'id': '../1', 'username': 'x'})):
            with self.assertRaises(discord_oauth.OAuthError):
                discord_oauth.fetch_user('tok')


@override_settings(**DISCORD)
class LoginFlowTests(TestCase):
    def setUp(self):
        cache.clear()  # callback throttle
        self.exchange = self.patch('exchange_code', return_value='tok')
        self.fetch = self.patch('fetch_user', return_value=dict(PROFILE))

    def patch(self, name, **kwargs):
        patcher = mock.patch.object(discord_oauth, name, **kwargs)
        self.addCleanup(patcher.stop)
        return patcher.start()

    def start(self, next_url=None):
        """GET login/ → the state sent to Discord."""
        response = self.client.get('/api/auth/discord/login/', {'next': next_url} if next_url else {})
        self.assertEqual(response.status_code, 302)
        return parse_qs(urlsplit(response['Location']).query)['state'][0]

    def callback(self, **params):
        return self.client.get('/api/auth/discord/callback/', params)

    def logged_in(self):
        return '_auth_user_id' in self.client.session

    def test_login_redirects_to_discord(self):
        response = self.client.get('/api/auth/discord/login/', {'next': '/cz/account'})
        url = urlsplit(response['Location'])
        query = parse_qs(url.query)
        self.assertEqual(response.status_code, 302)
        self.assertEqual(f'{url.scheme}://{url.netloc}{url.path}', 'https://discord.com/oauth2/authorize')
        self.assertEqual(query['client_id'], ['1234567890'])
        self.assertEqual(query['scope'], ['identify'])
        self.assertEqual(query['redirect_uri'], [CALLBACK])
        self.assertGreaterEqual(len(query['state'][0]), 32)
        self.assertEqual(self.client.session['discord_oauth_state'], query['state'][0])
        self.assertEqual(self.client.session['discord_oauth_next'], '/cz/account')
        self.assertIn('no-store', response['Cache-Control'])
        self.assertNotEqual(self.start(), query['state'][0])  # random every time

    @override_settings(DISCORD_CLIENT_ID='', DISCORD_CLIENT_SECRET='')
    def test_login_is_404_when_not_configured(self):
        self.assertEqual(self.client.get('/api/auth/discord/login/').status_code, 404)
        self.assertEqual(self.client.get('/api/auth/discord/callback/').status_code, 404)

    def test_success_creates_player_and_logs_in(self):
        state = self.start('/about')
        response = self.callback(state=state, code='abc')
        # the first sign-in asks for the in-game name, then goes on to /about
        self.assertRedirects(response, '/account?name=1&next=%2Fabout', fetch_redirect_response=False)
        self.exchange.assert_called_once_with('abc', CALLBACK)
        self.fetch.assert_called_once_with('tok')

        user = User.objects.get()
        self.assertEqual(user.username, 'discord_80351110224678912')
        self.assertEqual(user.first_name, 'Nelly')
        self.assertFalse(user.has_usable_password())
        self.assertFalse(user.is_staff or user.is_superuser)
        self.assertEqual(
            (user.player.discord_id, user.player.username, user.player.global_name, user.player.avatar),
            ('80351110224678912', 'nelly', 'Nelly', PROFILE['avatar']),
        )
        self.assertTrue(self.logged_in())
        self.assertEqual(self.client.get('/api/auth/me/').json()['user']['name'], 'Nelly')
        # a new player waits for the superadmin, who hears about them from the worker
        self.assertEqual((user.player.approved, user.player.announced), (False, False))
        self.assertFalse(self.client.get('/api/auth/me/').json()['user']['approved'])

    def test_auto_approve_lets_a_new_player_in_without_a_message(self):
        PlayerSettings.objects.update_or_create(pk=1, defaults={'auto_approve': True})
        self.callback(state=self.start(), code='abc')
        player = User.objects.get().player
        self.assertEqual((player.approved, player.announced, player.welcome_due), (True, True, False))
        self.assertTrue(self.client.get('/api/auth/me/').json()['user']['approved'])

    def test_auto_approve_does_not_approve_a_returning_player(self):
        # un-approved by the superadmin: signing in again while the door is open keeps them out
        self.callback(state=self.start(), code='abc')
        PlayerSettings.objects.update_or_create(pk=1, defaults={'auto_approve': True})
        self.callback(state=self.start(), code='abc')
        self.assertFalse(User.objects.get().player.approved)

    @override_settings(DISCORD_ADMIN_IDS=['80351110224678912'])
    def test_admin_ids_sign_in_as_superusers(self):
        self.callback(state=self.start(), code='abc')
        user = User.objects.get()
        self.assertTrue(user.is_staff and user.is_superuser)
        self.assertFalse(user.has_usable_password())
        self.assertTrue(self.client.get('/api/auth/me/').json()['user']['is_staff'])
        # the superadmin needs no approval and no message about themself
        self.assertEqual((user.player.approved, user.player.announced), (True, True))

    def test_second_login_updates_without_duplicating(self):
        self.callback(state=self.start(), code='abc')
        user = User.objects.get()
        user.is_staff = True  # granted by leadership in the admin – a sign-in must not take it away
        user.save()
        Player.objects.update(approved=True)  # the superadmin approved them
        self.client.logout()
        self.fetch.return_value = {**PROFILE, 'global_name': None, 'username': 'nelly2', 'avatar': None}
        response = self.callback(state=self.start(), code='def')
        self.assertRedirects(response, '/account?name=1', fetch_redirect_response=False)
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(Player.objects.count(), 1)
        player = Player.objects.select_related('user').get()
        self.assertEqual((player.username, player.global_name, player.avatar), ('nelly2', '', ''))
        self.assertEqual(player.user.first_name, 'nelly2')
        self.assertTrue(player.user.is_staff)
        self.assertTrue(self.logged_in())
        self.assertTrue(player.approved)

    def test_a_player_with_an_in_game_name_goes_straight_on(self):
        player = make_player()
        player.ingame_name = 'Nelly'
        player.save()
        response = self.callback(state=self.start('/cz/calendar'), code='abc')
        self.assertRedirects(response, '/cz/calendar', fetch_redirect_response=False)
        # without one, the Czech account page for a Czech page
        player.ingame_name = ' '
        player.save()
        self.client.logout()
        response = self.callback(state=self.start('/cz/calendar'), code='abc')
        self.assertRedirects(response, '/cz/account?name=1&next=%2Fcz%2Fcalendar', fetch_redirect_response=False)

    def test_user_renamed_in_the_admin_keeps_the_account(self):
        player = make_player()
        User.objects.filter(pk=player.user_id).update(username='Nelly (R4)')
        response = self.callback(state=self.start(), code='abc')
        self.assertRedirects(response, '/account?name=1', fetch_redirect_response=False)
        self.assertEqual(list(User.objects.values_list('pk', 'username')), [(player.user_id, 'Nelly (R4)')])
        self.assertEqual(Player.objects.get().avatar, PROFILE['avatar'])
        self.assertEqual(self.client.session['_auth_user_id'], str(player.user_id))

    def test_missing_or_wrong_state_never_logs_in(self):
        # no login/ before → no state in the session
        response = self.callback(state='x', code='abc')
        self.assertRedirects(response, '/account?login=error', fetch_redirect_response=False)
        self.start('/cz/account')
        response = self.callback(state='wrong', code='abc')
        self.assertRedirects(response, '/cz/account?login=error', fetch_redirect_response=False)
        state = self.start()
        self.assertRedirects(self.callback(code='abc'), '/account?login=error', fetch_redirect_response=False)
        # state is single use: the first failed attempt consumed it
        self.callback(state=state, code='abc')
        self.callback(state='žltý kôň', code='abc')  # non-ASCII must not crash compare_digest
        self.exchange.assert_not_called()
        self.assertFalse(User.objects.exists())
        self.assertFalse(self.logged_in())

    def test_state_cannot_be_replayed(self):
        state = self.start()
        self.callback(state=state, code='abc')
        self.client.logout()
        response = self.callback(state=state, code='abc')
        self.assertRedirects(response, '/account?login=error', fetch_redirect_response=False)
        self.assertFalse(self.logged_in())

    def test_access_denied_is_cancelled(self):
        self.start('/about?x=1&login=error')
        response = self.callback(error='access_denied', state='whatever')
        # /about says nothing about it: the account page does, and leads back
        self.assertRedirects(
            response, '/account?next=%2Fabout%3Fx%3D1%26login%3Derror&login=cancelled', fetch_redirect_response=False
        )
        self.start('/cz/marches')
        response = self.callback(error='access_denied', state='whatever')
        self.assertRedirects(response, '/cz/account?next=%2Fcz%2Fmarches&login=cancelled', fetch_redirect_response=False)
        # these pages explain it themselves
        for page in ('/kvk?tab=signups', '/cz/reminders?tab=channel'):
            self.start(page)
            response = self.callback(error='access_denied', state='whatever')
            self.assertRedirects(response, f'{page}&login=cancelled', fetch_redirect_response=False)
        self.exchange.assert_not_called()
        self.start()
        self.assertRedirects(self.callback(error='invalid_scope'), '/account?login=error', fetch_redirect_response=False)

    def test_discord_failure_redirects_with_error(self):
        self.fetch.side_effect = discord_oauth.OAuthError('Discord odpovedal 401')
        with self.assertLogs('accounts.views', 'WARNING') as logs:
            response = self.callback(state=self.start(), code='abc')
        self.assertRedirects(response, '/account?login=error', fetch_redirect_response=False)
        self.assertNotIn('tok', ''.join(logs.output))
        self.assertFalse(User.objects.exists())
        self.assertFalse(self.logged_in())

    def test_open_redirects_fall_back_to_the_account_page(self):
        evil_urls = [
            'https://evil.example',
            '//evil.example',
            '/\\evil.example',
            '///evil.example',
            'javascript:alert(1)',
            'about',  # not a path
        ]
        for evil in evil_urls:
            with self.subTest(evil):
                self.start(evil)
                self.assertEqual(self.client.session['discord_oauth_next'], '/account')
        self.start('/guides/equipment?tab=1')
        self.assertEqual(self.client.session['discord_oauth_next'], '/guides/equipment?tab=1')

    def test_inactive_user_is_not_logged_in(self):
        make_player(is_active=False)
        response = self.callback(state=self.start(), code='abc')
        self.assertRedirects(response, '/account?login=error', fetch_redirect_response=False)
        self.assertFalse(self.logged_in())

    def test_callback_is_throttled_per_ip(self):
        for _ in range(20):
            self.callback(state=self.start(), code='abc')
            self.client.logout()
        self.assertEqual(self.exchange.call_count, 20)
        response = self.callback(state=self.start(), code='abc')
        self.assertRedirects(response, '/account?login=error', fetch_redirect_response=False)
        self.assertEqual(self.exchange.call_count, 20)
        self.assertFalse(self.logged_in())

    @override_settings(REST_FRAMEWORK={**settings.REST_FRAMEWORK, 'NUM_PROXIES': 2})
    def test_throttle_ignores_forwarded_for_sent_by_the_client(self):
        # server: HTTPS proxy appends the visitor, nginx appends the HTTPS proxy; anything the visitor put
        # in front of that must not give them a fresh limit
        def callback(forwarded_for):
            self.client.get(
                '/api/auth/discord/callback/',
                {'state': self.start(), 'code': 'abc'},
                headers={'X-Forwarded-For': forwarded_for},
            )
            self.client.logout()

        for i in range(21):
            callback(f'10.0.0.{i}, 203.0.113.7, 172.18.0.1')
        self.assertEqual(self.exchange.call_count, 20)
        callback('203.0.113.8, 172.18.0.1')  # another visitor has their own limit
        self.assertEqual(self.exchange.call_count, 21)

    def test_error_from_the_url_cannot_forge_log_lines(self):
        self.start()
        with self.assertLogs('accounts.views', 'WARNING') as logs:
            self.callback(error='server_error\nCRITICAL fake entry')
        self.assertNotIn('\n', ''.join(logs.output))


class MeTests(TestCase):
    @override_settings(DISCORD_CLIENT_ID='', DISCORD_CLIENT_SECRET='')
    def test_without_config_only_the_login_without_discord_is_on(self):
        response = self.client.get('/api/auth/me/')
        self.assertEqual(
            response.json(), {'login_enabled': True, 'discord_login': False, 'signup_open': True, 'user': None}
        )
        self.assertIn('csrftoken', response.cookies)
        self.assertIn('no-store', response['Cache-Control'])

    @override_settings(**DISCORD)
    def test_signed_in_player(self):
        player = make_player()
        self.client.force_login(player.user)
        self.assertEqual(
            self.client.get('/api/auth/me/').json(),
            {
                'login_enabled': True,
                'discord_login': True,
                'signup_open': True,
                'user': {
                    'discord_id': '80351110224678912',
                    'local': False,
                    'name': 'Nelly',
                    'avatar_url': 'https://cdn.discordapp.com/embed/avatars/5.png',
                    'ingame_name': '',
                    'lang': 'sk',
                    'power': None,
                    'vip': None,
                    'kill_points': None,
                    'highest_acclaim': None,
                    'stats_updated_at': None,
                    'power_locked': False,
                    'approved': False,
                    'terms_accepted': False,
                    'is_staff': False,
                    'is_superuser': False,
                    'evaluation_settings': False,
                    'evaluation_overview': False,
                    'reviewer': False,
                    'violations': False,
                    'kvk_survey_missing': False,
                },
            },
        )

    def test_account_page_is_not_in_the_sitemap(self):
        self.assertNotIn('account', self.client.get('/sitemap.xml').content.decode())

    @override_settings(**DISCORD)
    def test_admin_without_discord_is_not_a_site_account(self):
        self.client.force_login(User.objects.create_superuser('boss', password='x'))
        self.assertIsNone(self.client.get('/api/auth/me/').json()['user'])


@override_settings(**DISCORD, DEBUG=True)
class TestSessionCommandTests(TestCase):
    def session(self, *args):
        out = io.StringIO()
        call_command('test_session', *args, stdout=out, stderr=io.StringIO())
        return out.getvalue().strip()

    def me(self, key):
        self.client.cookies['sessionid'] = key
        return self.client.get('/api/auth/me/').json()['user']

    def test_signs_in_a_test_player_and_deletes_it(self):
        first = self.session()
        self.assertEqual(self.me(first)['discord_id'], '999000111')
        self.assertFalse(self.me(first)['is_superuser'])

        # again as superuser: the same player, the older session is gone
        second = self.session('--superuser')
        self.assertIsNone(self.me(first))
        self.assertTrue(self.me(second)['is_superuser'])
        self.assertEqual(Player.objects.count(), 1)

        self.session('--delete')
        self.assertIsNone(self.me(second))
        self.assertFalse(User.objects.filter(username='discord_999000111').exists())

    def test_a_player_without_discord(self):
        key = self.session('--local', '--new')
        user = self.me(key)
        self.assertTrue(user['local'])
        self.assertIsNone(user['discord_id'])
        self.assertFalse(user['approved'])
        self.session('--delete')
        self.assertFalse(Player.objects.exists())

    @override_settings(DEBUG=False)
    def test_refused_outside_development(self):
        with self.assertRaises(CommandError):
            self.session()
        self.assertFalse(Player.objects.exists())


class SessionActionTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def sign_in(self, **kwargs):
        player = make_player(**kwargs)
        self.client.force_login(player.user)
        return self.client.get('/api/auth/me/').cookies['csrftoken'].value

    def test_logout_needs_csrf_token(self):
        token = self.sign_in()
        self.assertEqual(self.client.post('/api/auth/logout/').status_code, 403)
        self.assertIn('_auth_user_id', self.client.session)
        self.assertEqual(self.client.post('/api/auth/logout/', HTTP_X_CSRFTOKEN=token).status_code, 204)
        self.assertNotIn('_auth_user_id', self.client.session)
        self.assertIsNone(self.client.get('/api/auth/me/').json()['user'])

    def test_player_deletes_own_account(self):
        token = self.sign_in()
        self.assertEqual(self.client.delete('/api/auth/me/').status_code, 403)  # no CSRF token
        self.assertEqual(self.client.delete('/api/auth/me/', HTTP_X_CSRFTOKEN=token).status_code, 204)
        self.assertFalse(User.objects.exists())
        self.assertFalse(Player.objects.exists())
        self.assertNotIn('_auth_user_id', self.client.session)

    def test_deleting_the_account_forgets_the_admin_history_about_the_player(self):
        token = self.sign_in()
        player = Player.objects.get()
        admin = User.objects.create_superuser('boss', password='x')
        event = KingdomEvent.objects.create(name_sk='MGE', starts_at=timezone.now() + timedelta(days=1))
        reminder = EventReminder.objects.create(player=player, event=event, offsets=[60])
        sent = SentReminder.objects.create(
            player=player, event=event, occurrence=event.starts_at, offset=60, channel='discord'
        )
        violation = Violation.objects.create(player=player, day=timezone.localdate(), reason='MGE')
        notice = MarchNotice.objects.create(player=player, fingerprint='x')
        for obj in (player.user, player, reminder, sent, violation, notice, event):
            LogEntry.objects.log_actions(admin.pk, [obj], CHANGE, change_message='edited')

        self.assertEqual(self.client.delete('/api/auth/me/', HTTP_X_CSRFTOKEN=token).status_code, 204)
        # only the entry about the event (no player data) stays
        self.assertEqual(list(LogEntry.objects.values_list('object_repr', flat=True)), [str(event)])
        self.assertEqual(list(User.objects.values_list('username', flat=True)), ['boss'])
        self.assertFalse(EventReminder.objects.exists())
        self.assertFalse(SentReminder.objects.exists())

    def test_staff_and_superusers_cannot_delete_themselves(self):
        for flags in ({'is_staff': True}, {'is_superuser': True}):
            with self.subTest(**flags):
                User.objects.all().delete()
                token = self.sign_in(**flags)
                self.assertEqual(self.client.delete('/api/auth/me/', HTTP_X_CSRFTOKEN=token).status_code, 403)
                self.assertTrue(Player.objects.exists())

    def test_anonymous_cannot_delete(self):
        token = self.client.get('/api/auth/me/').cookies['csrftoken'].value
        self.assertEqual(self.client.delete('/api/auth/me/', HTTP_X_CSRFTOKEN=token).status_code, 403)


class IngameNameTests(TestCase):
    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def patch(self, data, token=None):
        headers = {'HTTP_X_CSRFTOKEN': token} if token else {}
        return self.client.patch('/api/auth/me/', json.dumps(data), content_type='application/json', **headers)

    def token(self):
        return self.client.get('/api/auth/me/').cookies['csrftoken'].value

    def test_player_saves_the_name_and_can_not_clear_it(self):
        player = make_player()
        self.client.force_login(player.user)
        token = self.token()
        self.assertEqual(self.patch({'ingame_name': 'GetheR'}).status_code, 403)  # no CSRF token
        response = self.patch({'ingame_name': '  GetheR  '}, token)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['ingame_name'], 'GetheR')
        player.refresh_from_db()
        self.assertEqual(player.ingame_name, 'GetheR')
        # required since 11. 10. 2026: it can be changed, not cleared
        self.assertEqual(self.patch({'ingame_name': ''}, token).status_code, 400)
        self.assertEqual(self.patch({'ingame_name': '   '}, token).status_code, 400)
        player.refresh_from_db()
        self.assertEqual(player.ingame_name, 'GetheR')

    def test_the_name_is_one_visible_line(self):
        player = make_player()
        self.client.force_login(player.user)
        token = self.token()
        for typed, saved in (('Nelly\n\nJazyk: SK', 'Nelly Jazyk: SK'), ('\u202eNel\u200bly ', 'Nelly'), ('ᴸᵀStrinkaa', 'ᴸᵀStrinkaa')):
            self.assertEqual(self.patch({'ingame_name': typed}, token).json()['user']['ingame_name'], saved)
        for typed in ('\u200b', '\u202e \u200d'):
            self.assertEqual(self.patch({'ingame_name': typed}, token).status_code, 400)

    def test_the_superadmin_locks_the_players_power(self):
        """Gether 18. 11. 2026: "aby sme to vedeli zastaviť a ľudia si nevedia meniť power" """
        player = make_player()
        PlayerEvaluation.objects.create(player=player, power=Decimal('98.4'))
        self.client.force_login(player.user)
        token = self.token()
        PlayerSettings.objects.update_or_create(pk=1, defaults={'power_locked': True})
        self.assertTrue(self.client.get('/api/auth/me/').json()['user']['power_locked'])
        refused = self.patch({'power': 101.5}, token)
        self.assertEqual(refused.status_code, 400)
        self.assertIn('power_locked', str(refused.json()['power']))
        self.assertEqual(PlayerEvaluation.objects.get(player=player).power, Decimal('98.4'))
        # the same value again and the other numbers still save
        self.assertEqual(self.patch({'power': 98.4, 'vip': 12}, token).status_code, 200)
        PlayerSettings.objects.filter(pk=1).update(power_locked=False)
        self.assertEqual(self.patch({'power': 101.5}, token).status_code, 200)

    def test_name_is_at_most_32_characters(self):
        player = make_player()
        self.client.force_login(player.user)
        response = self.patch({'ingame_name': 'x' * 33}, self.token())
        self.assertEqual(response.status_code, 400)
        self.assertIn('ingame_name', response.json())

    def test_other_fields_are_ignored(self):
        player = make_player()
        self.client.force_login(player.user)
        self.patch({'discord_id': '1', 'username': 'hacker', 'ingame_name': 'Ok'}, self.token())
        player.refresh_from_db()
        self.assertEqual((player.discord_id, player.username, player.ingame_name), ('80351110224678912', 'nelly', 'Ok'))

    def test_anonymous_and_password_admins_are_refused(self):
        self.assertEqual(self.patch({'ingame_name': 'X'}, self.token()).status_code, 403)
        self.client.force_login(User.objects.create_superuser('boss', password='x'))
        self.assertEqual(self.patch({'ingame_name': 'X'}, self.token()).status_code, 403)


class OwnPowerTests(TestCase):
    """The current power on /account is the power of the KvK evaluation (Gether 14. 10. 2026)."""

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)
        self.player = make_player(ingame_name='GetheR')
        self.client.force_login(self.player.user)
        self.csrf = self.client.get('/api/auth/me/').cookies['csrftoken'].value

    def patch(self, data):
        return self.client.patch(
            '/api/auth/me/', json.dumps(data), content_type='application/json', HTTP_X_CSRFTOKEN=self.csrf
        )

    def test_shows_the_power_the_superadmin_wrote_down(self):
        self.assertIsNone(self.client.get('/api/auth/me/').json()['user']['power'])
        PlayerEvaluation.objects.create(player=self.player, power=Decimal('101.5'))
        self.assertEqual(self.client.get('/api/auth/me/').json()['user']['power'], 101.5)

    def test_vip_kill_points_and_highest_acclaim_for_the_overview(self):
        """Gether 10. 11. 2026: the VIP level and the game's numbers on /account, with the day they were written down"""
        res = self.patch({'vip': 18, 'kill_points': 8_800_000_000, 'highest_acclaim': 5_600_000})
        self.assertEqual(res.status_code, 200)
        user = res.json()['user']
        self.assertEqual((user['vip'], user['kill_points'], user['highest_acclaim']), (18, 8_800_000_000, 5_600_000))
        self.assertIsNotNone(user['stats_updated_at'])
        # cleared again
        user = self.patch({'vip': None, 'kill_points': None}).json()['user']
        self.assertEqual((user['vip'], user['kill_points'], user['highest_acclaim']), (None, None, 5_600_000))
        # SVIP is the top level, kept as 20 (Gether 12. 11. 2026); there is no VIP 0
        self.assertEqual(self.patch({'vip': 20}).json()['user']['vip'], 20)
        for bad in ({'vip': 21}, {'vip': 0}, {'vip': -1}, {'vip': 'x'}, {'kill_points': -5}, {'highest_acclaim': 10**14}, {'kill_points': 1.5}):
            self.assertEqual(self.patch(bad).status_code, 400, bad)
        # the name alone leaves the day as it was
        before = Player.objects.get(pk=self.player.pk).stats_updated_at
        self.patch({'ingame_name': 'Gether'})
        self.assertEqual(Player.objects.get(pk=self.player.pk).stats_updated_at, before)

    def test_player_writes_down_and_clears_the_power(self):
        response = self.patch({'power': 98.4})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['user']['power'], 98.4)
        self.assertEqual(PlayerEvaluation.objects.get(player=self.player).power, Decimal('98.4'))
        self.assertEqual(self.patch({'power': None}).json()['user']['power'], None)
        self.assertIsNone(PlayerEvaluation.objects.get(player=self.player).power)

    def test_changes_only_the_power_of_the_evaluation(self):
        PlayerEvaluation.objects.create(player=self.player, power=Decimal('80'), t4=True)
        self.patch({'power': 85})
        record = PlayerEvaluation.objects.get(player=self.player)
        self.assertEqual((record.power, record.t4), (Decimal('85'), True))
        # the name alone leaves the power as it is
        self.patch({'ingame_name': 'Gether'})
        self.assertEqual(PlayerEvaluation.objects.get(player=self.player).power, Decimal('85'))

    def test_writes_are_throttled_per_player(self):
        from django.core.cache import cache

        cache.clear()
        self.addCleanup(cache.clear)
        statuses = [self.patch({'power': 90}).status_code for _ in range(61)]
        self.assertEqual(statuses[:60], [200] * 60)
        self.assertEqual(statuses[60], 429)
        # reading is not limited
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 200)

    def test_refuses_a_power_out_of_range(self):
        for bad in [-1, 10_000, 101.55, 'abc']:
            with self.subTest(bad=bad):
                response = self.patch({'power': bad})
                self.assertEqual(response.status_code, 400)
                self.assertIn('power', response.json())
        self.assertFalse(PlayerEvaluation.objects.exists())


@override_settings(STORAGES=PLAIN_STATIC)
class PlayerAdminTests(TestCase):
    url = '/admin/accounts/player/'

    def setUp(self):
        self.player = make_player()
        self.admin = User.objects.create_superuser('boss', password='x')

    def test_superuser_only_and_search(self):
        self.client.force_login(User.objects.create_user('r4', password='x', is_staff=True))
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_login(self.admin)
        response = self.client.get(self.url, {'q': '80351110224678912'})
        self.assertContains(response, 'Nelly')
        Player.objects.filter(pk=self.player.pk).update(ingame_name='GetheR')
        self.assertContains(self.client.get(self.url, {'q': 'gether'}), 'Nelly')
        self.assertContains(response, 'https://cdn.discordapp.com/embed/avatars/5.png')
        self.assertEqual(self.client.get(f'{self.url}add/').status_code, 403)

    def test_deleting_a_player_removes_the_user(self):
        self.client.force_login(self.admin)
        response = self.client.post(f'{self.url}{self.player.pk}/delete/', {'post': 'yes'})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(list(User.objects.values_list('username', flat=True)), ['boss'])
        # not even the deletion entry with the player's name stays in the admin history
        self.assertFalse(LogEntry.objects.exists())

    def test_bulk_delete_action_removes_the_users_and_their_history(self):
        other = make_player(discord_id='245662824171438090')
        self.client.force_login(self.admin)
        response = self.client.post(
            self.url, {'action': 'delete_selected', '_selected_action': [self.player.pk, other.pk], 'post': 'yes'}
        )
        self.assertEqual(response.status_code, 302)
        self.assertEqual(list(User.objects.values_list('username', flat=True)), ['boss'])
        self.assertFalse(LogEntry.objects.exists())

    def test_approving_here_queues_the_welcome_like_the_hrachi_list(self):
        Player.objects.filter(pk=self.player.pk).update(approved=False)
        self.client.force_login(self.admin)
        url = f'{self.url}{self.player.pk}/change/'
        self.assertEqual(self.client.post(url, {'ingame_name': 'Nelly1035', 'approved': 'on'}).status_code, 302)
        self.player.refresh_from_db()
        self.assertEqual((self.player.approved, self.player.welcome_due), (True, True))
        # saved again (an R4 switch): no second message; the approval taken back cancels the waiting one
        Player.objects.filter(pk=self.player.pk).update(welcome_due=False)
        self.client.post(url, {'ingame_name': 'Nelly1035', 'approved': 'on', 'kvk_reviewer': 'on'})
        self.assertFalse(Player.objects.get(pk=self.player.pk).welcome_due)
        Player.objects.filter(pk=self.player.pk).update(welcome_due=True)
        self.client.post(url, {'ingame_name': 'Nelly1035'})
        self.player.refresh_from_db()
        self.assertEqual((self.player.approved, self.player.welcome_due), (False, False))

    def test_a_name_changed_by_the_player_meanwhile_stays(self):
        bob = self.local_player('Bob')
        self.client.force_login(self.admin)
        url = f'{self.url}{bob.pk}/change/'
        self.assertContains(self.client.get(url), 'name="initial-ingame_name" value="Bob"')
        Player.objects.filter(pk=bob.pk).update(ingame_name='Robo', login='robo')
        page = {'initial-ingame_name': 'Bob', 'ingame_name': 'Bob', 'approved': 'on'}
        self.assertEqual(self.client.post(url, page).status_code, 302)
        bob.refresh_from_db()
        self.assertEqual((bob.ingame_name, bob.login, bob.approved), ('Robo', 'robo', True))
        self.assertEqual(self.client.post(url, {**page, 'ingame_name': 'Bobo'}).status_code, 302)
        bob.refresh_from_db()
        self.assertEqual((bob.ingame_name, bob.login), ('Bobo', 'bobo'))

    def local_player(self, name):
        user = User.objects.create_user(f'local_{name}')
        return Player.objects.create(user=user, ingame_name=name, login=name.casefold(), announced=True)

    def test_the_name_of_a_player_without_discord_is_checked(self):
        """they sign in with it: a taken name was a server error, an empty one locked them out"""
        Player.objects.filter(pk=self.player.pk).update(ingame_name='GetheR')
        bob = self.local_player('Bob')
        self.local_player('Ľubo')
        self.client.force_login(self.admin)
        url = f'{self.url}{bob.pk}/change/'
        for bad in ('ľubo', 'gether', '', 'X'):
            response = self.client.post(url, {'ingame_name': bad})
            self.assertEqual(response.status_code, 200, bad)
            self.assertIn('ingame_name', response.context['adminform'].form.errors, bad)
        bob.refresh_from_db()
        self.assertEqual((bob.ingame_name, bob.login), ('Bob', 'bob'))
        self.assertEqual(self.client.post(url, {'ingame_name': 'Bobo  CZ'}).status_code, 302)
        bob.refresh_from_db()
        self.assertEqual((bob.ingame_name, bob.login), ('Bobo CZ', 'bobo cz'))
        # a Discord player took the same name since: the other switches still save
        Player.objects.filter(pk=self.player.pk).update(ingame_name='Bobo CZ')
        self.assertEqual(self.client.post(url, {'ingame_name': 'Bobo CZ', 'approved': 'on'}).status_code, 302)
        bob.refresh_from_db()
        self.assertTrue(bob.approved)

    def test_a_row_of_a_player_deleted_here_leaves_no_history(self):
        """its entry ("Nelly · 18. 11. 2026") would outlive the account"""
        self.client.force_login(self.admin)
        one, two = (Violation.objects.create(player=self.player, day=timezone.localdate(), reason='MGE') for _ in range(2))
        url = '/admin/accounts/violation/'
        self.assertEqual(self.client.post(f'{url}{one.pk}/delete/', {'post': 'yes'}).status_code, 302)
        self.client.post(url, {'action': 'delete_selected', '_selected_action': [two.pk], 'post': 'yes'})
        self.assertFalse(Violation.objects.exists())
        # a note and an archived hall may name a player as well – removed on request, nothing stays
        event = KingdomEvent.objects.create(name_sk='MGE', starts_at=timezone.now())
        note = EventNote.objects.create(event=event, run_start=event.starts_at, text='Nelly 7 M')
        archive = HallArchive.objects.create(label='KvK 3')
        for name, obj in (('eventnote', note), ('hallarchive', archive)):
            self.assertEqual(self.client.post(f'/admin/accounts/{name}/{obj.pk}/delete/', {'post': 'yes'}).status_code, 302)
        self.assertFalse(EventNote.objects.exists() or HallArchive.objects.exists())
        self.assertFalse(LogEntry.objects.exists())

    def test_deleting_the_user_of_a_player_forgets_the_history_too(self):
        other = make_player(discord_id='245662824171438090')
        plain = User.objects.create_user('r4', password='x')
        self.client.force_login(self.admin)
        url = '/admin/auth/user/'
        self.assertEqual(self.client.post(f'{url}{self.player.user.pk}/delete/', {'post': 'yes'}).status_code, 302)
        self.client.post(url, {'action': 'delete_selected', '_selected_action': [other.user.pk, plain.pk], 'post': 'yes'})
        self.assertEqual(list(User.objects.values_list('username', flat=True)), ['boss'])
        self.assertFalse(Player.objects.exists())
        # a user without a player is not one of the players – logged as usual
        self.assertEqual(list(LogEntry.objects.values_list('object_repr', flat=True)), ['r4'])

    def test_users_list_shows_and_finds_the_in_game_name(self):
        Player.objects.filter(pk=self.player.pk).update(ingame_name='GetheR')
        self.client.force_login(self.admin)
        response = self.client.get('/admin/auth/user/')
        self.assertContains(response, 'GetheR')
        self.assertContains(self.client.get('/admin/auth/user/', {'q': 'gether'}), 'discord_80351110224678912')

class SnapshotPrivacyTests(TransactionTestCase):
    serialized_rollback = True  # starts with the content seeded by migrations, like a real database

    def test_export_contains_no_players(self):
        admin = User.objects.create_superuser('boss', password='x')
        kept = User.objects.create_user('discordX')  # no underscore → not a Discord account
        player = make_player(ingame_name='Zlatovlaska')
        group = Group.objects.create(name='Leaders')
        player.user.groups.add(group)
        kept.groups.add(group)
        # a player without Discord: another kind of username, just as private
        local = User.objects.create_user('local_1a2b', password='x', first_name='Bezdiskordu')
        Player.objects.create(user=local, ingame_name='Bezdiskordu', login='bezdiskordu')
        # about a player, a Discord user, by a Discord user → removed; about discordX → kept
        logged = ((admin, player), (admin, player.user), (player.user, kept), (admin, kept))
        for actor, obj in logged:
            LogEntry.objects.log_actions(user_id=actor.pk, queryset=[obj], action_flag=ADDITION, single_object=True)

        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            path = folder / 'db.sqlite3'
            with override_settings(SNAPSHOT_PATH=path, SNAPSHOT_BASE_PATH=folder / 'base'):
                self.assertTrue(snapshot.export_snapshot())
                conn = sqlite3.connect(path)
                try:
                    count = lambda sql: conn.execute(sql).fetchone()[0]  # noqa: E731
                    self.assertEqual(count('SELECT COUNT(*) FROM accounts_player'), 0)
                    # the group itself is site configuration and stays
                    self.assertEqual(count("SELECT COUNT(*) FROM auth_group WHERE name = 'Leaders'"), 1)
                    self.assertEqual(
                        [r[0] for r in conn.execute('SELECT username FROM auth_user ORDER BY username')],
                        ['boss', 'discordX'],
                    )
                    self.assertEqual(count('SELECT COUNT(*) FROM auth_user_groups'), 1)
                    log = conn.execute('SELECT user_id, object_id FROM django_admin_log').fetchall()
                    self.assertEqual(log, [(admin.pk, str(kept.pk))])
                    dump = '\n'.join(conn.iterdump())
                finally:
                    conn.close()
                self.assertNotIn('80351110224678912', dump)
                self.assertNotIn('Nelly', dump)
                self.assertNotIn('Zlatovlaska', dump)
                self.assertNotIn('Bezdiskordu', dump)

                # another local sign-in does not change the committed file
                make_player('90351110224678912', ingame_name='Popoluska')
                self.assertFalse(snapshot.export_snapshot())

        # the live database keeps its players
        self.assertEqual(Player.objects.count(), 3)


ADMIN_ID = '80351110224678912'


class EnsureSuperuserTests(TestCase):
    ENV = {'DJANGO_SUPERUSER_USERNAME': 'boss', 'DJANGO_SUPERUSER_PASSWORD': 'new-Secret-9'}

    def run_with(self, **settings):
        User.objects.create_superuser('boss', '', 'old-Secret-9')
        self.assertTrue(self.client.login(username='boss', password='old-Secret-9'))
        with mock.patch.dict('os.environ', self.ENV), self.settings(**settings):
            call_command('ensure_superuser', verbosity=0, stdout=io.StringIO())
        signed_in = '_auth_user_id' in self.client.session and self.client.get('/admin/').status_code == 200
        return User.objects.get(username='boss').check_password('new-Secret-9'), signed_in

    def test_a_new_password_in_env_replaces_the_old_one_and_ends_its_sessions(self):
        with mock.patch('accounts.guard.proven', return_value=True):
            self.assertEqual(self.run_with(SUPERUSER_GUARD=True), (True, False))

    def test_development_keeps_the_password_of_the_shared_database(self):
        self.assertEqual(self.run_with(SUPERUSER_GUARD=False)[0], False)


@override_settings(
    **DISCORD,
    SUPERUSER_GUARD=True,
    DISCORD_ADMIN_IDS=[ADMIN_ID],
    SUPERUSER_USERNAME='admin',
    SUPERUSER_PASSWORD='env-pass',
)
class SuperuserGuardTests(TestCase):
    """Admin rights only for the admins from .env, whatever the database says (Gether 12. 10. 2026)."""

    def setUp(self):
        cache.clear()
        for name, value in (('exchange_code', 'tok'), ('fetch_user', dict(PROFILE))):
            patcher = mock.patch.object(discord_oauth, name, return_value=value)
            self.addCleanup(patcher.stop)
            patcher.start()

    def discord_login(self):
        response = self.client.get('/api/auth/discord/login/')
        state = parse_qs(urlsplit(response['Location']).query)['state'][0]
        self.client.get('/api/auth/discord/callback/', {'state': state, 'code': 'abc'})

    def superuser(self) -> bool:
        return self.client.get('/api/auth/me/').json()['user']['is_superuser']

    def test_the_admin_signed_in_with_discord(self):
        self.discord_login()
        self.assertTrue(self.superuser())
        self.assertEqual(self.client.get('/admin/').status_code, 200)
        # the ID taken out of .env: no admin rights from the next request on
        with self.settings(DISCORD_ADMIN_IDS=[]):
            self.assertFalse(self.superuser())

    def test_flags_set_in_the_database_do_not_count(self):
        friend = make_player('42')
        friend.user.is_superuser = friend.user.is_staff = True
        friend.user.save()
        self.client.force_login(friend.user)
        self.assertFalse(self.superuser())
        self.assertEqual(self.client.get('/admin/').status_code, 302)
        self.assertEqual(self.client.get('/api/kvk/reviewers/').status_code, 403)
        # the flags stay in the database – only ignored
        friend.user.refresh_from_db()
        self.assertTrue(friend.user.is_superuser)

    def test_a_session_without_the_discord_proof(self):
        admin = make_player(ADMIN_ID)
        admin.user.is_superuser = admin.user.is_staff = True
        admin.user.save()
        self.client.force_login(admin.user)
        self.assertFalse(self.superuser())

    def test_the_password_admin_only_with_the_password_from_env(self):
        User.objects.create_superuser('admin', password='env-pass')
        self.client.post('/admin/login/', {'username': 'admin', 'password': 'env-pass'})
        self.assertEqual(self.client.get('/admin/').status_code, 200)

        # someone put their own password hash into the database
        self.client.logout()
        admin = User.objects.get(username='admin')
        admin.set_password('friend')
        admin.save()
        self.client.post('/admin/login/', {'username': 'admin', 'password': 'friend'})
        self.assertIn('_auth_user_id', self.client.session)
        self.assertEqual(self.client.get('/admin/').status_code, 302)
        # … and a second superuser of their own
        User.objects.create_superuser('boss', password='x')
        self.client.post('/admin/login/', {'username': 'boss', 'password': 'x'})
        self.assertEqual(self.client.get('/admin/').status_code, 302)


@override_settings(**DISCORD)
class LanguageTests(TestCase):
    """SK/CZ picked on /account: the website opens in it and the bot writes in it (Gether 17. 10. 2026)."""

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_the_player_picks_the_language(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(make_player().user)
        token = client.get('/api/auth/me/').cookies['csrftoken'].value
        self.assertEqual(client.get('/api/auth/me/').json()['user']['lang'], 'sk')
        response = client.patch('/api/auth/me/', {'lang': 'cs'}, content_type='application/json', HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.json()['user']['lang'], 'cs')
        self.assertEqual(Player.objects.get().lang, 'cs')
        response = client.patch('/api/auth/me/', {'lang': 'en'}, content_type='application/json', HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 400)

    def test_a_new_discord_player_gets_the_language_of_the_website(self):
        with mock.patch.object(discord_oauth, 'exchange_code', return_value='tok'), mock.patch.object(
            discord_oauth, 'fetch_user', return_value=dict(PROFILE)
        ):
            response = self.client.get('/api/auth/discord/login/', {'next': '/cz/calendar'})
            state = parse_qs(urlsplit(response['Location']).query)['state'][0]
            self.client.get('/api/auth/discord/callback/', {'state': state, 'code': 'abc'})
            self.assertEqual(Player.objects.get().lang, 'cs')
            # later sign-ins keep the player's own choice
            Player.objects.update(lang='sk')
            response = self.client.get('/api/auth/discord/login/', {'next': '/cz/calendar'})
            state = parse_qs(urlsplit(response['Location']).query)['state'][0]
            self.client.get('/api/auth/discord/callback/', {'state': state, 'code': 'abc'})
        self.assertEqual(Player.objects.get().lang, 'sk')


class VipLevelsMigrationTests(TestCase):
    """VIP 1–19 and SVIP as 20 (Gether 12. 11. 2026): levels written down under the old 0–25 fit in"""

    def test_zero_is_cleared_and_anything_above_19_is_svip(self):
        from importlib import import_module

        from django.apps import apps

        fit_levels = import_module('accounts.migrations.0062_vip_svip').fit_levels
        users = [User.objects.create_user(f'discord_{i}') for i in range(5)]
        levels = [0, 1, 19, 20, 25]
        for i, (user, level) in enumerate(zip(users, levels)):
            Player.objects.create(user=user, discord_id=str(i), username=f'p{i}', vip=level)
        fit_levels(apps, None)
        self.assertEqual(
            list(Player.objects.order_by('discord_id').values_list('vip', flat=True)), [None, 1, 19, 20, 20]
        )
