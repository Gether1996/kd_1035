"""Requests a page never sends, found by fuzzing the whole API (round of 23. 12. 2026): a refusal, never a 500 and
never something stored that takes a page down."""

import io
import json
from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from PIL import Image

from kingdom.models import KingdomEvent

from .models import EvaluationSettings, EventNote, ForumPost, ForumThread, HallEntry, KvkSignup, March, ViolationSettings
from .test_reminders import make_player


@override_settings(SUPERUSER_GUARD=False)
class RobustApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_superuser('boss', password='x')
        self.player = make_player('42')
        self.event = KingdomEvent.objects.create(name_sk='Test', starts_at=timezone.now(), repeat_days=7)

    def send(self, user, method, url, data=None):
        client = Client(raise_request_exception=False)
        client.force_login(user)
        return client.generic(method, url, json.dumps(data), content_type='application/json')

    def test_a_write_reads_the_row_only_after_it_has_the_lock(self):
        """a PATCH that read a march before another tab deleted it saved it back"""
        march = March.objects.create(player=self.player, position=1, kind='cavalry', primary='Attila')
        signup = KvkSignup.objects.create(player=self.player, role='rally', slot=1, kind='cavalry', primary='Attila')
        note = EventNote.objects.create(event=self.event, text='a', author=self.admin)
        thread = ForumThread.objects.create(title='T', last_post_at=timezone.now())
        post = ForumPost.objects.create(thread=thread, alias=1, body='a')
        other = ForumThread.objects.create(title='U', last_post_at=timezone.now())
        me, boss = self.player.user, self.admin
        for user, method, url, data, table in (
            (me, 'PATCH', f'/api/me/marches/{march.pk}/', {'attack': 7}, 'accounts_march'),
            (me, 'PATCH', '/api/kvk/signup/', {'role': 'rally', 'slot': 1, 'id': signup.pk, 'attack': 7}, 'accounts_kvksignup'),
            (boss, 'PATCH', f'/api/events/manage/{self.event.pk}/', {'duration_minutes': 60}, 'kingdom_kingdomevent'),
            (boss, 'PATCH', f'/api/events/manage/notes/{note.pk}/', {'text': 'b'}, 'accounts_eventnote'),
            (boss, 'DELETE', f'/api/forum/posts/{post.pk}/', None, 'accounts_forumpost'),
            (boss, 'DELETE', f'/api/forum/{other.pk}/', None, 'accounts_forumthread'),
            (me, 'DELETE', f'/api/me/marches/{march.pk}/', None, 'accounts_march'),
        ):
            with self.subTest(url=url, method=method), CaptureQueriesContext(connection) as queries:
                self.assertLess(self.send(user, method, url, data).status_code, 300)
            sql = [q['sql'] for q in queries]
            started = next(i for i, q in enumerate(sql) if q.startswith('SAVEPOINT'))
            self.assertLess(started, next(i for i, q in enumerate(sql) if f'FROM "{table}"' in q))

    def test_a_cycle_past_the_calendar_is_refused_and_nothing_is_saved(self):
        before = KingdomEvent.objects.count()
        body = {'name_sk': 'X', 'starts_at': '2026-12-24T10:00:00Z', 'repeat_days': 4_000_000}
        answer = self.send(self.admin, 'POST', '/api/events/manage/', body)
        self.assertEqual((answer.status_code, list(answer.json())), (400, ['repeat_days']))
        self.assertEqual(self.send(self.admin, 'PATCH', f'/api/events/manage/{self.event.pk}/', {'repeat_days': 2**31}).status_code, 400)
        self.assertEqual(KingdomEvent.objects.count(), before)
        self.assertEqual(self.client.get('/api/events/').status_code, 200)

    def test_a_time_in_the_year_one_without_a_zone(self):
        year_one = '0001-01-01T00:00:00'
        for user, method, url, data in (
            (self.player.user, 'POST', '/api/me/alarms/', {'target': year_one}),
            (self.admin, 'PATCH', f'/api/events/manage/{self.event.pk}/', {'starts_at': year_one}),
            (self.admin, 'POST', f'/api/events/manage/{self.event.pk}/notes/', {'text': 'a', 'run_start': year_one}),
        ):
            with self.subTest(url=url):
                self.assertEqual(self.send(user, method, url, data).status_code, 400)

    def test_an_empty_body_does_not_erase_the_evaluation_variables(self):
        row = EvaluationSettings.load()
        row.data = {'a': 1}
        row.save()
        for body in ({}, [], 'x'):
            self.assertEqual(self.send(self.admin, 'PUT', '/api/evaluation/settings/', body).status_code, 400)
        self.assertEqual(EvaluationSettings.load().data, {'a': 1})

    def test_the_admin_refuses_strikes_the_page_cannot_count(self):
        rules = ViolationSettings.load()
        client = Client(raise_request_exception=False)
        client.force_login(self.admin)
        url = f'/admin/accounts/violationsettings/{rules.pk}/change/'
        right = [{'name': 'Strike 1', 'penalty': '', 'days': 7}]
        for levels, saved in (([1], False), ('x', False), ([], False), ([{'name': 'a', 'days': 99999999}], False), (right, True)):
            with self.subTest(levels=levels):
                form = {'reset_days': 14, 'keep_days': 180, 'description': '', 'levels': json.dumps(levels)}
                self.assertEqual(client.post(url, form).status_code, 302 if saved else 200)
                self.assertEqual(self.send(self.player.user, 'GET', '/api/violations/board/').status_code, 200)
        # kept for a shorter time than the strike holds: it would end early (the API refuses it too)
        form = {'reset_days': 60, 'keep_days': 30, 'description': '', 'levels': json.dumps(right)}
        self.assertEqual(client.post(url, form).status_code, 200)
        self.assertEqual(ViolationSettings.load().levels, right)
        self.assertEqual(ViolationSettings.load().keep_days, 180)

    def test_the_hall_refuses_a_damaged_photo_and_a_far_week(self):
        HallEntry.objects.create(category='kp', place=1, name='Nelly')
        client = Client(raise_request_exception=False)
        client.force_login(self.admin)
        picture = io.BytesIO()
        Image.new('RGB', (4, 4)).save(picture, 'PNG')
        for error in (ValueError, RuntimeError, SyntaxError):
            with mock.patch('accounts.hall.ImageOps.exif_transpose', side_effect=error):
                photo = SimpleUploadedFile('a.png', picture.getvalue())
                answer = client.post('/api/hall/kp/1/photo/', {'photo': photo})
            self.assertEqual((answer.status_code, answer.json()), (400, {'photo': 'invalid'}))
        for week in ({'week_from': '9999-12-27', 'week_to': '9999-12-31'}, {'week_from': '9999-12-20', 'week_to': '9999-12-26'}):
            self.assertEqual(self.send(self.admin, 'PUT', '/api/hall/forts/week/', week).status_code, 400)
