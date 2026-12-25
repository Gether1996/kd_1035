import io
import os
import shutil
import tempfile
import time
from datetime import timedelta
from importlib import import_module
from pathlib import Path
from unittest import mock

from django.apps import apps
from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from PIL import Image

from . import cleanup, discord_bot, newcomers, private_images
from .models import MAX_MARCHES, TERMS_VERSION, KvkSignup, March, Player, PlayerSettings
from .newcomers import NAME_GRACE, announce_new_players, send_welcomes
from .reminder_views import iso
from .reminders import DiscordPaused
from .test_reminders import make_player


# the required armament bonuses and inscriptions of a new march
STATS = {'attack': 10, 'defense': 9, 'health': 8, 'white': 3, 'blue': 2, 'gold': 1}


def picture(fmt='JPEG', size=(1200, 2600), exif=True) -> SimpleUploadedFile:
    buffer = io.BytesIO()
    image = Image.new('RGB', size, (200, 160, 40))
    extra = {}
    if exif:
        data = Image.Exif()
        data[0x010F] = 'PhoneMaker'  # Make
        data[0x8825] = {2: (48.0, 8.0, 0.0)}  # GPS
        extra['exif'] = data.tobytes()
    image.save(buffer, fmt, **extra)
    return SimpleUploadedFile(f'shot.{fmt.lower()}', buffer.getvalue(), content_type=f'image/{fmt.lower()}')


class KvkTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.media = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        override = override_settings(PRIVATE_MEDIA_ROOT=self.media)
        override.enable()
        self.addCleanup(override.disable)
        self.player = make_player()
        self.client = self.login(self.player.user)

    def login(self, user):
        client = Client(enforce_csrf_checks=True)
        client.force_login(user)
        client.token = client.get('/api/auth/me/').cookies['csrftoken'].value
        return client

    def call(self, method, url, data=None, client=None, **extra):
        client = client or self.client
        if method == 'post_file':
            return client.post(url, data, HTTP_X_CSRFTOKEN=client.token)
        import json

        body = json.dumps(data) if data is not None else ''
        return getattr(client, method)(url, body, content_type='application/json', HTTP_X_CSRFTOKEN=client.token, **extra)

    def sign_up(self, client=None, **data):
        body = {
            'ingame_name': 'Nelly',
            'role': 'rally',
            'kind': 'cavalry',
            'primary': 'Attila',
            'budget': 'to100',
            'online': ['evenings'],
            **data,
        }
        return self.call('put', '/api/kvk/signup/', body, client)



class SignupTests(KvkTestCase):
    def test_state_signup_and_withdraw(self):
        state = self.client.get('/api/kvk/').json()
        # no heading any more (Gether 20. 10. 2026: the Nastavenia tab of /kvk is gone)
        self.assertNotIn('title_sk', state)
        self.assertEqual(state['signups'], [])
        self.assertFalse(state['reviewer'])

        res = self.sign_up(note=' prvý rally ')
        self.assertEqual(res.status_code, 200, res.content)
        self.player.refresh_from_db()
        self.assertEqual(self.player.ingame_name, 'Nelly')
        self.assertEqual(res.json()['note'], 'prvý rally')
        self.assertNotIn('images', res.json())
        # a second PUT of the same role changes it
        self.sign_up(secondary='Takeda Shingen')
        self.assertEqual(KvkSignup.objects.get().secondary, 'Takeda Shingen')

        self.assertEqual(self.call('delete', '/api/kvk/signup/').status_code, 400)
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=rally').status_code, 204)
        self.assertFalse(KvkSignup.objects.exists())

    def test_rally_and_garrison_are_two_sign_ups_with_their_own_army(self):
        self.sign_up(primary='Attila')
        self.sign_up(role='garrison', primary='Takeda Shingen', note='mesto')
        signups = self.client.get('/api/kvk/').json()['signups']
        self.assertEqual([(s['role'], s['slot'], s['primary']) for s in signups], [('rally', 1, 'Attila'), ('garrison', 1, 'Takeda Shingen')])
        # withdrawing the garrison keeps the rally
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=garrison').status_code, 204)
        self.assertEqual(list(KvkSignup.objects.values_list('role', flat=True)), ['rally'])

    def test_two_sign_ups_per_role(self):
        """Gether 22. 10. 2026: "2x rally a 2x garrison" – a second one next to the first, never a third."""
        self.assertEqual(self.sign_up(slot=2).json(), {'slot': 'first'})  # not without the first
        for slot in (0, 3, 'x', True):
            self.assertEqual(self.sign_up(slot=slot).status_code, 400, slot)
        self.sign_up(primary='Attila')
        res = self.sign_up(slot=2, primary='Takeda Shingen')
        self.assertEqual((res.status_code, res.json()['slot']), (200, 2))
        self.sign_up(role='garrison', primary='Attila')
        # rally before garrison, the first before the second
        signups = self.client.get('/api/kvk/').json()['signups']
        self.assertEqual([(s['role'], s['slot'], s['primary']) for s in signups], [
            ('rally', 1, 'Attila'), ('rally', 2, 'Takeda Shingen'), ('garrison', 1, 'Attila'),
        ])
        # the second one's own build
        res = self.call('patch', '/api/kvk/signup/', {'role': 'rally', 'slot': 2, **STATS, 'attack': 9})
        self.assertEqual((res.status_code, res.json()['attack']), (200, 9))
        self.assertIsNone(KvkSignup.objects.get(role='rally', slot=1).attack)
        self.assertEqual(self.call('patch', '/api/kvk/signup/', {'role': 'garrison', 'slot': 2, **STATS}).status_code, 404)
        # the reviewers see each, the Hráči list counts the role once
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        rows = self.login(reviewer.user).get('/api/kvk/signups/').json()['signups']
        self.assertEqual([(s['role'], s['slot']) for s in rows], [('rally', 1), ('rally', 2), ('garrison', 1)])
        # withdrawing the first rally: the second one is the first now
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=rally&slot=1').status_code, 204)
        self.assertEqual(
            list(KvkSignup.objects.filter(role='rally').values_list('slot', 'primary')), [(1, 'Takeda Shingen')]
        )
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=rally&slot=5').status_code, 400)

    def test_withdrawing_twice_never_takes_the_second_sign_up(self):
        """A double click (or an older tab): the second request names the sign-up already gone, not the one that moved up."""
        first = self.sign_up(primary='Attila').json()['id']
        self.sign_up(slot=2, primary='Takeda Shingen')
        url = f'/api/kvk/signup/?role=rally&slot=1&id={first}'
        self.assertEqual([self.call('delete', url).status_code for _ in range(2)], [204, 204])
        self.assertEqual(list(KvkSignup.objects.values_list('slot', 'primary')), [(1, 'Takeda Shingen')])
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=rally&slot=1&id=x').status_code, 400)
        # nobody else's
        other = KvkSignup.objects.create(player=make_player('44'), role='rally', kind='cavalry', primary='Attila')
        self.call('delete', f'/api/kvk/signup/?role=rally&slot=1&id={other.pk}')
        self.assertTrue(KvkSignup.objects.filter(pk=other.pk).exists())

    def test_the_second_moves_up_whoever_withdraws_the_first(self):
        admin_player = make_player('245662824171438090')
        admin_player.user.is_superuser = True
        admin_player.user.save()
        first = self.sign_up(primary='Attila').json()['id']
        self.sign_up(slot=2, primary='Takeda Shingen')
        self.sign_up(role='garrison', primary='Attila')
        res = self.call('delete', f'/api/kvk/signups/{first}/', client=self.login(admin_player.user))
        self.assertEqual(res.status_code, 204)
        # the player's form shows a second one only next to a first
        self.assertEqual(
            [(s['role'], s['slot'], s['primary']) for s in self.client.get('/api/kvk/').json()['signups']],
            [('rally', 1, 'Takeda Shingen'), ('garrison', 1, 'Attila')],
        )

    def test_an_old_page_does_not_write_over_the_sign_up_that_moved_up(self):
        first = self.sign_up(primary='Attila').json()['id']
        second = self.sign_up(slot=2, primary='Takeda Shingen').json()['id']
        KvkSignup.objects.get(pk=first).delete()
        self.assertEqual(self.sign_up(primary='Zhuge Liang', id=first).status_code, 409)
        res = self.call('patch', '/api/kvk/signup/', {'role': 'rally', 'slot': 1, 'attack': 5, 'id': first})
        self.assertEqual((res.status_code, res.json()), (409, {'detail': 'moved'}))
        # its old card in the second place: not signed up twice
        self.assertEqual(self.sign_up(slot=2, primary='Takeda Shingen', id=second).status_code, 409)
        res = self.call('patch', '/api/kvk/signup/', {'role': 'rally', 'slot': 2, 'attack': 5, 'id': second})
        self.assertEqual(res.status_code, 409)
        self.assertEqual(KvkSignup.objects.get().primary, 'Takeda Shingen')
        self.assertEqual(self.sign_up(primary='Zhuge Liang', id=second).status_code, 200)
        # withdrawn without a second one: saving the open form signs up again, as before
        KvkSignup.objects.all().delete()
        self.assertEqual(self.sign_up(primary='Attila', id=second).status_code, 200)

    def test_a_new_form_does_not_write_over_a_sign_up_from_another_device(self):
        self.assertEqual(self.sign_up(id=None).status_code, 200)
        res = self.sign_up(id=None, primary='Takeda Shingen')
        self.assertEqual((res.status_code, res.json()), (409, {'detail': 'moved'}))
        self.assertNotEqual(KvkSignup.objects.get().primary, 'Takeda Shingen')
        # a page opened before the id was sent
        self.assertEqual(self.sign_up(primary='Takeda Shingen').status_code, 200)

    def test_the_migration_moves_up_a_second_left_alone(self):
        alone = KvkSignup.objects.create(player=self.player, role='rally', slot=2, primary='Attila')
        pair = [KvkSignup.objects.create(player=self.player, role='garrison', slot=slot) for slot in (1, 2)]
        import_module('accounts.migrations.0071_second_signup_moves_up').move_up(apps, None)
        self.assertEqual([KvkSignup.objects.get(pk=s.pk).slot for s in (alone, *pair)], [1, 1, 2])

    def test_filled_in_like_a_march(self):
        # the form: troops, commanders with their skills, note (Gether 12. 10. 2026: exactly like a march)
        res = self.sign_up(secondary='Takeda Shingen', primary_skills='5111', gold=3)
        self.assertEqual(res.status_code, 200, res.content)
        data = res.json()
        self.assertEqual((data['secondary'], data['primary_skills'], data['secondary_skills']), ('Takeda Shingen', '5111', '5555'))
        # counts are never typed: a new sign-up starts at 0
        self.assertEqual((data['attack'], data['gold'], data['gear'], data['inscriptions']), (None, 0, {}, []))
        self.assertEqual(self.sign_up(primary='').json()['primary'], ['required'])
        self.assertEqual(self.sign_up(primary='Nobody').json()['primary'], ['unknown'])
        self.assertEqual(self.sign_up(primary_skills='6111').status_code, 400)

        # then its build with the armament bonuses, like the build editor of a march
        build = {'role': 'rally', 'gear': {'weapon': {'item': 'sacred-dominion', 'crit': True}}, 'formation': 'delta'}
        self.assertEqual(self.call('patch', '/api/kvk/signup/', build).json()['attack'], ['required'])
        res = self.call('patch', '/api/kvk/signup/', {**build, 'inscriptions': ['delta-scroll-thrasher'], **STATS, 'attack': 12.5})
        self.assertEqual(res.status_code, 200, res.content)
        data = res.json()
        self.assertEqual((data['attack'], data['damage'], data['gold'], data['formation']), (12.5, 0, 1, 'delta'))
        self.assertEqual(data['gear']['weapon'], {'item': 'sacred-dominion', 'crit': True, 'iconic': 0})
        self.assertEqual(self.call('patch', '/api/kvk/signup/', {'role': 'rally', 'formation': 'pincer'}).status_code, 400)
        # the form again keeps the build
        self.sign_up(note='zmena')
        saved = KvkSignup.objects.get()
        self.assertEqual((saved.formation, saved.gold, saved.note), ('delta', 1, 'zmena'))
        # a build needs the sign-up
        self.assertEqual(self.call('patch', '/api/kvk/signup/', {'role': 'garrison', **STATS}).status_code, 404)
        # no screenshots any more
        self.assertEqual(self.call('post_file', '/api/kvk/signup/images/', {'role': 'rally', 'kind': 'equipment'}).status_code, 404)

    def test_needs_a_role_and_a_name(self):
        self.assertEqual(self.sign_up(role='').status_code, 400)
        self.assertEqual(self.sign_up(role='both').status_code, 400)
        # cavalry, infantry or archers – no other march type
        self.assertEqual(self.sign_up(kind='').status_code, 400)
        self.assertEqual(self.sign_up(kind='garrison').status_code, 400)
        self.assertEqual(self.sign_up(kind='archer').json()['kind'], 'archer')
        self.assertEqual(self.sign_up(ingame_name='').status_code, 400)
        # anyone may ask
        self.assertEqual(Client().get('/api/kvk/').json()['signups'], [])

    def test_anonymous_and_password_admins_cannot_sign_up(self):
        anonymous = Client()
        self.assertEqual(anonymous.get('/api/kvk/').json()['player'], False)
        admin = self.login(User.objects.create_superuser('admin', password='x'))
        self.assertEqual(self.sign_up(client=admin).status_code, 403)


