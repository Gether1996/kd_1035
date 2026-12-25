import json
import time
from datetime import timedelta
from unittest import mock

from django.core.cache import cache
from django.test import Client, TestCase
from django.utils import timezone

from . import forum_views
from .forum_views import cookie_name
from .models import ForumPost, ForumThread
from .test_reminders import make_player


class Forum(TestCase):
    """Nelly and Bob (approved), Eve (waits for approval), the superadmin"""

    def setUp(self):
        cache.clear()
        self.nelly = make_player('1')
        self.bob = make_player('2')
        self.eve = make_player('3', approved=False)
        admin = make_player('4')
        admin.user.is_superuser = True
        admin.user.save()
        self.as_nelly, self.as_bob, self.as_eve, self.as_admin = (
            self.login(p) for p in (self.nelly, self.bob, self.eve, admin)
        )

    def login(self, player):
        client = Client(enforce_csrf_checks=True)
        client.force_login(player.user)
        client.token = client.get('/api/auth/me/').cookies['csrftoken'].value
        return client

    def send(self, client, method, url, data=None):
        # a person had the form open for a few seconds and left the hidden field empty
        data = {'website': '', 'elapsed': 5000, **(data or {})}
        return getattr(client, method)(url, json.dumps(data), content_type='application/json', HTTP_X_CSRFTOKEN=client.token)

    def thread(self, client=None, title='Kto ide na rally?', body='Ahoj'):
        return self.send(client or self.as_nelly, 'post', '/api/forum/', {'title': title, 'body': body})

    def later(self, client, minutes=6):
        """the 5-minute pause of this browser is over"""
        with mock.patch('accounts.forum_views.time.time', return_value=time.time() + minutes * 60):
            return client.get('/api/forum/').json()['wait']

    def test_a_thread_and_a_reply_without_names(self):
        created = self.thread()
        self.assertEqual(created.status_code, 201)
        self.assertTrue(created.json()['mine'])
        tid = created.json()['id']
        reply = self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': '  Ja!  '})
        self.assertEqual(reply.status_code, 201)
        self.assertEqual(reply.json()['alias'], 2)

        data = self.as_bob.get(f'/api/forum/{tid}/').json()
        self.assertEqual([(p['body'], p['alias'], p['mine']) for p in data['posts']], [('Ahoj', 1, False), ('Ja!', 2, True)])
        self.assertFalse(data['thread']['mine'])
        # nothing in the answers or the database tells who wrote it
        text = json.dumps(data) + json.dumps(self.as_bob.get('/api/forum/').json())
        for name in ('nelly', 'Nelly', 'author', 'player', 'user'):
            self.assertNotIn(f'"{name}"', text)
        fields = {f.name for model in (ForumThread, ForumPost) for f in model._meta.get_fields()}
        self.assertFalse(fields & {'author', 'player', 'user'})
        # the only link to a player is a message signed on purpose ("Pod menom", Gether 12. 11. 2026)
        self.assertFalse(ForumPost.objects.filter(signed_by__isnull=False).exists())
        self.assertEqual({p['signed'] for p in data['posts']}, {None})
        # Bob keeps his number in the thread
        with mock.patch('accounts.forum_views.time.time', return_value=time.time() + 360):
            again = self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Znova ja'})
        self.assertEqual(again.json()['alias'], 2)
        listed = self.as_nelly.get('/api/forum/').json()['threads'][0]
        self.assertEqual((listed['posts'], listed['mine']), (3, True))

    def test_a_signed_message_shows_the_name_and_no_number(self):
        """Gether 12. 11. 2026: anonymous by default, "Pod menom" for an approved player signed in"""
        self.nelly.ingame_name = 'Nelly'
        self.nelly.save()
        created = self.send(self.as_nelly, 'post', '/api/forum/', {'title': 'Rally', 'body': 'Ahoj', 'named': True})
        self.assertEqual(created.status_code, 201)
        tid = created.json()['id']
        # Bob anonymous: he is Anonym 1 – the signed message used no number
        reply = self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Ja'})
        self.assertEqual(reply.json()['alias'], 1)
        # Nelly anonymous in the same thread later: a number of her own, nothing ties it to her signed message
        later = time.time() + 360
        with mock.patch('accounts.forum_views.time.time', return_value=later):
            anon = self.send(self.as_nelly, 'post', f'/api/forum/{tid}/', {'body': 'Tajne', 'reply_to': ForumPost.objects.first().pk})
        self.assertEqual(anon.json()['alias'], 2)
        self.assertEqual(anon.json()['reply']['signed']['name'], 'Nelly')
        posts = self.as_bob.get(f'/api/forum/{tid}/').json()['posts']
        self.assertEqual(
            [(p['body'], p['alias'], p['signed'] and p['signed']['name']) for p in posts],
            [('Ahoj', 0, 'Nelly'), ('Ja', 1, None), ('Tajne', 2, None)],
        )
        self.assertEqual(ForumPost.objects.get(body='Tajne').signed_by, None)
        # the avatar's address has the Discord ID: only for a reader signed in – a visitor gets the name alone
        self.assertEqual(posts[0]['signed']['avatar'], self.nelly.avatar_url)
        self.assertEqual(posts[2]['reply']['signed']['avatar'], self.nelly.avatar_url)
        posts = Client().get(f'/api/forum/{tid}/').json()['posts']
        self.assertEqual(posts[0]['signed'], {'name': 'Nelly', 'avatar': ''})
        self.assertEqual(posts[2]['reply']['signed'], {'name': 'Nelly', 'avatar': ''})
        # a deleted account leaves the message without a name – and still without a number
        self.nelly.user.delete()
        first = self.as_bob.get(f'/api/forum/{tid}/').json()['posts'][0]
        self.assertEqual((first['alias'], first['signed']), (0, None))

    def test_only_an_approved_player_signs(self):
        """a visitor or a fresh account waiting for approval cannot sign as someone"""
        refused = self.send(self.as_eve, 'post', '/api/forum/', {'title': 'X', 'body': 'Y', 'named': True})
        self.assertEqual((refused.status_code, refused.json()['detail']), (403, 'named'))
        visitor = Client(enforce_csrf_checks=True)
        visitor.token = visitor.get('/api/auth/me/').cookies['csrftoken'].value
        refused = self.send(visitor, 'post', '/api/forum/', {'title': 'X', 'body': 'Y', 'named': True})
        self.assertEqual(refused.status_code, 403)
        self.assertFalse(ForumThread.objects.exists())

    def test_only_newer_posts_with_after(self):
        tid = self.thread().json()['id']
        first = ForumPost.objects.get().pk
        self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Druhý'})
        posts = self.as_nelly.get(f'/api/forum/{tid}/?after={first}').json()['posts']
        self.assertEqual([p['body'] for p in posts], ['Druhý'])

    def test_open_to_everyone(self):
        """a player waiting for the approval and a visitor who is not signed in read and write too"""
        self.assertEqual(self.thread(self.as_eve).status_code, 201)
        visitor = Client(enforce_csrf_checks=True)
        visitor.token = visitor.get('/api/auth/me/').cookies['csrftoken'].value
        self.assertEqual(len(visitor.get('/api/forum/').json()['threads']), 1)
        created = self.thread(visitor, title='Ahoj', body='Som tu nový')
        self.assertEqual(created.status_code, 201)
        self.assertTrue(created.json()['mine'])
        self.assertEqual(self.send(visitor, 'delete', f"/api/forum/{created.json()['id']}/").status_code, 204)
        # without the CSRF token nothing
        visitor.token = 'x'
        self.assertEqual(self.thread(visitor, title='Bez tokenu').status_code, 403)

    def test_bots_are_kept_out(self):
        bob = lambda **data: self.send(self.as_bob, 'post', '/api/forum/', {'title': 'Lacné gemy', 'body': 'x', **data})
        self.assertEqual(bob(website='https://spam.example').json(), {'detail': 'invalid'})
        self.assertEqual(bob(elapsed=500).json(), {'detail': 'invalid'})
        self.assertEqual(bob(elapsed='5000').json(), {'detail': 'invalid'})
        # no links from a visitor who is not signed in; a player may share one
        visitor = Client(enforce_csrf_checks=True)
        visitor.token = visitor.get('/api/auth/me/').cookies['csrftoken'].value
        for text in ('pozri https://x.y', 'www.gemy.sk', 'discord.gg/abc', 'lacne-gemy.com'):
            self.assertEqual(self.thread(visitor, body=text).json(), {'detail': 'links'}, text)
        self.assertEqual(bob(body='https://rok.lilith.com').status_code, 201)

    def test_a_visitor_edits_no_link_in(self):
        visitor = Client(enforce_csrf_checks=True)
        visitor.token = visitor.get('/api/auth/me/').cookies['csrftoken'].value
        tid = self.thread(visitor).json()['id']
        for url, data in (
            (f'/api/forum/posts/{ForumPost.objects.get().pk}/', {'body': 'pozri https://x.y'}),
            (f'/api/forum/{tid}/', {'title': 'lacne-gemy.com'}),
        ):
            res = self.send(visitor, 'patch', url, data)
            self.assertEqual((res.status_code, res.json()), (400, {'detail': 'links'}), url)

    def test_the_whole_forum_has_a_ceiling(self):
        with mock.patch('accounts.forum_views.BUSY_THREADS', 1):
            self.thread()
            self.assertEqual(self.thread(self.as_bob).json(), {'detail': 'busy'})
        with mock.patch('accounts.forum_views.ForumIpThrottle.rate', '1/hour'):
            cache.clear()
            self.assertEqual(self.thread(self.as_bob).status_code, 201)
            self.assertEqual(self.thread(self.as_eve).json(), {'detail': 'busy'})

    def test_one_message_per_five_minutes(self):
        tid = self.thread().json()['id']
        again = self.send(self.as_nelly, 'post', f'/api/forum/{tid}/', {'body': 'Ešte'})
        self.assertEqual(again.status_code, 429)
        self.assertEqual(again.json()['detail'], 'cooldown')
        self.assertTrue(290 < again.json()['wait'] <= 301)
        self.assertEqual(self.thread(title='Druhé').status_code, 429)
        self.assertGreater(self.as_nelly.get(f'/api/forum/{tid}/').json()['wait'], 0)
        # another player is not held up
        self.assertEqual(self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Ja'}).status_code, 201)
        self.assertEqual(self.later(self.as_nelly), 0)
        with mock.patch('accounts.forum_views.time.time', return_value=time.time() + 360):
            self.assertEqual(self.send(self.as_nelly, 'post', f'/api/forum/{tid}/', {'body': 'Ešte'}).status_code, 201)

    def test_a_message_sent_again_after_a_lost_answer_is_written_once(self):
        def lost(client, url, **data):
            """the server saved it, the browser never got the cookie of the answer"""
            before = client.cookies.copy()
            self.assertEqual(self.send(client, 'post', url, data).status_code, 201)
            client.cookies = before

        key = 'a' * 32
        lost(self.as_nelly, '/api/forum/', title='Rally', body='Ahoj', key=key)
        again = self.send(self.as_nelly, 'post', '/api/forum/', {'title': 'Rally', 'body': 'Ahoj', 'key': key})
        self.assertEqual((again.status_code, again.json()['mine']), (200, True))
        self.assertEqual(ForumThread.objects.count(), 1)
        self.assertGreater(again.json()['wait'], 0)
        url = f'/api/forum/{again.json()["id"]}/'
        # the key finds that very message only: another text or signature never changes what is saved
        lost(self.as_bob, url, body='Idem', named=True, key='b' * 32)
        for other in ({'body': 'Idem'}, {'body': 'Nejdem', 'named': True}):
            self.assertEqual(self.send(self.as_bob, 'post', url, {'key': 'b' * 32, **other}).status_code, 400)
        same = {'body': 'Idem', 'named': True, 'key': 'b' * 32}
        reply = self.send(self.as_bob, 'post', url, same).json()
        self.assertEqual((reply['mine'], reply['signed']['name'], reply['alias'], reply['edited']), (True, 'Nelly', 0, None))
        self.assertEqual(ForumPost.objects.count(), 2)
        # the key of a reply is no key to the thread
        stolen = self.send(self.as_bob, 'post', '/api/forum/', {'title': 'Moje', 'body': 'x', 'key': 'b' * 32})
        self.assertEqual(stolen.status_code, 429)
        # nor does it work for long
        ForumPost.objects.filter(key='b' * 32).update(created_at=timezone.now() - timedelta(hours=1))
        self.assertEqual(self.send(self.as_bob, 'post', url, same).status_code, 400)
        self.assertEqual(self.send(self.as_eve, 'post', url, {'body': 'x', 'key': 'nie'}).status_code, 400)

    def test_the_pause_is_the_browsers_own(self):
        """the time of the last message is only in the browser's cookie – another browser of the same player writes"""
        self.thread()
        other = self.login(self.nelly)
        self.assertEqual(self.thread(other, title='Z mobilu').status_code, 201)
        # a cookie of another account in the same browser counts for nothing
        self.as_bob.cookies[cookie_name()] = self.as_nelly.cookies[cookie_name()].value
        self.assertEqual(self.thread(self.as_bob, title='Bob').status_code, 201)
        # an unsigned cookie claims nothing
        self.as_bob.cookies[cookie_name()] = '{"u": %d, "p": [1, 2, 3], "t": [1]}' % self.nelly.user.pk
        self.assertFalse(any(t['mine'] for t in self.as_bob.get('/api/forum/').json()['threads']))

    def test_signed_out_and_signed_in_each_keep_their_own_messages(self):
        tid = self.thread().json()['id']
        pid = ForumPost.objects.get().pk
        theirs = ForumPost.objects.create(thread_id=tid, alias=2, body='Bob').pk
        del self.as_nelly.cookies['sessionid']
        self.assertFalse(self.as_nelly.get(f'/api/forum/{tid}/').json()['thread']['mine'])
        # one heart as a visitor
        liked = self.send(self.as_nelly, 'post', f'/api/forum/posts/{theirs}/like/', {'liked': True})
        self.assertEqual(liked.status_code, 200)
        self.assertNotIn(cookie_name(), liked.cookies)
        self.assertIn(cookie_name(visitor=True), liked.cookies)
        self.as_nelly.force_login(self.nelly.user)
        self.as_nelly.token = self.as_nelly.get('/api/auth/me/').cookies['csrftoken'].value
        thread = self.as_nelly.get(f'/api/forum/{tid}/').json()
        self.assertTrue(thread['thread']['mine'])
        self.assertGreater(thread['wait'], 0)
        self.assertEqual(self.send(self.as_nelly, 'patch', f'/api/forum/posts/{pid}/', {'body': 'Nové'}).status_code, 200)
        del self.as_nelly.cookies['sessionid']
        posts = {p['id']: p['liked'] for p in self.as_nelly.get(f'/api/forum/{tid}/').json()['posts']}
        self.assertTrue(posts[theirs])

    def test_a_visitors_cookie_from_before_the_split_still_counts(self):
        visitor = Client(enforce_csrf_checks=True)
        visitor.token = visitor.get('/api/auth/me/').cookies['csrftoken'].value
        self.thread(visitor)
        visitor.cookies[cookie_name()] = visitor.cookies.pop(cookie_name(visitor=True)).value
        self.assertTrue(visitor.get('/api/forum/').json()['threads'][0]['mine'])

    def test_the_superadmin_writes_without_a_pause(self):
        tid = self.thread(self.as_admin).json()['id']
        self.assertEqual(self.send(self.as_admin, 'post', f'/api/forum/{tid}/', {'body': 'A'}).status_code, 201)

    def test_empty_or_long_texts_are_refused(self):
        self.assertEqual(self.thread(title='  ').status_code, 400)
        self.assertEqual(self.thread(body='x' * 1001).status_code, 400)
        self.assertFalse(ForumThread.objects.exists())

    def test_deleting_posts(self):
        tid = self.thread().json()['id']
        self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Bob'})
        bobs = ForumPost.objects.get(body='Bob').pk
        self.assertEqual(self.send(self.as_nelly, 'delete', f'/api/forum/posts/{bobs}/').status_code, 403)
        deleted = self.send(self.as_bob, 'delete', f'/api/forum/posts/{bobs}/')
        self.assertEqual(deleted.json(), {'thread_deleted': False})
        # the last message goes – the thread goes with it
        nellys = ForumPost.objects.get().pk
        self.assertEqual(self.send(self.as_admin, 'delete', f'/api/forum/posts/{nellys}/').json(), {'thread_deleted': True})
        self.assertFalse(ForumThread.objects.exists())

    def test_a_deleted_last_message_moves_the_thread_back(self):
        tid = self.thread().json()['id']
        first = ForumPost.objects.get()
        ForumPost.objects.filter(pk=first.pk).update(created_at=timezone.now() - timedelta(days=2))
        self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Bob'})
        self.send(self.as_bob, 'delete', f"/api/forum/posts/{ForumPost.objects.get(body='Bob').pk}/")
        first.refresh_from_db()
        self.assertEqual(ForumThread.objects.get().last_post_at, first.created_at)

    def test_only_the_author_or_the_superadmin_deletes_a_thread(self):
        tid = self.thread().json()['id']
        self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Bob'})
        self.assertEqual(self.send(self.as_bob, 'delete', f'/api/forum/{tid}/').status_code, 403)
        self.assertEqual(self.send(self.as_eve, 'delete', f'/api/forum/{tid}/').status_code, 403)
        self.assertEqual(self.send(self.as_nelly, 'delete', f'/api/forum/{tid}/').status_code, 204)

    def test_another_browser_cannot_delete_my_posts(self):
        tid = self.thread().json()['id']
        mine = ForumPost.objects.get().pk
        other = self.login(self.nelly)
        self.assertEqual(self.send(other, 'delete', f'/api/forum/posts/{mine}/').status_code, 403)
        self.assertEqual(self.send(other, 'delete', f'/api/forum/{tid}/').status_code, 403)
        self.assertFalse(other.get(f'/api/forum/{tid}/').json()['posts'][0]['mine'])

    def test_a_deleted_account_leaves_the_posts(self):
        """nothing links them to the account"""
        self.thread()
        self.nelly.delete_account()
        self.assertEqual(ForumPost.objects.count(), 1)

    def test_authors_edit(self):
        tid = self.thread().json()['id']
        first = ForumPost.objects.get().pk
        seen = self.as_bob.get(f'/api/forum/{tid}/').json()['now']
        self.assertEqual(self.send(self.as_bob, 'patch', f'/api/forum/posts/{first}/', {'body': 'Bob'}).status_code, 403)
        self.assertEqual(self.send(self.as_bob, 'patch', f'/api/forum/{tid}/', {'title': 'Bob'}).status_code, 403)
        edited = self.send(self.as_nelly, 'patch', f'/api/forum/posts/{first}/', {'body': ' Ahoj všetci '})
        self.assertEqual((edited.json()['body'], edited.json()['edited'] is not None), ('Ahoj všetci', True))
        renamed = self.send(self.as_nelly, 'patch', f'/api/forum/{tid}/', {'title': 'Rally o 21:00'})
        self.assertEqual(renamed.json()['title'], 'Rally o 21:00')
        # the open room gets the edit at its next question
        polled = self.as_bob.get(f'/api/forum/{tid}/?after={first}&since={seen}').json()
        self.assertEqual(([p['body'] for p in polled['edited']], polled['posts']), (['Ahoj všetci'], []))
        self.assertEqual(self.send(self.as_nelly, 'patch', f'/api/forum/posts/{first}/', {'body': ' '}).status_code, 400)

    def test_a_signed_message_needs_the_approval_for_a_new_text_too(self):
        self.send(self.as_nelly, 'post', '/api/forum/', {'title': 'Rally', 'body': 'Ahoj', 'named': True})
        first = ForumPost.objects.get().pk
        edit = lambda body: self.send(self.as_nelly, 'patch', f'/api/forum/posts/{first}/', {'body': body})
        self.assertEqual(edit('Dnes').status_code, 200)
        type(self.nelly).objects.filter(pk=self.nelly.pk).update(approved=False)
        self.assertEqual((edit('Zajtra').status_code, edit('Zajtra').json()), (403, {'detail': 'named'}))
        # taking it back stays possible
        self.assertEqual(self.send(self.as_nelly, 'delete', f'/api/forum/posts/{first}/').status_code, 200)

    def test_edits_have_a_limit_reading_and_the_superadmin_do_not(self):
        tid = self.thread().json()['id']
        first = ForumPost.objects.get().pk
        with mock.patch.object(forum_views.EditThrottle, 'rate', '2/hour'):
            edit = lambda client: self.send(client, 'patch', f'/api/forum/posts/{first}/', {'body': 'Text'}).status_code
            self.assertEqual([edit(self.as_nelly) for _ in range(3)], [200, 200, 429])
            self.assertEqual(self.send(self.as_nelly, 'delete', f'/api/forum/posts/{first}/').status_code, 429)
            self.assertEqual(self.as_nelly.get(f'/api/forum/{tid}/').status_code, 200)
            self.assertEqual(self.send(self.as_admin, 'delete', f'/api/forum/{tid}/').status_code, 204)

    def test_the_edited_messages_of_one_answer_are_limited(self):
        tid = self.thread().json()['id']
        now = timezone.now()
        ForumPost.objects.bulk_create(
            ForumPost(thread_id=tid, alias=1, body=str(i), edited_at=now + timedelta(seconds=i)) for i in range(5)
        )
        with mock.patch.object(forum_views, 'MAX_POSTS', 3):
            answer = self.as_bob.get(f'/api/forum/{tid}/?after=999999999&since=2000-01-01T00:00:00Z').json()
        # the newest edits; one of a message the room does not have yet comes with it, not twice
        self.assertEqual({p['body'] for p in answer['edited']}, {'2', '3', '4'})
        seen = ForumPost.objects.get(body='3').pk
        answer = self.as_bob.get(f'/api/forum/{tid}/?after={seen}&since=2000-01-01T00:00:00Z').json()
        self.assertEqual([p['body'] for p in answer['posts']], ['4'])
        self.assertNotIn('4', {p['body'] for p in answer['edited']})

    def test_likes(self):
        tid = self.thread().json()['id']
        first = ForumPost.objects.get().pk
        like = lambda client, liked: self.send(client, 'post', f'/api/forum/posts/{first}/like/', {'liked': liked})
        self.assertEqual(like(self.as_nelly, True).json(), {'detail': 'own'})
        self.assertEqual(like(self.as_bob, True).json(), {'likes': 1, 'liked': True})
        # the same browser once only
        self.assertEqual(like(self.as_bob, True).json(), {'likes': 1, 'liked': True})
        self.assertEqual(like(self.as_eve, True).json()['likes'], 2)
        post = self.as_bob.get(f'/api/forum/{tid}/').json()['posts'][0]
        self.assertEqual((post['likes'], post['liked']), (2, True))
        self.assertEqual(self.as_nelly.get(f'/api/forum/{tid}/?after={first}').json()['likes'], {str(first): 2})
        self.assertEqual(like(self.as_bob, False).json(), {'likes': 1, 'liked': False})

    def test_replies(self):
        tid = self.thread(body='Kto ide?').json()['id']
        first = ForumPost.objects.get().pk
        reply = self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Ja', 'reply_to': first}).json()
        self.assertEqual(reply['reply'], {'id': first, 'alias': 1, 'signed': None, 'mine': False, 'body': 'Kto ide?'})
        # a message of another thread is no answer
        other = self.thread(self.as_eve, title='Iné').json()['id']
        stray = self.send(self.as_admin, 'post', f'/api/forum/{other}/', {'body': 'X', 'reply_to': first}).json()
        self.assertIsNone(stray['reply'])
        # the answered message goes – the reply stays without the quote
        self.send(self.as_nelly, 'delete', f'/api/forum/posts/{first}/')
        self.assertIsNone(self.as_bob.get(f'/api/forum/{tid}/').json()['posts'][0]['reply'])

    def test_the_list_shows_the_last_message_and_pinned_threads_first(self):
        old = self.thread(title='Pravidlá', body='Buďte slušní.').json()['id']
        self.thread(self.as_bob, title='Rally', body='x' * 200)
        listed = self.as_eve.get('/api/forum/').json()['threads']
        self.assertEqual([t['title'] for t in listed], ['Rally', 'Pravidlá'])
        self.assertEqual((len(listed[0]['last']), listed[1]['last']), (90, 'Buďte slušní.'))
        self.assertEqual(self.send(self.as_nelly, 'patch', f'/api/forum/{old}/', {'pinned': True}).status_code, 403)
        # a body that is no object is no error 500
        raw = {'content_type': 'application/json', 'HTTP_X_CSRFTOKEN': self.as_admin.token}
        self.assertEqual(self.as_admin.patch(f'/api/forum/{old}/', '["pinned"]', **raw).status_code, 403)
        self.assertTrue(self.send(self.as_admin, 'patch', f'/api/forum/{old}/', {'pinned': True}).json()['pinned'])
        self.assertEqual([t['title'] for t in self.as_eve.get('/api/forum/').json()['threads']], ['Pravidlá', 'Rally'])

    def test_the_open_room_learns_of_deleted_messages(self):
        """every message of the window comes with its hearts – one missing there was deleted"""
        tid = self.thread().json()['id']
        self.send(self.as_bob, 'post', f'/api/forum/{tid}/', {'body': 'Bob'})
        first, bobs = ForumPost.objects.values_list('pk', flat=True)
        self.send(self.as_bob, 'delete', f'/api/forum/posts/{bobs}/')
        polled = self.as_nelly.get(f'/api/forum/{tid}/?after={bobs}').json()
        self.assertEqual((polled['likes'], polled['window']), ({str(first): 0}, 0))

    def test_the_brief_list_of_the_account_menu(self):
        tid = self.thread().json()['id']
        brief = self.as_nelly.get('/api/forum/?brief=1').json()['threads']
        self.assertEqual([(t['id'], t['mine'], set(t)) for t in brief], [(tid, True, {'id', 'last_post_at', 'mine'})])