class LocalPlayerSignupTests(KvkTestCase):
    """Gether 2. 11. 2026: a player signed in with an in-game name and a password (no Discord) got "Nepodařilo se
    uložit" – the sign-up let in Discord players only"""

    def test_a_player_without_discord_signs_up_and_withdraws(self):
        user = User.objects.create_user('local_ab12')
        local = Player.objects.create(
            user=user, ingame_name='Ľubo', login='ľubo', approved=True, terms_version=TERMS_VERSION
        )
        self.assertTrue(local.local)
        client = self.login(user)
        res = self.sign_up(client, ingame_name='Iný')
        self.assertEqual(res.status_code, 200, res.content)
        # the name they sign in with stays – it changes on /account only
        local.refresh_from_db()
        self.assertEqual((local.ingame_name, local.login), ('Ľubo', 'ľubo'))
        build = {'role': 'rally', 'gear': {'weapon': {'item': 'sacred-dominion', 'crit': False}}, **STATS}
        self.assertEqual(self.call('patch', '/api/kvk/signup/', build, client).status_code, 200)
        self.assertEqual(KvkSignup.objects.get().player, local)
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=rally', client=client).status_code, 204)
        # still only an approved player who agreed to the terms
        local.approved = False
        local.save()
        self.assertEqual(self.sign_up(client, ingame_name='Ľubo').status_code, 403)


class ReviewTests(KvkTestCase):
    def test_reviewers_see_every_signup_others_do_not(self):
        self.sign_up()
        url = '/api/kvk/signups/'
        self.assertEqual(self.client.get(url).status_code, 403)

        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        client = self.login(reviewer.user)
        data = client.get(url).json()
        self.assertEqual([s['player']['ingame_name'] for s in data['signups']], ['Nelly'])
        self.assertEqual(data['signups'][0]['player']['discord_id'], self.player.discord_id)
        # reviewers may not manage
        self.assertEqual(self.call('delete', f'/api/kvk/signups/{data["signups"][0]["id"]}/', client=client).status_code, 403)
        self.assertEqual(client.get('/api/kvk/reviewers/').status_code, 403)

    def test_reviewers_see_who_has_not_signed_up(self):
        """Round of 2. 11. 2026: approved, active players without a sign-up – not the signed up, the waiting for
        approval, the inactive or the superadmin"""
        self.sign_up()
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.ingame_name = 'Revo'
        reviewer.save()
        waiting = make_player('44', approved=False)
        inactive = make_player('45')
        inactive.inactive = True
        inactive.save()
        admin = make_player('46')
        admin.user.is_superuser = True
        admin.user.save()
        unsigned = self.login(reviewer.user).get('/api/kvk/signups/').json()['unsigned']
        self.assertEqual([(p['id'], p['ingame_name']) for p in unsigned], [(reviewer.pk, 'Revo')])
        self.assertEqual(set(unsigned[0]), {'id', 'name', 'ingame_name', 'discord_id', 'avatar_url'})
        self.assertNotIn(waiting.pk, [p['id'] for p in unsigned])

    def test_superuser_withdraws_signups_and_picks_reviewers(self):
        admin_player = make_player('245662824171438090')
        admin_player.user.is_superuser = True
        admin_player.user.save()
        admin = self.login(admin_player.user)

        # the heading of the sign-ups is gone
        self.assertEqual(self.call('put', '/api/kvk/settings/', {'title_sk': 'X'}, admin).status_code, 404)

        # a sign-up stays until the player or the superuser withdraws it
        signup = self.sign_up().json()
        self.assertEqual(self.call('delete', f'/api/kvk/signups/{signup["id"]}/', client=admin).status_code, 204)
        self.assertFalse(KvkSignup.objects.exists())

        players = admin.get('/api/kvk/reviewers/').json()['players']
        self.assertIn(self.player.pk, [p['id'] for p in players])
        res = self.call('patch', f'/api/kvk/reviewers/{self.player.pk}/', {'reviewer': True}, admin)
        self.assertEqual(res.json()['reviewer'], True)
        self.assertTrue(self.client.get('/api/kvk/').json()['reviewer'])
        self.assertEqual(self.call('patch', f'/api/kvk/reviewers/{self.player.pk}/', {'reviewer': 'yes'}, admin).status_code, 400)


class RetentionTests(KvkTestCase):
    def test_sweep_deletes_the_old_screenshots(self):
        # nothing is uploaded since 12. 10. 2026 – every old file goes, a fresh one waits for the next sweep
        (self.media / 'kvk').mkdir()
        orphan = self.media / 'kvk' / 'orphan.webp'
        orphan.write_bytes(b'x')
        fresh = self.media / 'kvk' / 'fresh.webp'
        fresh.write_bytes(b'x')
        old = time.time() - 2 * private_images.SWEEP_GRACE_SECONDS
        os.utime(orphan, (old, old))
        self.assertEqual(cleanup.sweep_files(), 1)
        self.assertFalse(orphan.exists())
        self.assertTrue(fresh.exists())

class MarchTests(KvkTestCase):
    def setUp(self):
        super().setUp()
        from unittest import mock

        patcher = mock.patch(
            'accounts.army.march_commanders',
            return_value=[
                {'name': 'Attila', 'pick': True},
                {'name': 'Takeda Shingen', 'pick': True},
                {'name': 'Scipio Africanus', 'pick': True},
                # left out of the picker (a golden key)
                {'name': 'Cao Cao', 'pick': False},
            ],
        )
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_add_up_to_ten_edit_and_delete_moves_the_rest_up(self):
        self.assertEqual(MAX_MARCHES, 10)
        # a new march needs its type and primary commander
        self.assertEqual(self.call('post', '/api/me/marches/', {'primary': 'Attila'}).json()['kind'], ['required'])
        self.assertEqual(self.call('post', '/api/me/marches/', {'kind': 'cavalry'}).json()['primary'], ['required'])
        for i in range(MAX_MARCHES):
            res = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS})
            self.assertEqual((res.status_code, res.json()['position']), (201, i + 1))
        self.assertEqual(self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS}).json()['detail'], 'limit')

        marches = self.client.get('/api/me/marches/').json()['marches']
        second = marches[1]['id']
        res = self.call('patch', f'/api/me/marches/{second}/', {'secondary': 'Takeda Shingen', 'kind': 'conquering'})
        self.assertEqual((res.json()['secondary'], res.json()['kind']), ('Takeda Shingen', 'conquering'))
        self.assertEqual(self.call('patch', f'/api/me/marches/{second}/', {'primary': 'Nobody'}).status_code, 400)
        self.assertEqual(self.call('patch', f'/api/me/marches/{second}/', {'kind': 'dragons'}).status_code, 400)

        first = marches[0]['id']
        self.assertEqual(self.call('delete', f'/api/me/marches/{first}/').status_code, 204)
        positions = [m['position'] for m in self.client.get('/api/me/marches/').json()['marches']]
        self.assertEqual(positions, list(range(1, MAX_MARCHES)))

    def test_a_commander_is_in_a_march_once(self):
        pair = {'kind': 'cavalry', 'primary': 'Attila', 'secondary': 'Attila', **STATS}
        self.assertEqual(self.call('post', '/api/me/marches/', pair).json(), {'secondary': ['same']})
        url = f"/api/me/marches/{self.call('post', '/api/me/marches/', {**pair, 'secondary': 'Takeda Shingen'}).json()['id']}/"
        self.assertEqual(self.call('patch', url, {'secondary': 'Attila'}).status_code, 400)
        self.assertEqual(self.call('patch', url, {'primary': 'Takeda Shingen', 'secondary': 'Attila'}).status_code, 200)
        # saved before the rule: everything else of it can still be changed
        March.objects.update(primary='Attila', secondary='Attila')
        self.assertEqual(self.call('patch', url, {**pair, 'kind': 'archer'}).status_code, 200)

    def test_reorder_own_marches(self):
        """The KvK evaluation counts the first X in the player's order – the player moves them with two arrows."""
        ids = [March.objects.create(player=self.player, position=n, kind='cavalry', primary='Attila').pk for n in (1, 2, 3)]
        url = '/api/me/marches/order/'
        res = self.call('put', url, {'ids': [ids[2], ids[0], ids[1]]})
        self.assertEqual(res.status_code, 200, res.content)
        # the same body as GET
        self.assertEqual(res.json(), self.client.get('/api/me/marches/').json())
        self.assertEqual([(m['id'], m['position']) for m in res.json()['marches']], [(ids[2], 1), (ids[0], 2), (ids[1], 3)])

        other = make_player('42')
        foreign = March.objects.create(player=other, position=1, kind='cavalry', primary='Attila').pk
        bad = (
            {'ids': ids[:2]},  # one missing (another tab added it)
            {'ids': [ids[0], ids[0], ids[1]]},  # twice
            {'ids': [ids[0], ids[1], foreign]},  # another player's
            {'ids': [*ids, foreign]},
            {'ids': [str(i) for i in ids]},
            {'ids': [ids[0], ids[1], True]},
            {'ids': list(range(MAX_MARCHES + 1))},
            {'ids': 'all'},
            {},
            [ids],
        )
        for body in bad:
            res = self.call('put', url, body)
            self.assertEqual((res.status_code, res.json()), (400, {'ids': 'invalid'}), body)
        positions = dict(March.objects.values_list('pk', 'position'))
        self.assertEqual([positions[i] for i in ids], [2, 3, 1])
        self.assertEqual(positions[foreign], 1)

        # signed in only, with the CSRF token
        anonymous = Client(enforce_csrf_checks=True)
        self.assertEqual(anonymous.put(url, '{"ids": []}', content_type='application/json').status_code, 403)
        no_token = Client(enforce_csrf_checks=True)
        no_token.force_login(self.player.user)
        self.assertEqual(no_token.put(url, '{"ids": []}', content_type='application/json').status_code, 403)
        self.assertEqual(self.call('post', url, {'ids': ids}).status_code, 405)

    def test_reordering_needs_the_approval_not_the_terms(self):
        """Like DELETE: it only rearranges the player's own marches – the terms are not needed, the approval is (an
        un-approved player does nothing about marches, Gether 14. 10. 2026)."""
        for discord_id, kwargs, ok in (('42', {'approved': False}, False), ('43', {'terms': False}, True)):
            player = make_player(discord_id, **kwargs)
            client = self.login(player.user)
            ids = [March.objects.create(player=player, position=n, kind='archer', primary='Attila').pk for n in (1, 2)]
            res = self.call('put', '/api/me/marches/order/', {'ids': ids[::-1]}, client)
            if ok:
                self.assertEqual([m['id'] for m in res.json()['marches']], ids[::-1], discord_id)
            else:
                self.assertEqual((res.status_code, res.json()), (403, {'detail': 'not_approved'}))

    def test_the_marches_say_which_ones_the_evaluation_counts(self):
        from .models import EvaluationSettings

        counting = lambda: self.client.get('/api/me/marches/').json()['counting']  # noqa: E731
        default = {'count': 5, 'kinds': ['infantry', 'cavalry', 'archer', 'leadership', 'engineering']}
        self.assertEqual(counting(), default)
        # the saved order of the old Premenné ("Prvé v poradí hráča") is left out – the best X count (16. 10. 2026)
        data = {'marches': {'max': 3, 'order': 'position', 'kinds': ['conquering', 'cavalry', 7]}}
        EvaluationSettings.objects.create(pk=1, data=data)
        self.assertEqual(counting(), {'count': 3, 'kinds': ['cavalry', 'conquering']})
        # read as settings.ts reads it: a number rounded into 1 … MAX_MARCHES, anything else the default
        for count, expected in ((7.6, 8), (40, 10), (0, 1), ('5', 5), (True, 5)):
            EvaluationSettings.objects.filter(pk=1).update(data={'marches': {'max': count}})
            self.assertEqual(counting()['count'], expected, count)
        EvaluationSettings.objects.filter(pk=1).update(data=['broken'])
        self.assertEqual(counting(), default)
        # one read of the settings for the whole list, however many marches
        for n in (1, 2, 3):
            March.objects.create(player=self.player, position=n, kind='cavalry', primary='Attila')
        with CaptureQueriesContext(connection) as queries:
            self.client.get('/api/me/marches/')
        self.assertEqual(sum('accounts_evaluationsettings' in q['sql'] for q in queries.captured_queries), 1)

    def test_a_commander_left_out_of_the_picker_stays_only_where_it_is_saved(self):
        self.assertEqual(self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Cao Cao', **STATS}).json()['primary'], ['unknown'])
        march = March.objects.create(player=self.player, position=1, kind='cavalry', primary='Cao Cao')
        url = f'/api/me/marches/{march.pk}/'
        # a march saved with him can still be edited
        self.assertEqual(self.call('patch', url, {'primary': 'Cao Cao', 'attack': 10}).status_code, 200)
        # but he can not be put into another slot or march
        self.assertEqual(self.call('patch', url, {'secondary': 'Cao Cao'}).status_code, 400)

    def test_only_the_changed_slots_of_the_equipment(self):
        march = March.objects.create(
            player=self.player, position=1, kind='cavalry', primary='Attila', attack=1, defense=1, health=1,
            gear={'weapon': {'item': 'gone-from-catalog', 'crit': False, 'iconic': 0},
                  'boots': {'item': 'also-gone', 'crit': False, 'iconic': 0}},
        )
        url = f'/api/me/marches/{march.pk}/'
        # another device changed the weapon; this one only empties the boots and knows nothing of it
        res = self.call('patch', url, {'gear_slots': {'weapon': {'item': 'sacred-dominion', 'crit': True}}})
        self.assertEqual(res.status_code, 200, res.content)
        gear = self.call('patch', url, {'gear_slots': {'boots': None}}).json()['gear']
        self.assertEqual(gear, {'weapon': {'item': 'sacred-dominion', 'crit': True, 'iconic': 0}})
        for bad in ({'tail': None}, [], {'boots': {'item': 'sacred-dominion'}}):
            self.assertEqual(self.call('patch', url, {'gear_slots': bad}).status_code, 400, bad)
        self.assertEqual(self.call('patch', url, {'gear': {}, 'gear_slots': {'boots': None}}).json(), {'gear': ['twice']})
        march.refresh_from_db()
        self.assertEqual(march.gear, gear)

    def test_armament_bonuses_are_whole_numbers_up_to_99_and_inscriptions_counted(self):
        # a new march comes with its type and commanders only – its bonuses are typed in the build editor right after
        march = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', 'gold': 'x', 'white': 5})
        self.assertEqual(march.status_code, 201, march.content)
        # counts sent along are ignored: a march counts the inscriptions clicked together (Gether 12. 10. 2026)
        self.assertEqual([march.json()[f] for f in ('attack', 'gold', 'blue', 'white')], [None, 0, 0, 0])
        url = f'/api/me/marches/{march.json()["id"]}/'
        # saving the build needs ATK, DEF and HP; All DMG may stay empty = 0
        self.assertEqual(self.call('patch', url, {'gear': {}, 'inscriptions': []}).json()['attack'], ['required'])
        res = self.call('patch', url, {'gear': {}, 'formation': '', 'inscriptions': [], **STATS, 'attack': 12})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual([res.json()[f] for f in ('attack', 'defense', 'health', 'damage')], [12, 9, 8, 0])
        res = self.call('patch', url, {'defense': 8, 'health': 0, 'damage': 99})
        self.assertEqual([res.json()[f] for f in ('attack', 'defense', 'health', 'damage')], [12, 8, 0, 99])
        # one decimal (Gether 12. 10. 2026)
        res = self.call('patch', url, {'attack': 12.5, 'damage': '0.5'})
        self.assertEqual((res.json()['attack'], res.json()['damage']), (12.5, 0.5))
        self.assertEqual(self.call('patch', url, {'attack': 99.95}).status_code, 400)
        res = self.call('patch', url, {'formation': 'delta', 'inscriptions': ['delta-scroll-thrasher', 'delta-emblem-relentless', 'u-scroll-warcry']})
        self.assertEqual([res.json()[f] for f in ('gold', 'blue', 'white')], [1, 1, 1])
        # a change may not clear a required one (All DMG may)
        self.assertEqual(self.call('patch', url, {'health': None}).status_code, 400)
        self.assertEqual(self.call('patch', url, {'damage': None}).status_code, 200)
        for bad in ({'attack': 100}, {'defense': -1}, {'health': 9.55}, {'attack': 'x'}):
            self.assertEqual(self.call('patch', url, bad).status_code, 400, bad)
        self.assertEqual(self.client.get('/api/me/marches/').json()['marches'][0]['gold'], 1)

    def test_commander_skills_default_to_expertise(self):
        march = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila'}).json()
        self.assertEqual((march['primary_skills'], march['secondary_skills']), ('5555', '5555'))
        url = f'/api/me/marches/{march["id"]}/'
        self.assertEqual(self.call('patch', url, {'primary_skills': '5111'}).json()['primary_skills'], '5111')
        for bad in ('6111', '511', '51111', 'abcd', '0555'):
            self.assertEqual(self.call('patch', url, {'secondary_skills': bad}).status_code, 400, bad)

    def test_typed_counts_stay_until_the_inscriptions_change(self):
        march = March.objects.create(player=self.player, position=1, kind='cavalry', primary='Attila', attack=1, defense=1, health=1, gold=1, blue=3, white=6)
        url = f'/api/me/marches/{march.pk}/'
        # only the equipment: the counts typed in before stay
        res = self.call('patch', url, {'gear': {'weapon': {'item': 'sacred-dominion'}}, 'formation': '', 'inscriptions': []})
        self.assertEqual([res.json()[f] for f in ('gold', 'blue', 'white')], [1, 3, 6])
        res = self.call('patch', url, {'inscriptions': ['u-scroll-warcry']})
        self.assertEqual([res.json()[f] for f in ('gold', 'blue', 'white')], [0, 0, 1])

    def test_build_clicked_together(self):
        march = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS}).json()
        self.assertEqual((march['gear'], march['formation'], march['inscriptions']), ({}, '', []))
        url = f'/api/me/marches/{march["id"]}/'
        gear = {
            'weapon': {'item': 'sacred-dominion', 'crit': True, 'iconic': 3},
            'accessory1': {'item': 'ring-of-doom'},
            'accessory2': {'item': 'karuaks-war-drums', 'iconic': 5},
        }
        build = {'gear': gear, 'formation': 'delta', 'inscriptions': ['delta-scroll-thrasher', 'u-instrument-patronage']}
        res = self.call('patch', url, build)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['gear']['accessory1'], {'item': 'ring-of-doom', 'crit': False, 'iconic': 0})
        self.assertEqual(res.json()['inscriptions'], build['inscriptions'])
        # the other players see it with the march
        # a body that is no object is refused, not an error 500
        self.assertEqual(self.call('patch', '/api/me/marches/', []).status_code, 400)
        self.call('patch', '/api/me/marches/', {'public': True})
        other = self.login(make_player('42').user)
        self.assertEqual(other.get('/api/marches/').json()['players'][0]['marches'][0]['formation'], 'delta')

        for bad in (
            {'gear': {'weapon': {'item': 'ring-of-doom'}}},  # an accessory is no weapon
            {'gear': {'shield': {'item': 'sacred-dominion'}}},
            {'gear': {'weapon': {'item': 'nothing'}}},
            {'gear': {'weapon': {'item': 'sacred-dominion', 'iconic': 6}}},
            {'gear': {'weapon': {'item': 'sacred-dominion', 'crit': 'yes'}}},
            {'gear': {'accessory1': {'item': 'ring-of-doom'}, 'accessory2': {'item': 'ring-of-doom'}}},
            {'gear': []},
            {'gear': {'weapon': {'item': {'a': 1}}}},
            {'gear': {'weapon': {'item': ['sacred-dominion']}}},
            {'gear': {'weapon': 'sacred-dominion'}},
            {'formation': 'square'},
            # Thrasher is a Delta inscription
            {'formation': 'pincer'},
            {'formation': 'pincer', 'inscriptions': ['delta-scroll-thrasher']},
            {'inscriptions': ['delta-scroll-thrasher', 'delta-scroll-thrasher']},
            {'inscriptions': ['u-scroll-warcry'] * 9},
            # two of each armament at most
            {'inscriptions': ['u-scroll-warcry', 'u-scroll-ward', 'u-scroll-calm']},
            # one gold or blue of each armament at most: never 2 gold, 2 blue or gold + blue (Gether 3. 11. 2026)
            {'formation': 'pincer', 'inscriptions': ['pincer-scroll-toppler', 'pincer-scroll-dominate']},
            {'formation': 'pincer', 'inscriptions': ['pincer-scroll-imploder', 'pincer-scroll-bludgeon']},
            {'formation': 'delta', 'inscriptions': ['delta-scroll-thrasher', 'delta-scroll-pummeler']},
        ):
            self.assertEqual(self.call('patch', url, bad).status_code, 400, bad)
        res = self.call('patch', url, {'formation': 'delta', 'inscriptions': ['delta-scroll-thrasher', 'delta-scroll-pummeler']})
        self.assertEqual(res.json(), {'inscriptions': ['rare_per_piece']})
        # gold + white, blue + white on another armament, two white
        allowed = [
            'pincer-scroll-toppler', 'u-scroll-warcry', 'pincer-emblem-vigor', 'u-emblem-artisan', 'u-flag-assertive',
            'u-flag-ballistics',
        ]
        res = self.call('patch', url, {'formation': 'pincer', 'inscriptions': allowed})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual((res.json()['gold'], res.json()['blue'], res.json()['white']), (1, 1, 4))
        res = self.call('patch', url, {'formation': 'pincer', 'inscriptions': ['pincer-scroll-toppler', 'u-scroll-warcry']})
        self.assertEqual(res.status_code, 200, res.content)
        res = self.call('patch', url, {'gear': {}, 'formation': '', 'inscriptions': []})
        self.assertEqual((res.json()['gear'], res.json()['formation']), ({}, ''))

    def test_a_march_has_no_screenshot_and_reviewers_see_it_with_the_sign_up(self):
        march = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS}).json()
        self.assertNotIn('images', march)
        # the equipment is clicked together, its screenshot is gone (Gether 12. 10. 2026)
        res = self.call('post_file', f'/api/me/marches/{march["id"]}/images/', {'kind': 'equipment', 'file': picture()})
        self.assertEqual(res.status_code, 404)
        # files left from the old screenshots go with the daily sweep
        old = self.media / 'marches' / 'old.webp'
        old.parent.mkdir(parents=True, exist_ok=True)
        old.write_bytes(b'shot')
        stale = time.time() - 2 * private_images.SWEEP_GRACE_SECONDS
        os.utime(old, (stale, stale))
        cleanup.sweep_files()
        self.assertFalse(old.exists())

        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        self.sign_up()
        data = self.login(reviewer.user).get('/api/kvk/signups/').json()
        self.assertEqual(data['signups'][0]['marches'][0]['primary'], 'Attila')

    def test_account_deletion_removes_marches(self):
        self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS})
        self.player.delete_account()
        self.assertFalse(March.objects.exists())

    def test_a_pair_the_evaluation_does_not_score_is_told_to_the_player_and_the_superuser(self):
        """Gether 14. 10. 2026: a red border on a march whose pair is filled in wrong – the others do not see it."""
        from guides.models import CommanderPair

        from .models import EvaluationSettings

        CommanderPair.objects.all().delete()
        CommanderPair.objects.create(primary='Attila', secondary='Takeda Shingen', points=100)
        CommanderPair.objects.create(primary='Scipio Africanus', secondary='Attila', points=0)
        self.call('patch', '/api/me/marches/', {'public': True})
        rows = [
            ('cavalry', 'Attila', 'Takeda Shingen', None),
            ('cavalry', 'Takeda Shingen', 'Attila', 'unknown'),  # the other order is a row of its own
            ('cavalry', 'Scipio Africanus', 'Attila', 'unknown'),  # 0 points
            ('cavalry', 'Attila', '', 'solo'),
            ('conquering', 'Attila', '', None),  # rally is not evaluated
        ]
        for kind, primary, secondary, _ in rows:
            res = self.call('post', '/api/me/marches/', {'kind': kind, 'primary': primary, **STATS})
            if secondary:
                res = self.call('patch', f"/api/me/marches/{res.json()['id']}/", {'secondary': secondary})
        expected = [problem for *_, problem in rows]
        self.assertEqual(res.json()['pair_problem'], None)
        self.assertEqual([m['pair_problem'] for m in self.client.get('/api/me/marches/').json()['marches']], expected)
        self.assertEqual(
            [m['pair_problem'] for m in self.client.get('/api/marches/').json()['players'][0]['marches']], expected
        )
        # another player: no word about it
        other = self.login(make_player('42').user)
        self.assertNotIn('pair_problem', other.get('/api/marches/').json()['players'][0]['marches'][1])
        # the superuser sees it
        admin = make_player('43')
        admin.user.is_superuser = True
        admin.user.save()
        marches = self.login(admin.user).get('/api/marches/').json()['players'][0]['marches']
        self.assertEqual([m['pair_problem'] for m in marches], expected)
        # the types the evaluation counts are its own setting: rally counted, cavalry not; a broken entry (the JSON is
        # editable in the admin) is left out, the lists still work
        kinds = ['conquering', ['cavalry'], {'a': 1}]
        EvaluationSettings.objects.update_or_create(pk=1, defaults={'data': {'marches': {'kinds': kinds}}})
        marches = self.client.get('/api/me/marches/').json()['marches']
        self.assertEqual([m['pair_problem'] for m in marches], [None, None, None, None, 'solo'])
        self.assertEqual(self.client.get('/api/marches/').status_code, 200)

    def test_a_pair_scored_only_in_the_other_order_tells_the_player_to_swap_it(self):
        """The player cannot see the pair table: an 'unknown' pair says whether the other order scores – never the
        points, and only to the player and the superuser."""
        from guides.models import CommanderPair

        CommanderPair.objects.all().delete()
        CommanderPair.objects.create(primary='Ivan IV', secondary='Achilles', points=120)
        CommanderPair.objects.create(primary='Attila', secondary='Takeda Shingen', points=0)
        self.call('patch', '/api/me/marches/', {'public': True})
        rows = [
            ('Achilles', 'Ivan IV', {'swap': True}),
            ('Ivan IV', 'Achilles', None),  # scored
            ('Takeda Shingen', 'Attila', {'swap': False}),  # the other order has 0 points
            ('Achilles', '', None),  # solo
        ]
        for position, (primary, secondary, _) in enumerate(rows, start=1):
            March.objects.create(
                player=self.player, position=position, kind='infantry', primary=primary, secondary=secondary, **STATS
            )
        expected = [hint for *_, hint in rows]
        res = self.client.get('/api/me/marches/')
        self.assertEqual([m['pair_hint'] for m in res.json()['marches']], expected)
        self.assertNotIn('points', res.content.decode())
        # another player: nothing; the superuser: the same hints
        other = self.login(make_player('42').user).get('/api/marches/')
        self.assertTrue(all('pair_hint' not in m for m in other.json()['players'][0]['marches']))
        admin = make_player('43')
        admin.user.is_superuser = True
        admin.user.save()
        res = self.login(admin.user).get('/api/marches/')
        self.assertEqual([m['pair_hint'] for m in res.json()['players'][0]['marches']], expected)
        self.assertNotIn('points', res.content.decode())

    def test_a_formation_the_primary_should_not_lead_with_is_told_to_the_player_and_the_superuser(self):
        """Gether 14. 10. 2026: like the wrong pair – a red border for the player and the superadmin only."""
        from guides.models import CommanderFormation, CommanderPair

        CommanderPair.objects.all().delete()
        CommanderPair.objects.create(primary='Attila', secondary='Takeda Shingen', points=100)
        CommanderFormation.objects.all().delete()
        CommanderFormation.objects.create(commander='Attila', formations=['arch', 'delta'])
        self.call('patch', '/api/me/marches/', {'public': True})
        for position, (kind, formation) in enumerate(
            [('cavalry', 'wedge'), ('cavalry', 'delta'), ('cavalry', ''), ('conquering', 'wedge')], start=1
        ):
            March.objects.create(
                player=self.player, position=position, kind=kind, primary='Attila', secondary='Takeda Shingen',
                formation=formation, **STATS,
            )  # fmt: skip
        expected = [['arch', 'delta'], None, None, None]
        marches = self.client.get('/api/me/marches/').json()['marches']
        self.assertEqual([m['formation_problem'] for m in marches], expected)
        self.assertEqual([m['pair_problem'] for m in marches], [None] * 4)
        other = self.login(make_player('42').user)
        self.assertNotIn('formation_problem', other.get('/api/marches/').json()['players'][0]['marches'][0])
        admin = make_player('43')
        admin.user.is_superuser = True
        admin.user.save()
        marches = self.login(admin.user).get('/api/marches/').json()['players'][0]['marches']
        self.assertEqual([m['formation_problem'] for m in marches], expected)

    def test_a_bonus_over_its_cap_is_told_to_the_player_and_the_superuser(self):
        """Gether 19. 10. 2026: ATK, DEF, HP up to 14 %, All DMG up to 8 % – more is saved, but red, whatever the type."""
        self.call('patch', '/api/me/marches/', {'public': True})
        res = self.call('post', '/api/me/marches/', {'kind': 'garrison', 'primary': 'Attila', **STATS, 'attack': 14.1})
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()['stats_problem'], ['attack'])
        march = res.json()['id']
        res = self.call('patch', f'/api/me/marches/{march}/', {'attack': 14, 'defense': 14, 'health': 14, 'damage': 0})
        self.assertIsNone(res.json()['stats_problem'])
        # HP and All DMG share the four armaments, 3.5 % HP or 2 % All DMG each (Gether 22. 12. 2026)
        for health, damage, problem in ((14, 8, True), (10.5, 2, False), (3.5, 6, False), (0, 8, False), (10.6, 2, True), (7, 4.1, True)):
            res = self.call('patch', f'/api/me/marches/{march}/', {'health': health, 'damage': damage})
            self.assertEqual(res.json()['stats_problem'], ['health', 'damage'] if problem else None, (health, damage))
        self.call('patch', f'/api/me/marches/{march}/', {'damage': 24, 'health': 99.9})
        self.assertEqual(self.client.get('/api/me/marches/').json()['marches'][0]['stats_problem'], ['health', 'damage'])
        other = self.login(make_player('42').user)
        self.assertNotIn('stats_problem', other.get('/api/marches/').json()['players'][0]['marches'][0])

    def test_public_marches_are_seen_by_every_signed_in_player(self):
        self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS})
        other = self.login(make_player('42').user)
        # private by default: only the owner (and R4) sees them
        self.assertEqual(self.client.get('/api/me/marches/').json()['public'], False)
        self.assertEqual(other.get('/api/marches/').json()['players'], [])
        mine = self.client.get('/api/marches/').json()['players']
        self.assertEqual([(p['me'], p['public']) for p in mine], [(True, False)])

        self.assertEqual(self.call('patch', '/api/me/marches/', {'public': 'yes'}).status_code, 400)
        self.assertEqual(self.call('patch', '/api/me/marches/', {'public': True}).json(), {'public': True})
        players = other.get('/api/marches/').json()['players']
        self.assertEqual([p['marches'][0]['primary'] for p in players], ['Attila'])
        self.assertEqual(Client().get('/api/marches/').status_code, 403)

        # back to R4 only
        self.call('patch', '/api/me/marches/', {'public': False})
        self.assertEqual(other.get('/api/marches/').json()['players'], [])
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        data = self.login(reviewer.user).get('/api/marches/').json()
        self.assertTrue(data['reviewer'])
        self.assertEqual(len(data['players']), 1)
        # what is wrong with the march is for the player and the superadmin only
        self.assertNotIn('pair_problem', data['players'][0]['marches'][0])
        # a blocked account's marches are gone for R4 too
        User.objects.filter(pk=self.player.user_id).update(is_active=False)
        self.assertEqual(self.login(reviewer.user).get('/api/marches/').json()['players'], [])


class ApprovalTests(KvkTestCase):
    """A new player waits for the superadmin before adding marches and KvK sign-ups (Gether 12. 10. 2026)."""

    def setUp(self):
        super().setUp()
        self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS})
        self.call('patch', '/api/me/marches/', {'public': True})
        self.newbie = make_player('42', approved=False)
        self.new = self.login(self.newbie.user)

    def test_a_new_player_adds_nothing_and_sees_no_marches_of_others(self):
        self.assertFalse(self.new.get('/api/auth/me/').json()['user']['approved'])
        self.assertFalse(self.new.get('/api/kvk/').json()['approved'])
        res = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS}, self.new)
        self.assertEqual((res.status_code, res.json()), (403, {'detail': 'not_approved'}))
        res = self.sign_up(self.new)
        self.assertEqual((res.status_code, res.json()), (403, {'detail': 'not_approved'}))

        # nothing about marches at all until approved (Gether 14. 10. 2026: "nesmie ani marche vidieť, ani editovať,
        # ani nič ohľadom marchov") – not even a march from before the approval was taken away
        march = March.objects.create(player=self.newbie, position=1, kind='archer', primary='Attila')
        self.newbie.marches_public = True
        self.newbie.save()
        refused = [
            self.new.get('/api/marches/'),
            self.new.get('/api/me/marches/'),
            self.call('patch', '/api/me/marches/', {'public': False}, self.new),
            self.call('patch', f'/api/me/marches/{march.pk}/', {'kind': 'cavalry'}, self.new),
            self.call('delete', f'/api/me/marches/{march.pk}/', client=self.new),
            self.call('put', '/api/me/marches/order/', {'ids': [march.pk]}, self.new),
        ]
        self.assertEqual([(r.status_code, r.json()) for r in refused], [(403, {'detail': 'not_approved'})] * len(refused))
        self.assertTrue(March.objects.filter(pk=march.pk, kind='archer').exists())
        self.assertTrue(Player.objects.get(pk=self.newbie.pk).marches_public)
        # … and others do not see it
        self.assertEqual([p['me'] for p in self.client.get('/api/marches/').json()['players']], [True])

    def test_the_superuser_approves_and_filters(self):
        admin_player = make_player('245662824171438090')
        admin_player.user.is_superuser = True
        admin_player.user.save()
        admin = self.login(admin_player.user)
        rows = {p['id']: p for p in admin.get('/api/kvk/reviewers/').json()['players']}
        self.assertEqual((rows[self.newbie.pk]['approved'], rows[self.player.pk]['approved']), (False, True))
        self.assertIn('created_at', rows[self.newbie.pk])
        # first and last sign-in, the marches and the KvK sign-ups for the filters (Gether 13. 10. 2026)
        before = self.player.marches.count()
        March.objects.create(player=self.player, position=before + 1, kind='cavalry', primary='Attila')
        KvkSignup.objects.create(player=self.player, role='rally', kind='cavalry', primary='Attila')
        KvkSignup.objects.create(player=self.player, role='garrison', kind='infantry', primary='Bai Qi')
        rows = {p['id']: p for p in admin.get('/api/kvk/reviewers/').json()['players']}
        row = rows[self.player.pk]
        self.assertEqual((row['marches'], row['kvk']), (before + 1, ['garrison', 'rally']))
        self.assertEqual((rows[self.newbie.pk]['marches'], rows[self.newbie.pk]['kvk']), (0, []))
        self.assertTrue(rows[admin_player.pk]['last_login'].endswith('Z'))

        url = f'/api/kvk/reviewers/{self.newbie.pk}/'
        self.assertEqual(self.call('patch', url, {}, admin).status_code, 400)
        self.assertEqual(self.call('patch', url, {'approved': 'yes'}, admin).status_code, 400)
        self.assertEqual(self.call('patch', url, {'approved': True}, self.client).status_code, 403)
        res = self.call('patch', url, {'approved': True}, admin)
        self.assertEqual(res.json(), {'id': self.newbie.pk, 'reviewer': False, 'approved': True, 'evaluation_settings': False, 'violations_manager': False, 'inactive': False})
        self.assertEqual(self.sign_up(self.new).status_code, 200)
        self.assertEqual(len(self.new.get('/api/marches/').json()['players']), 1)
        # "Neaktívny" (Gether 20. 10. 2026): only the superadmin's list knows it – the player goes on as before
        self.assertFalse(rows[self.newbie.pk]['inactive'])
        self.assertEqual(self.call('patch', url, {'inactive': 1}, admin).status_code, 400)
        self.assertTrue(self.call('patch', url, {'inactive': True}, admin).json()['inactive'])
        rows = {p['id']: p for p in admin.get('/api/kvk/reviewers/').json()['players']}
        self.assertEqual((rows[self.newbie.pk]['inactive'], rows[self.newbie.pk]['approved']), (True, True))
        self.assertEqual(len(self.new.get('/api/marches/').json()['players']), 1)
        # the superuser needs no approval
        admin_player.approved = False
        admin_player.save()
        self.assertTrue(admin.get('/api/auth/me/').json()['user']['approved'])
        self.assertEqual(self.sign_up(admin).status_code, 200)

    def test_the_superuser_locks_the_power(self):
        """Gether 18. 11. 2026: "aby sme to vedeli zastaviť a ľudia si nevedia meniť power" """
        admin_player = make_player('245662824171438090')
        admin_player.user.is_superuser = True
        admin_player.user.save()
        admin = self.login(admin_player.user)
        url = '/api/kvk/reviewers/power-lock/'
        self.assertFalse(admin.get('/api/kvk/reviewers/').json()['power_locked'])
        self.assertEqual(self.call('put', url, {'power_locked': True}, self.client).status_code, 403)
        self.assertEqual(self.call('put', url, {'power_locked': 'yes'}, admin).status_code, 400)
        self.assertEqual(self.call('put', url, {'power_locked': True}, admin).json(), {'power_locked': True})
        self.assertTrue(PlayerSettings.power_is_locked())
        self.assertTrue(admin.get('/api/kvk/reviewers/').json()['power_locked'])

    def test_the_superuser_switches_auto_approve(self):
        admin_player = make_player('245662824171438090')
        admin_player.user.is_superuser = True
        admin_player.user.save()
        admin = self.login(admin_player.user)
        url = '/api/kvk/reviewers/auto-approve/'
        self.assertFalse(admin.get('/api/kvk/reviewers/').json()['auto_approve'])
        self.assertEqual(self.call('put', url, {'auto_approve': True}, self.client).status_code, 403)
        self.assertEqual(self.call('put', url, {'auto_approve': 'yes'}, admin).status_code, 400)
        self.assertEqual(self.call('put', url, {'auto_approve': True}, admin).json(), {'auto_approve': True})
        self.assertTrue(admin.get('/api/kvk/reviewers/').json()['auto_approve'])
        # the players already waiting stay waiting
        self.assertFalse(Player.objects.get(pk=self.newbie.pk).approved)
        self.assertEqual(self.call('put', url, {'auto_approve': False}, admin).json(), {'auto_approve': False})
        self.assertFalse(PlayerSettings.load().auto_approve)

    def test_the_marches_list_says_when_they_changed(self):
        player = self.client.get('/api/marches/').json()['players'][0]
        self.assertEqual(player['updated_at'], iso(March.objects.get(player=self.player).updated_at))


@override_settings(DISCORD_ADMIN_IDS=['245662824171438090'], DISCORD_BOT_TOKEN='bot', SITE_URL='https://kd1035.eu')
class NewcomerTests(TestCase):
    def setUp(self):
        newcomers.unreachable_since = None
        patcher = mock.patch('accounts.discord_bot.send_dm')
        self.send = patcher.start()
        self.addCleanup(patcher.stop)

    def newbie(self, **fields) -> Player:
        player = make_player('42', approved=False)
        Player.objects.filter(pk=player.pk).update(announced=False, **fields)
        return Player.objects.get(pk=player.pk)

    def test_the_superadmin_hears_about_each_new_player_once(self):
        make_player('41')  # from before the approval
        self.newbie(ingame_name='Nelly1035', lang='cs')
        self.assertEqual(announce_new_players(), 1)
        target, message = self.send.call_args.args
        self.assertEqual(target, '245662824171438090')
        embed = message['embeds'][0]
        self.assertEqual(embed['title'], 'Nový hráč na webe: Nelly1035')
        self.assertIn('Meno v hre: **Nelly1035**', embed['description'])
        self.assertIn('<@42> · nelly', embed['description'])
        self.assertIn('Jazyk: CZ', embed['description'])
        self.assertIn('https://kd1035.eu/players', embed['description'])
        # no DISCORD_PUBLIC_KEY: no button, the link only
        self.assertEqual(message['components'], [])
        self.assertEqual(announce_new_players(), 0)
        self.assertEqual(self.send.call_count, 1)

    def test_a_player_approved_before_the_message_went_out_is_no_news(self):
        newbie = self.newbie(ingame_name='Nelly1035', approved=True)
        self.assertEqual(announce_new_players(), 0)
        self.send.assert_not_called()
        self.assertTrue(Player.objects.get(pk=newbie.pk).announced)

    def test_the_message_waits_for_the_ingame_name(self):
        newbie = self.newbie()
        now = newbie.created_at + timedelta(minutes=1)
        self.assertEqual(announce_new_players(now), 0)
        self.send.assert_not_called()
        self.assertFalse(Player.objects.get(pk=newbie.pk).announced)
        Player.objects.filter(pk=newbie.pk).update(ingame_name='Nelly1035')
        self.assertEqual(announce_new_players(now + timedelta(seconds=30)), 1)
        self.assertEqual(self.send.call_args.args[1]['embeds'][0]['title'], 'Nový hráč na webe: Nelly1035')

    def test_without_an_ingame_name_the_message_goes_after_the_grace(self):
        newbie = self.newbie()
        self.assertEqual(announce_new_players(newbie.created_at + NAME_GRACE - timedelta(seconds=1)), 0)
        self.assertEqual(announce_new_players(newbie.created_at + NAME_GRACE), 1)
        embed = self.send.call_args.args[1]['embeds'][0]
        self.assertEqual(embed['title'], 'Nový hráč na webe: Nelly')
        self.assertIn('Meno v hre: zatiaľ nevyplnené', embed['description'])
        self.assertIn('Jazyk: SK', embed['description'])

    def test_the_players_own_texts_are_not_markdown(self):
        self.newbie(ingame_name='*[x](https://evil.example)*', username='the_nelly')
        announce_new_players()
        self.assertNotIn('](https://evil', self.send.call_args.args[1]['embeds'][0]['title'])
        description = self.send.call_args.args[1]['embeds'][0]['description']
        self.assertIn(r'Meno v hre: **\*\[x\]\(https\://evil.example\)\***', description)
        self.assertIn(r'· the\_nelly', description)
        self.assertNotIn('](https://evil', description)

    def test_discord_down_keeps_the_news_for_the_next_tick(self):
        newbie = self.newbie(ingame_name='Nelly1035')
        self.send.side_effect = discord_bot.BotError('429', temporary=True)
        with self.assertRaises(DiscordPaused):
            announce_new_players()
        self.assertFalse(Player.objects.get(pk=newbie.pk).announced)
        # nobody can be told (the bot shares no server with the superadmin, its token was changed): it waits too …
        for refused in (discord_bot.BotError('blocked', blocked=True), discord_bot.BotError('401', token=True)):
            self.send.side_effect = refused
            with self.assertRaises(DiscordPaused):
                announce_new_players()
            self.assertFalse(Player.objects.get(pk=newbie.pk).announced)
            # not every tick: again in an hour
            calls = self.send.call_count
            self.assertEqual(announce_new_players(), 0)
            self.assertEqual(self.send.call_count, calls)
            newcomers.unreachable_since -= timedelta(hours=1)
        # … a week at most; maybe arrived = never again
        self.assertEqual(announce_new_players(newbie.created_at + timedelta(days=8)), 0)
        self.assertTrue(Player.objects.get(pk=newbie.pk).announced)
        Player.objects.filter(pk=newbie.pk).update(announced=False)
        self.send.side_effect = discord_bot.BotError(discord_bot.UNCERTAIN_MESSAGE)
        self.assertEqual(announce_new_players(), 1)
        self.assertTrue(Player.objects.get(pk=newbie.pk).announced)

    @override_settings(DISCORD_BOT_TOKEN='')
    def test_without_a_bot_nothing_piles_up(self):
        newbie = self.newbie()  # just signed in without an in-game name: no waiting without a bot
        self.assertEqual(announce_new_players(), 1)
        self.send.assert_not_called()
        self.assertTrue(Player.objects.get(pk=newbie.pk).announced)

    @override_settings(DISCORD_ADMIN_IDS=['1', '2'])
    def test_an_admin_who_got_it_does_not_get_it_again(self):
        self.newbie(ingame_name='Nelly1035')
        self.send.side_effect = [None, discord_bot.BotError('429', temporary=True)]
        self.assertEqual(announce_new_players(), 1)
        self.assertEqual(announce_new_players(), 0)
        self.assertEqual([c.args[0] for c in self.send.call_args_list], ['1', '2'])

    @override_settings(DISCORD_ADMIN_IDS=['1', '2'])
    def test_an_admin_who_may_have_got_it_does_not_get_it_again(self):
        self.newbie(ingame_name='Nelly1035')
        self.send.side_effect = [
            discord_bot.BotError(discord_bot.UNCERTAIN_MESSAGE),
            discord_bot.BotError('500', temporary=True, server=True),
        ]
        self.assertEqual(announce_new_players(), 1)
        self.assertEqual(announce_new_players(), 0)
        self.assertEqual([c.args[0] for c in self.send.call_args_list], ['1', '2'])


@override_settings(DISCORD_BOT_TOKEN='bot', SITE_URL='https://kd1035.eu')
class WelcomeTests(KvkTestCase):
    """The bot tells a player the superadmin has just approved that they can start (round of agents 14. 10. 2026)."""

    def setUp(self):
        super().setUp()
        patcher = mock.patch('accounts.discord_bot.send_dm')
        self.send = patcher.start()
        self.addCleanup(patcher.stop)
        admin_player = make_player('245662824171438090')
        admin_player.user.is_superuser = True
        admin_player.user.save()
        self.admin = self.login(admin_player.user)
        self.admin_player = admin_player
        self.newbie = make_player('42', approved=False)
        self.url = f'/api/kvk/reviewers/{self.newbie.pk}/'

    def patch(self, **data):
        return self.call('patch', self.url, data, self.admin)

    def due(self) -> bool:
        return Player.objects.get(pk=self.newbie.pk).welcome_due

    def test_an_approved_player_gets_one_message(self):
        self.assertEqual(self.patch(approved=True).status_code, 200)
        self.assertTrue(self.due())
        self.assertEqual(send_welcomes(), 1)
        target, message = self.send.call_args.args
        self.assertEqual(target, '42')
        embed = message['embeds'][0]
        self.assertEqual(embed['title'], 'Si schválený na webe KD 1035')
        self.assertIn('Môžeš pridať marche a prihlášku na KvK.', embed['description'])
        self.assertIn('[Pridať marche](https://kd1035.eu/marches)', embed['description'])
        self.assertEqual((embed['url'], embed['footer']['text']), ('https://kd1035.eu/marches', 'KD 1035'))
        self.assertFalse(self.due())
        self.assertEqual(send_welcomes(), 0)
        self.assertEqual(self.send.call_count, 1)

    def test_the_message_is_czech_for_a_czech_player(self):
        Player.objects.filter(pk=self.newbie.pk).update(lang='cs')
        self.patch(approved=True)
        send_welcomes()
        embed = self.send.call_args.args[1]['embeds'][0]
        self.assertEqual(embed['title'], 'Jsi schválen na webu KD 1035')
        self.assertIn('[Přidat marche](https://kd1035.eu/cz/marches)', embed['description'])

    def test_other_switches_and_saving_again_never_queue_it(self):
        self.patch(reviewer=True, evaluation_settings=True)
        self.assertFalse(self.due())
        # already approved: approving again or flipping another switch sends nothing
        url = f'/api/kvk/reviewers/{self.player.pk}/'
        self.call('patch', url, {'approved': True}, self.admin)
        self.call('patch', url, {'reviewer': True, 'evaluation_settings': False}, self.admin)
        self.assertFalse(Player.objects.get(pk=self.player.pk).welcome_due)
        self.assertEqual(send_welcomes(), 0)
        self.send.assert_not_called()

    def test_taking_the_approval_back_before_the_tick_cancels_it(self):
        self.patch(approved=True)
        self.patch(approved=False)
        self.assertFalse(self.due())
        self.assertEqual(send_welcomes(), 0)
        self.send.assert_not_called()

    def test_the_superadmin_never_gets_it(self):
        Player.objects.filter(pk=self.admin_player.pk).update(approved=False)
        self.call('patch', f'/api/kvk/reviewers/{self.admin_player.pk}/', {'approved': True}, self.admin)
        self.assertFalse(Player.objects.get(pk=self.admin_player.pk).welcome_due)
        # nor a flag set some other way, nor a blocked account
        Player.objects.filter(pk=self.admin_player.pk).update(welcome_due=True)
        self.patch(approved=True)
        User.objects.filter(pk=self.newbie.user_id).update(is_active=False)
        self.assertEqual(send_welcomes(), 0)
        self.send.assert_not_called()
        self.assertFalse(Player.objects.filter(welcome_due=True).exists())

    def test_bot_messages_switched_off_clear_it_without_a_message(self):
        Player.objects.filter(pk=self.newbie.pk).update(remind_discord=False)
        self.patch(approved=True)
        self.assertEqual(send_welcomes(), 0)
        self.send.assert_not_called()
        self.assertFalse(self.due())

    def test_discord_down_keeps_it_for_the_next_tick_refused_never_again(self):
        self.patch(approved=True)
        self.send.side_effect = discord_bot.BotError('429', temporary=True)
        with self.assertRaises(DiscordPaused):
            send_welcomes()
        self.send.side_effect = discord_bot.BotError('401', token=True)
        with self.assertRaises(DiscordPaused):
            send_welcomes()
        self.assertTrue(self.due())
        self.send.side_effect = discord_bot.BotError('blocked', blocked=True)
        with self.assertLogs('accounts.newcomers', 'INFO') as logs:
            self.assertEqual(send_welcomes(), 0)
        self.assertFalse(self.due())
        self.assertNotIn('Nelly', '\n'.join(logs.output))
        self.assertEqual(send_welcomes(), 0)
        self.assertEqual(self.send.call_count, 3)

    @override_settings(DISCORD_BOT_TOKEN='')
    def test_without_a_bot_nothing_piles_up(self):
        self.patch(approved=True)
        self.assertEqual(send_welcomes(), 0)
        self.send.assert_not_called()
        self.assertFalse(self.due())

    def test_auto_approved_and_earlier_players_get_nothing(self):
        # the migration's default and views.save_player with auto-approve leave welcome_due False
        self.assertEqual(send_welcomes(), 0)
        self.send.assert_not_called()


class SurveyTests(KvkTestCase):
    """The survey of the sign-up form (Gether 20. 10. 2026): how much into the KvK, when online – a rough guess."""

    def test_the_form_asks_both(self):
        for data, error in (
            ({'budget': ''}, 'budget'),
            ({'budget': 'to1000'}, 'budget'),
            ({'online': []}, 'online'),
            ({'online': ['always']}, 'online'),
        ):
            res = self.sign_up(**data)
            self.assertEqual(res.status_code, 400, data)
            self.assertIn(error, res.json())
        # each once, in the order of the form
        res = self.sign_up(budget='over200', online=['nights', 'first_zone', 'nights']).json()
        self.assertEqual((res['budget'], res['online']), ('over200', ['first_zone', 'nights']))
        self.assertEqual(self.client.get('/api/kvk/').json()['signups'][0]['online'], ['first_zone', 'nights'])
        # R4 and the superuser read it with the sign-up
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        [row] = self.login(reviewer.user).get('/api/kvk/signups/').json()['signups']
        self.assertEqual((row['budget'], row['online']), ('over200', ['first_zone', 'nights']))

    def test_a_signup_from_before_reminds_the_player(self):
        me = lambda: self.client.get('/api/auth/me/').json()['user']['kvk_survey_missing']  # noqa: E731
        self.assertFalse(me())  # no sign-up, nothing to fill in
        self.sign_up()
        self.assertFalse(me())
        KvkSignup.objects.update(budget='', online=[])
        self.assertTrue(me())
        KvkSignup.objects.update(budget='to50')
        self.assertTrue(me())
        # filled in with the form again: gone
        self.sign_up(online=['mornings', 'on_call'])
        self.assertFalse(me())
        # one survey for both sign-ups (Gether 20. 10. 2026): the garrison one takes the answers of the rally one, and
        # the next answers go to both
        self.sign_up(role='garrison', kind='archer', budget='to50', online=['nights'])
        self.assertEqual(
            sorted(KvkSignup.objects.values_list('role', 'budget', 'online')),
            [('garrison', 'to50', ['nights']), ('rally', 'to50', ['nights'])],
        )
        KvkSignup.objects.filter(role='garrison').update(budget='', online=[])
        self.assertFalse(me())  # the rally one has it
        # not approved any more: nothing the player could change
        KvkSignup.objects.update(online=[])
        Player.objects.filter(pk=self.player.pk).update(approved=False)
        self.assertFalse(me())


class SignupBuildTests(KvkTestCase):
    def test_the_build_patch_changes_only_the_build(self):
        self.sign_up(note='večer')
        res = self.call(
            'patch',
            '/api/kvk/signup/',
            {'role': 'rally', 'primary': '', 'primary_skills': '1111', 'note': 'x', 'kind': 'archer', 'attack': 12.5},
        )
        self.assertEqual(res.status_code, 200, res.content)
        saved = KvkSignup.objects.get()
        self.assertEqual((saved.primary, saved.primary_skills, saved.note, saved.kind), ('Attila', '5555', 'večer', 'cavalry'))
        self.assertEqual(float(saved.attack), 12.5)
        self.assertIsNone(res.json()['stats_problem'])

    def test_a_bonus_over_its_cap_is_red_on_the_signup(self):
        """Gether 19. 10. 2026: like a march – saved, but the player and R4 see which bonus is over its cap."""
        self.sign_up()
        res = self.call('patch', '/api/kvk/signup/', {'role': 'rally', **STATS, 'health': 14, 'damage': 24})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['stats_problem'], ['damage'])
        self.assertEqual(self.client.get('/api/kvk/').json()['signups'][0]['stats_problem'], ['damage'])


    def test_two_gold_or_blue_on_one_armament_is_red_on_the_signup(self):
        """Saved before v1.56.6 (Gether 3. 11. 2026) – the player, R4 and the superuser see which armament"""
        self.sign_up()
        self.assertIsNone(self.client.get('/api/kvk/').json()['signups'][0]['inscription_problem'])
        KvkSignup.objects.update(formation='arch', inscriptions=['arch-flag-invincible', 'arch-flag-unswerving'])
        self.assertEqual(self.client.get('/api/kvk/').json()['signups'][0]['inscription_problem'], ['flag'])
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        rows = self.login(reviewer.user).get('/api/kvk/signups/').json()['signups']
        self.assertEqual([row['inscription_problem'] for row in rows], [['flag']])

class UnapprovedTests(KvkTestCase):
    """An un-approved player keeps their marches and sign-ups in the database; nobody sees them, the superuser neither,
    until approved again (Gether 20. 10. 2026)."""

    def test_nobody_sees_an_unapproved_players_things(self):
        self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS})
        self.call('patch', '/api/me/marches/', {'public': True})
        self.sign_up()
        Player.objects.filter(pk=self.player.pk).update(approved=False)

        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        r4 = self.login(reviewer.user)
        other = self.login(make_player('44').user)
        admin_player = make_player('245662824171438090', approved=False)
        admin_player.user.is_superuser = True
        admin_player.user.save()
        admin = self.login(admin_player.user)

        self.assertEqual(other.get('/api/marches/').json()['players'], [])
        self.assertEqual(r4.get('/api/marches/').json()['players'], [])
        self.assertEqual(r4.get('/api/kvk/signups/').json()['signups'], [])
        self.assertEqual(admin.get('/api/marches/').json()['players'], [])
        self.assertEqual(admin.get('/api/kvk/signups/').json()['signups'], [])
        # nothing was deleted; approved again, everyone sees it again
        Player.objects.filter(pk=self.player.pk).update(approved=True)
        self.assertEqual(len(admin.get('/api/marches/').json()['players']), 1)
        self.assertEqual(len(admin.get('/api/kvk/signups/').json()['signups']), 1)
        self.assertEqual(len(r4.get('/api/kvk/signups/').json()['signups']), 1)
        self.assertEqual(len(other.get('/api/marches/').json()['players']), 1)

    def test_the_sign_ups_of_a_blocked_player_leave_the_list(self):
        self.sign_up()
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        r4 = self.login(reviewer.user)
        self.assertEqual(len(r4.get('/api/kvk/signups/').json()['signups']), 1)
        User.objects.filter(pk=self.player.user_id).update(is_active=False)
        self.assertEqual(r4.get('/api/kvk/signups/').json()['signups'], [])

    def test_the_menu_offers_a_reviewer_nothing_once_the_approval_is_taken_back(self):
        Player.objects.filter(pk=self.player.pk).update(kvk_reviewer=True, violations_manager=True, evaluation_settings=True)
        flags = lambda: [  # noqa: E731
            self.client.get('/api/auth/me/').json()['user'][key] for key in ('reviewer', 'violations', 'evaluation_settings')
        ]
        self.assertEqual(flags(), [True, True, True])
        Player.objects.filter(pk=self.player.pk).update(approved=False)
        self.assertEqual(flags(), [False, False, False])

    def test_an_unapproved_player_neither_sees_nor_withdraws_their_sign_ups(self):
        """Like marches (Gether 14. 10. 2026: nesmie ani marche vidieť, ani editovať): the sign-ups wait for the approval"""
        self.assertEqual(self.sign_up(note='prvý rally').status_code, 200)
        self.assertEqual(self.sign_up(role='garrison', primary='Takeda Shingen').status_code, 200)
        Player.objects.filter(pk=self.player.pk).update(approved=False)

        state = self.client.get('/api/kvk/').json()
        self.assertEqual((state['signups'], state['approved']), ([], False))
        res = self.call('delete', '/api/kvk/signup/?role=rally')
        self.assertEqual((res.status_code, res.json()), (403, {'detail': 'not_approved'}))
        self.assertEqual(KvkSignup.objects.filter(player=self.player).count(), 2)
        # approved again: the same sign-ups, unchanged
        Player.objects.filter(pk=self.player.pk).update(approved=True)
        signups = [(s['role'], s['primary'], s['note']) for s in self.client.get('/api/kvk/').json()['signups']]
        self.assertEqual(signups, [('rally', 'Attila', 'prvý rally'), ('garrison', 'Takeda Shingen', '')])

    def test_withdrawing_needs_the_approval_not_the_terms(self):
        self.sign_up()
        Player.objects.filter(pk=self.player.pk).update(terms_version='2026-01-01')
        self.assertEqual(self.call('delete', '/api/kvk/signup/?role=rally').status_code, 204)
        self.assertFalse(KvkSignup.objects.exists())

    def test_taking_the_approval_back_cuts_r4_off(self):
        """Approval is the one "cut off" switch: an R4 who loses it sees no sign-up and no march, the switch stays"""
        self.sign_up()
        reviewer = make_player('43')
        reviewer.kvk_reviewer = True
        reviewer.save()
        r4 = self.login(reviewer.user)
        self.assertEqual(r4.get('/api/kvk/signups/').status_code, 200)
        Player.objects.filter(pk=reviewer.pk).update(approved=False)

        self.assertEqual(r4.get('/api/kvk/signups/').status_code, 403)
        self.assertFalse(r4.get('/api/kvk/').json()['reviewer'])
        res = r4.get('/api/marches/')
        self.assertEqual((res.status_code, res.json()), (403, {'detail': 'not_approved'}))
        self.assertTrue(Player.objects.get(pk=reviewer.pk).kvk_reviewer)
        # approved again: R4 again with no other click
        Player.objects.filter(pk=reviewer.pk).update(approved=True)
        self.assertEqual(len(r4.get('/api/kvk/signups/').json()['signups']), 1)
        self.assertTrue(r4.get('/api/kvk/').json()['reviewer'])
        self.assertTrue(r4.get('/api/marches/').json()['reviewer'])


class TermsTests(KvkTestCase):
    """A player agrees to the terms of use before adding marches and sign-ups; the version and the time are saved."""

    def test_the_player_agrees_first(self):
        newbie = make_player('42', terms=False)
        client = self.login(newbie.user)
        self.assertFalse(client.get('/api/auth/me/').json()['user']['terms_accepted'])
        res = self.call('post', '/api/me/marches/', {'kind': 'cavalry', 'primary': 'Attila', **STATS}, client)
        self.assertEqual((res.status_code, res.json()), (403, {'detail': 'terms'}))
        self.assertEqual(self.sign_up(client).json(), {'detail': 'terms'})

        self.assertEqual(Client(enforce_csrf_checks=True).post('/api/auth/terms/').status_code, 403)
        res = self.call('post', '/api/auth/terms/', client=client)
        self.assertTrue(res.json()['user']['terms_accepted'])
        newbie.refresh_from_db()
        self.assertEqual(newbie.terms_version, TERMS_VERSION)
        self.assertIsNotNone(newbie.terms_accepted_at)
        self.assertEqual(self.sign_up(client).status_code, 200)

        # new terms: asked again
        Player.objects.filter(pk=newbie.pk).update(terms_version='2026-01-01')
        self.assertFalse(client.get('/api/auth/me/').json()['user']['terms_accepted'])
        march = March.objects.create(player=newbie, position=1, kind='cavalry', primary='Attila')
        res = self.call('patch', f'/api/me/marches/{march.pk}/', {'kind': 'archer'}, client)
        self.assertEqual((res.status_code, res.json()), (403, {'detail': 'terms'}))


class GoldGearIconicMigrationTests(TestCase):
    """accounts/0026: saved gold equipment without an iconic level gets I (Gether 13. 10. 2026)."""

    def test_gold_pieces_without_iconic_get_one(self):
        from importlib import import_module

        from django.apps import apps

        player = make_player()
        gear = {
            'weapon': {'item': 'dragons-breath-bow', 'crit': False, 'iconic': 0},
            'helmet': {'item': 'lance-of-the-hellish-wasteland', 'crit': True, 'iconic': 3},
        }
        march = March.objects.create(player=player, position=1, kind='archer', primary='Qin Shi Huang', gear=gear)
        epic = March.objects.create(
            player=player, position=2, kind='archer', primary='Qin Shi Huang',
            gear={'weapon': {'item': 'heart-of-the-saint', 'crit': False, 'iconic': 0}},
        )  # fmt: skip
        signup = KvkSignup.objects.create(
            player=player, role='rally', kind='archer', primary='Qin Shi Huang',
            gear={'weapon': {'item': 'dragons-breath-bow', 'crit': False, 'iconic': 0}},
        )  # fmt: skip
        import_module('accounts.migrations.0026_gold_gear_iconic_one').iconic_one(apps, None)
        march.refresh_from_db()
        epic.refresh_from_db()
        signup.refresh_from_db()
        self.assertEqual(march.gear['weapon']['iconic'], 1)
        # a level set by the player stays, an epic item cannot be awakened
        self.assertEqual(march.gear['helmet']['iconic'], 3)
        self.assertEqual(epic.gear['weapon']['iconic'], 0)
        self.assertEqual(signup.gear['weapon']['iconic'], 1)
