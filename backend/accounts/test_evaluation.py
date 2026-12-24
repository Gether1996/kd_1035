import json
import re
from decimal import Decimal
from importlib import import_module

from django.apps import apps as django_apps
from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from guides import commander_index
from guides.meta.sync import sync_guides
from guides.models import CommanderPair, fold
from guides.roster import commander_names

from .evaluation_views import save_record
from .models import EvaluationChange, EvaluationSettings, KvkSignup, March, Player, PlayerEvaluation
from .test_reminders import PLAIN_STATIC, make_player


class EvaluationApiTests(TestCase):
    """/evaluation (Gether 13. 10. 2026): the variables and the superadmin's notes about players, superuser only."""

    def setUp(self):
        cache.clear()
        self.player = make_player()
        self.newbie = make_player('42', approved=False)
        March.objects.create(player=self.player, position=1, kind='cavalry', primary='Attila', secondary='Achilles')
        admin = make_player('245662824171438090')
        admin.user.is_superuser = True
        admin.user.save()
        self.admin = self.login(admin.user)
        self.nelly = self.login(self.player.user)

    def login(self, user):
        client = Client(enforce_csrf_checks=True)
        client.force_login(user)
        client.token = client.get('/api/auth/me/').cookies['csrftoken'].value
        return client

    def call(self, method, url, data, client=None):
        client = client or self.admin
        return getattr(client, method)(url, data, content_type='application/json', HTTP_X_CSRFTOKEN=client.token)

    def test_only_the_superuser(self):
        self.assertEqual(Client().get('/api/evaluation/').status_code, 403)
        self.assertEqual(self.nelly.get('/api/evaluation/').status_code, 403)
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': {}}, self.nelly).status_code, 403)
        url = f'/api/evaluation/players/{self.player.pk}/'
        self.assertEqual(self.call('patch', url, {'t4': True}, self.nelly).status_code, 403)

    def test_a_power_the_overview_could_not_publish_is_refused(self):
        url = f'/api/evaluation/players/{self.player.pk}/'
        self.assertEqual(self.call('patch', url, {'power': 9999.9}).status_code, 200)
        self.assertEqual(self.call('patch', url, {'power': 10000}).status_code, 400)

    def test_the_history_of_changes_is_the_superadmins(self):
        """Gether 24. 10. 2026: "históriu zmien … aby som videl, čo kto kedy zmení" – written by the server, read by the
        superadmin only"""
        from datetime import timedelta

        from django.utils import timezone

        from . import evaluation_history
        from .models import EvaluationChange

        # an evaluator (the colleague) changes a variable and a power
        Player.objects.filter(pk=self.player.pk).update(evaluation_settings=True)
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': {'acclaim': {'benchmark': 5}}}, self.nelly).status_code, 200)
        self.call('put', '/api/evaluation/settings/', {'settings': {'acclaim': {'benchmark': 6, 'round': 10}}}, self.nelly)
        self.call('put', '/api/evaluation/settings/', {'settings': {'acclaim': {'benchmark': 6, 'round': 10}}}, self.nelly)
        self.call('patch', f'/api/evaluation/players/{self.player.pk}/', {'power': 91.5}, self.nelly)
        self.call('patch', f'/api/evaluation/players/{self.player.pk}/', {'power': 91.5, 't4': True}, self.nelly)
        # the colleague cannot read it, the superadmin can
        url = '/api/evaluation/changes/'
        self.assertEqual(self.nelly.get(url).status_code, 403)
        self.assertEqual(Client().get(url).status_code, 403)
        self.assertEqual(self.admin.get(url + '?kind=nope').status_code, 400)
        settings = self.admin.get(url + '?kind=settings').json()['changes']
        # the newest first; saving the same again writes nothing
        self.assertEqual([c['changes'] for c in settings], [
            [['acclaim.benchmark', 5, 6], ['acclaim.round', None, 10]],
            [['acclaim.benchmark', None, 5]],
        ])
        self.assertEqual({c['author'] for c in settings}, {'Nelly'})
        players = self.admin.get(url + '?kind=players').json()['changes']
        self.assertEqual([c['changes'] for c in players], [[['t4', False, True]], [['power', None, 91.5]]])
        self.assertEqual(players[0]['player'], {'id': self.player.pk, 'name': 'Nelly'})
        # published and the pairs
        self.call('put', '/api/evaluation/overview/', {'rows': []})
        self.assertEqual(self.admin.get(url).json()['changes'][0]['kind'], 'publish')
        # gone after 180 days
        EvaluationChange.objects.update(created_at=timezone.now() - timedelta(days=181))
        self.assertGreater(evaluation_history.prune(), 0)
        self.assertFalse(EvaluationChange.objects.exists())

    def test_the_players_own_power_on_the_account_page_is_in_the_history(self):
        """Since v1.42 the power multiplies the required acclaim: the player's own change on /account is written down like
        one on /evaluation (the privacy page promises every change of the power)"""
        from decimal import Decimal
        from unittest import mock

        from . import evaluation_history
        from .models import EvaluationChange

        url = '/api/evaluation/changes/?kind=players'
        # the first power ever
        self.assertEqual(self.call('patch', '/api/auth/me/', {'power': 80}, self.nelly).status_code, 200)
        change = EvaluationChange.objects.get()
        self.assertEqual(
            (change.kind, change.author, change.player, change.changes),
            ('player', self.player.user, self.player, [['power', None, 80.0]]),
        )
        # the same power (also written as a string, or stored with more decimals) writes nothing
        PlayerEvaluation.objects.filter(player=self.player).update(power=Decimal('80.00'))
        self.call('patch', '/api/auth/me/', {'power': '80'}, self.nelly)
        self.call('patch', '/api/auth/me/', {'power': 80.0, 'lang': 'cs'}, self.nelly)
        self.assertEqual(EvaluationChange.objects.count(), 1)
        # the language or the name alone does not even look at the power
        with mock.patch.object(evaluation_history, 'record_changed') as record:
            self.assertEqual(self.call('patch', '/api/auth/me/', {'lang': 'sk', 'ingame_name': 'Nelly'}, self.nelly).status_code, 200)
        record.assert_not_called()
        self.assertEqual(EvaluationChange.objects.count(), 1)
        # lowered: one line 80 -> 70, the superadmin sees the player as the author
        self.call('patch', '/api/auth/me/', {'power': 70}, self.nelly)
        changes = self.admin.get(url).json()['changes']
        self.assertEqual([c['changes'] for c in changes], [[['power', 80.0, 70.0]], [['power', None, 80.0]]])
        self.assertEqual(changes[0]['author'], 'Nelly')
        self.assertEqual(changes[0]['player'], {'id': self.player.pk, 'name': 'Nelly'})
        # an acclaim pasted for everyone during a KvK pushes no change of the power out of the list
        for n in range(3):
            self.call('patch', f'/api/evaluation/players/{self.player.pk}/', {'current_acclaim': n})
        with mock.patch('accounts.evaluation_views.HISTORY_LIMIT', 2):
            changes = self.admin.get(url).json()['changes']
        self.assertEqual(
            [c['changes'] for c in changes],
            [[['current_acclaim', 1, 2]], [['current_acclaim', 0, 1]], [['power', 80.0, 70.0]], [['power', None, 80.0]]],
        )

    def test_lists_every_player_with_marches_and_notes(self):
        data = self.admin.get('/api/evaluation/').json()
        # nothing saved: the page uses its defaults
        self.assertEqual((data['settings'], data['updated_at']), (None, None))
        rows = {p['id']: p for p in data['players']}
        row = rows[self.player.pk]
        self.assertEqual([m['primary'] for m in row['marches']], ['Attila'])
        self.assertEqual(row['marches'][0]['primary_skills'], '5555')
        self.assertEqual(
            (row['power'], row['t4'], row['power_bonus'], row['acclaim_bonus'], row['missed_last']), (None, False, 0.0, 0, False)
        )
        # the acclaim reached is not written down any more (Gether 14. 10. 2026)
        self.assertNotIn('acclaim', row)
        # the one waiting for the approval too, marked
        self.assertFalse(rows[self.newbie.pk]['approved'])

    def test_saves_the_variables(self):
        value = {'acclaim': {'benchmark': 5600000, 'score': 286.5}, 'pairs': [['Attila', 'Achilles', 92]], 'on': True}
        res = self.call('put', '/api/evaluation/settings/', {'settings': value})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['settings'], value)
        self.assertEqual(EvaluationSettings.load().data, value)
        self.assertEqual(self.admin.get('/api/evaluation/').json()['settings'], value)
        # plain JSON objects only, of a sane size and depth
        for bad in ([1, 2], 'x', {'a': {'b': {'c': {'d': {'e': {'f': {'g': {}}}}}}}}, {'t': 'x' * 300}):
            self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': bad}).status_code, 400, bad)
        big = {'pairs': [['Commander number %d' % i, 'Other', 50] for i in range(3000)]}
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': big}).json(), {'settings': 'too_large'})
        # back to the defaults
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': None}).json()['settings'], None)

    def test_variables_saved_meanwhile_are_not_undone(self):
        """Two evaluators with the page open: the older one must not put the other's variables back."""
        version = self.admin.get('/api/evaluation/').json()['settings_version']
        url = '/api/evaluation/settings/'
        first = self.call('put', url, {'settings': {'power': {'excess': 1}}, 'settings_version': version})
        self.assertEqual(first.status_code, 200)
        self.assertNotEqual(first.json()['settings_version'], version)
        res = self.call('put', url, {'settings': {'power': {'excess': 2}}, 'settings_version': version})
        self.assertEqual((res.status_code, res.json()), (409, {'settings': 'stale'}))
        self.assertEqual(EvaluationSettings.load().data, {'power': {'excess': 1}})
        # with the version from the last answer it is saved
        body = {'settings': {'power': {'excess': 2}}, 'settings_version': first.json()['settings_version']}
        self.assertEqual(self.call('put', url, body).status_code, 200)

    def test_a_note_writes_only_its_own_field(self):
        """The power and T4 ticked right after it are two requests that may overlap."""
        stale = Player.objects.select_related('evaluation').get(pk=self.player.pk)
        save_record(self.player, {'power': Decimal('90.0')})
        old = Player.objects.select_related('evaluation').get(pk=self.player.pk)
        save_record(self.player, {'t4': True})
        save_record(old, {'missed_last': True})
        save_record(stale, {'acclaim_bonus': 5})
        record = PlayerEvaluation.objects.get(player=self.player)
        self.assertEqual((record.power, record.t4, record.missed_last, record.acclaim_bonus), (Decimal('90.0'), True, True, 5))

    def test_notes_about_a_player(self):
        url = f'/api/evaluation/players/{self.player.pk}/'
        res = self.call('patch', url, {'power': 101.5, 'acclaim': 5600000})
        self.assertEqual(
            res.json(),
            {
                'id': self.player.pk,
                'power': 101.5,
                't4': False,
                'power_bonus': 0.0,
                'acclaim_bonus': 0,
                'missed_last': False,
                'current_acclaim': None,
            },
        )
        res = self.call('patch', url, {'t4': True, 'power_bonus': -6})
        self.assertEqual((res.json()['power'], res.json()['t4'], res.json()['power_bonus']), (101.5, True, -6.0))
        self.assertEqual(self.call('patch', url, {'power': None}).json()['power'], None)
        # a flat amount of acclaim on top or off (Gether 1. 11. 2026: "pridať flat 2 M acclaim navyše alebo menej")
        self.assertEqual(self.call('patch', url, {'acclaim_bonus': 2_000_000}).json()['acclaim_bonus'], 2_000_000)
        self.assertEqual(self.call('patch', url, {'acclaim_bonus': -1_500_000}).json()['acclaim_bonus'], -1_500_000)
        self.assertEqual(PlayerEvaluation.objects.get(player=self.player).acclaim_bonus, -1_500_000)
        change = EvaluationChange.objects.filter(player=self.player).order_by('-pk').first()
        self.assertEqual(change.changes, [['acclaim_bonus', 2_000_000, -1_500_000]])
        # fell short of the acclaim in the last KvK (Methiu 4. 11. 2026): a tick of the leadership, in the history
        self.assertIs(self.call('patch', url, {'missed_last': True}).json()['missed_last'], True)
        self.assertTrue(PlayerEvaluation.objects.get(player=self.player).missed_last)
        change = EvaluationChange.objects.filter(player=self.player).order_by('-pk').first()
        self.assertEqual(change.changes, [['missed_last', False, True]])
        # the acclaim the player has now (Gether 30. 11. 2026, Slim: "koľko má kto splnené percentuálne"), in the history
        self.assertEqual(self.call('patch', url, {'current_acclaim': 5_600_000}).json()['current_acclaim'], 5_600_000)
        self.assertEqual(PlayerEvaluation.objects.get(player=self.player).current_acclaim, 5_600_000)
        change = EvaluationChange.objects.filter(player=self.player).order_by('-pk').first()
        self.assertEqual(change.changes, [['current_acclaim', None, 5_600_000]])
        self.assertIsNone(self.call('patch', url, {'current_acclaim': None}).json()['current_acclaim'])
        for bad in ({'current_acclaim': -1}, {'current_acclaim': 1.5}, {'current_acclaim': 10**12 + 1}):
            self.assertEqual(self.call('patch', url, bad).status_code, 400, bad)
        for bad in (
            {}, {'power': -1}, {'power': 'x'}, {'power': 1.25}, {'acclaim': 5}, {'t4': 'yes'}, {'power_bonus': 5000},
            {'acclaim_bonus': 1.5}, {'acclaim_bonus': '2M'}, {'acclaim_bonus': 100_000_001}, {'missed_last': 1},
            {'missed_last': 'true'},
        ):  # fmt: skip
            self.assertEqual(self.call('patch', url, bad).status_code, 400, bad)
        self.assertEqual(self.call('patch', '/api/evaluation/players/999999/', {'t4': True}).status_code, 404)
        # the notes go with the account
        self.player.delete_account()
        self.assertFalse(PlayerEvaluation.objects.exists())

    def test_many_players_at_once(self):
        url = '/api/evaluation/players/'
        res = self.call('patch', url, {'players': [{'id': self.player.pk, 'power': 101.5}, {'id': self.newbie.pk, 'power': 64}]})
        self.assertEqual([(p['id'], p['power']) for p in res.json()['players']], [(self.player.pk, 101.5), (self.newbie.pk, 64.0)])
        self.assertEqual(PlayerEvaluation.objects.get(player=self.newbie).power, 64)
        # all or nothing
        res = self.call('patch', url, {'players': [{'id': self.player.pk, 'power': 50}, {'id': 999999, 'power': 1}]})
        self.assertEqual(res.status_code, 400)
        # the page drops who is gone, the next try saves the rest
        self.assertEqual(res.json()['unknown'], [999999])
        self.assertEqual(PlayerEvaluation.objects.get(player=self.player).power, 101.5)
        # the acclaim of everyone pasted during a KvK: into the history like one by one, one wrong row saves nothing
        rows = lambda newbie: {'players': [{'id': self.player.pk, 'current_acclaim': 5_600_000}, {'id': self.newbie.pk, 'current_acclaim': newbie}]}
        self.assertEqual(self.call('patch', url, rows(10**12 + 1)).status_code, 400)
        self.assertIsNone(PlayerEvaluation.objects.get(player=self.player).current_acclaim)
        res = self.call('patch', url, rows(0))
        self.assertEqual([p['current_acclaim'] for p in res.json()['players']], [5_600_000, 0])
        self.assertEqual(PlayerEvaluation.objects.get(player=self.player).power, 101.5)
        self.assertEqual(
            sorted(EvaluationChange.objects.order_by('-pk').values_list('changes', flat=True)[:2]),
            [[['current_acclaim', None, 0]], [['current_acclaim', None, 5_600_000]]],
        )
        for bad in ({}, {'players': []}, {'players': [{'power': 1}]}, {'players': [{'id': self.player.pk, 'power': -1}]}):
            self.assertEqual(self.call('patch', url, bad).status_code, 400, bad)
        self.assertEqual(self.call('patch', url, {'players': [{'id': self.player.pk, 'power': 1}]}, self.nelly).status_code, 403)

    def test_the_superuser_lets_players_in(self):
        # the switch next to R4 in Hráči on /account – one for the estimate and the variables (Gether 14. 10. 2026)
        url = f'/api/kvk/reviewers/{self.player.pk}/'
        self.assertEqual(self.call('patch', url, {'evaluation_settings': 'yes'}).status_code, 400)
        self.assertEqual(self.call('patch', url, {'evaluation_settings': True}, self.nelly).status_code, 403)
        # the old table switch is gone
        self.assertEqual(self.call('patch', url, {'evaluator': True}).status_code, 400)
        self.assertEqual(self.nelly.get('/api/auth/me/').json()['user']['evaluation_settings'], False)
        res = self.call('patch', url, {'evaluation_settings': True})
        self.assertEqual(
            res.json(),
            {'id': self.player.pk, 'reviewer': False, 'approved': True, 'evaluation_settings': True, 'violations_manager': False, 'inactive': False},
        )
        rows = {p['id']: p for p in self.admin.get('/api/kvk/reviewers/').json()['players']}
        self.assertTrue(rows[self.player.pk]['evaluation_settings'])
        me = self.nelly.get('/api/auth/me/').json()['user']
        # the evaluators see the published overview too
        self.assertEqual((me['evaluation_settings'], me['evaluation_overview']), (True, True))
        # the page, the variables and the notes – of approved players only
        data = self.nelly.get('/api/evaluation/')
        self.assertEqual(data.status_code, 200)
        ids = {p['id'] for p in data.json()['players']}
        self.assertIn(self.player.pk, ids)
        self.assertNotIn(self.newbie.pk, ids)
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': {'a': 1}}, self.nelly).status_code, 200)
        self.assertEqual(self.call('patch', f'/api/evaluation/players/{self.player.pk}/', {'power': 90}, self.nelly).status_code, 200)
        self.assertEqual(self.call('patch', f'/api/evaluation/players/{self.newbie.pk}/', {'power': 90}, self.nelly).status_code, 404)
        bulk = {'players': [{'id': self.newbie.pk, 'power': 1}]}
        self.assertEqual(self.call('patch', '/api/evaluation/players/', bulk, self.nelly).status_code, 400)
        # the overview only (every approved player, Gether 23. 10. 2026): nothing of the evaluation itself
        self.call('patch', url, {'evaluation_settings': False})
        # the switch of the overview is gone
        self.assertEqual(self.call('patch', url, {'evaluation_overview': True}).status_code, 400)
        me = self.nelly.get('/api/auth/me/').json()['user']
        self.assertEqual((me['evaluation_settings'], me['evaluation_overview']), (False, True))
        self.assertEqual(self.nelly.get('/api/evaluation/').status_code, 403)
        self.assertEqual(self.nelly.get('/api/evaluation/overview/').status_code, 200)
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': {'a': 2}}, self.nelly).status_code, 403)
        self.assertEqual(self.call('patch', f'/api/evaluation/players/{self.player.pk}/', {'power': 80}, self.nelly).status_code, 403)
        self.assertEqual(self.call('put', '/api/evaluation/overview/', {'rows': []}, self.nelly).status_code, 403)
        # not approved: no way in
        self.newbie_client = self.login(self.newbie.user)
        self.assertEqual(self.newbie_client.get('/api/evaluation/overview/').status_code, 403)
        self.assertFalse(self.newbie_client.get('/api/auth/me/').json()['user']['evaluation_overview'])
        # the superuser counts as both
        me = self.admin.get('/api/auth/me/').json()['user']
        self.assertEqual((me['evaluation_settings'], me['evaluation_overview']), (True, True))

    def test_taking_the_approval_back_cuts_the_evaluation_off(self):
        """Approval is the one "cut off" switch: a player who loses it loses the evaluation too, the switches stay"""
        url = f'/api/kvk/reviewers/{self.player.pk}/'
        self.call('patch', url, {'evaluation_settings': True})
        self.call('patch', url, {'approved': False})
        self.player.refresh_from_db()
        self.assertTrue(self.player.evaluation_settings)
        me = self.nelly.get('/api/auth/me/').json()['user']
        self.assertEqual((me['evaluation_settings'], me['evaluation_overview']), (False, False))
        self.assertEqual(self.nelly.get('/api/evaluation/').status_code, 403)
        self.assertEqual(self.nelly.get('/api/evaluation/overview/').status_code, 403)
        self.assertEqual(self.call('put', '/api/evaluation/settings/', {'settings': {'a': 1}}, self.nelly).status_code, 403)
        self.assertEqual(self.call('put', '/api/evaluation/overview/', {'rows': []}, self.nelly).status_code, 403)
        # approved again: back in with no other click
        self.call('patch', url, {'approved': True, 'evaluation_settings': True})
        me = self.nelly.get('/api/auth/me/').json()['user']
        self.assertEqual((me['evaluation_settings'], me['evaluation_overview']), (True, True))
        self.assertEqual(self.nelly.get('/api/evaluation/').status_code, 200)
        self.assertEqual(self.nelly.get('/api/evaluation/overview/').status_code, 200)
        # the superuser does not depend on the approval
        Player.objects.filter(user__is_superuser=True).update(approved=False)
        me = self.admin.get('/api/auth/me/').json()['user']
        self.assertEqual((me['evaluation_settings'], me['evaluation_overview']), (True, True))
        self.assertEqual(self.admin.get('/api/evaluation/').status_code, 200)
        self.assertEqual(self.admin.get('/api/evaluation/overview/').status_code, 200)

    def test_the_required_acclaim_is_published_for_the_players(self):
        """Gether 14. 10. 2026: "Požadovaný acclaim" – a plain overview for the players, nothing to edit"""
        url = '/api/evaluation/overview/'
        self.assertEqual(Client().get(url).status_code, 403)
        self.assertEqual(self.admin.get(url).json(), {'published_at': None, 'rows': []})
        self.assertEqual(self.admin.get('/api/evaluation/').json()['overview'], {'published_at': None, 'rows': []})
        self.player.ingame_name = 'Nelly v hre'
        self.player.save()
        row = {'id': self.player.pk, 'marches': 3, 'missing': 1, 'required': 1_250_000, 'power': 101.5, 'recommended': 88.0}
        res = self.call('put', url, {'rows': [row]})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['rows'], [row])
        self.assertIsNotNone(res.json()['published_at'])
        # the evaluators see what was published next to the estimate
        self.assertEqual(self.admin.get('/api/evaluation/').json()['overview']['rows'], [row])
        # every approved player: the name in the game, the avatar and the numbers with the power – no marches
        data = self.nelly.get(url).json()
        self.assertEqual(
            data['rows'],
            [{**row, 'name': 'Nelly v hre', 'avatar_url': self.player.avatar_url, 'acclaim': None, 'you': True}],
        )
        self.assertFalse(self.admin.get(url).json()['rows'][0]['you'])
        # the acclaim reached so far – as it is now, not as published; an explicit 0 shows (Slim 30. 11. 2026)
        PlayerEvaluation.objects.update_or_create(player=self.player, defaults={'current_acclaim': 0})
        self.assertEqual(self.nelly.get(url).json()['rows'][0]['acclaim'], 0)
        PlayerEvaluation.objects.filter(player=self.player).update(current_acclaim=900_000)
        self.assertEqual(self.nelly.get(url).json()['rows'][0]['acclaim'], 900_000)
        # approved players only, each once, whole numbers in range – all or nothing
        for bad in (
            {},
            {'rows': 'x'},
            {'rows': [{**row, 'id': self.newbie.pk}]},
            {'rows': [{**row, 'id': 999999}]},
            {'rows': [row, row]},
            {'rows': [{**row, 'required': -1}]},
            {'rows': [{**row, 'required': 1.5}]},
            {'rows': [{**row, 'marches': 99}]},
            {'rows': [{**row, 'extra': 100}]},
            {'rows': [{**row, 'power': -1}]},
            {'rows': [{**row, 'power': '101'}]},
            {'rows': [{**row, 'recommended': 10_000}]},
            {'rows': [{'id': self.player.pk}]},
        ):
            self.assertEqual(self.call('put', url, bad).status_code, 400, bad)
        self.assertEqual(EvaluationSettings.load().overview, [row])
        # a player who loses the approval drops out of the overview
        self.player.approved = False
        self.player.save()
        self.assertEqual(self.admin.get(url).json()['rows'], [])
        # an empty list takes it back
        self.player.approved = True
        self.player.save()
        self.assertEqual(self.call('put', url, {'rows': []}).json(), {'published_at': None, 'rows': []})
        # no power written down, no march counted: null
        empty = {**row, 'power': None, 'recommended': None}
        self.assertEqual(self.call('put', url, {'rows': [empty]}).json()['rows'], [empty])

    def test_the_formations_of_the_commanders_live_in_the_database(self):
        """Gether 14. 10. 2026 (Slim: "nastaviť každého commandera, akú má mať formáciu")"""
        from guides.models import CommanderFormation

        CommanderFormation.objects.all().delete()
        CommanderFormation.objects.create(commander='Attila', formations=['wedge'])
        data = self.admin.get('/api/evaluation/').json()
        self.assertEqual(data['formations'], {'Attila': ['wedge']})
        version = data['formations_version']
        # saved with the variables when the page changed them, over the version it loaded: names like the roster, each
        # formation once, an empty list = any formation (the row goes away)
        formations = {'attila': [], 'IVAN IV': ['pincer', 'pincer', 'wedge']}
        body = {'settings': {'a': 1}, 'formations': formations, 'formations_version': version}
        res = self.call('put', '/api/evaluation/settings/', body)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['formations'], {'Ivan IV': ['pincer', 'wedge']})
        self.assertEqual(list(CommanderFormation.objects.values_list('commander', flat=True)), ['Ivan IV'])
        version = res.json()['formations_version']
        # changed meanwhile (the admin): a save over the old version is refused, nothing is saved
        CommanderFormation.objects.create(commander='Attila', formations=['arch'])
        res = self.call('put', '/api/evaluation/settings/', {**body, 'settings': {'z': 1}, 'formations_version': version})
        self.assertEqual((res.status_code, res.json()), (409, {'formations': 'stale'}))
        self.assertEqual(EvaluationSettings.load().data, {'a': 1})
        self.assertEqual(CommanderFormation.objects.count(), 2)
        # without them: they stay
        res = self.call('put', '/api/evaluation/settings/', {'settings': {}})
        self.assertEqual(res.json()['formations'], {'Attila': ['arch'], 'Ivan IV': ['pincer', 'wedge']})
        version = res.json()['formations_version']
        # a commander a march cannot name: nothing is saved
        body = {'settings': {'b': 2}, 'formations': {'Ivar': ['arch']}, 'formations_version': version}
        res = self.call('put', '/api/evaluation/settings/', body)
        self.assertEqual(res.json(), {'formations': 'unknown', 'names': ['Ivar']})
        self.assertEqual(EvaluationSettings.load().data, {})
        for bad in ('x', {'Attila': 'wedge'}, {'Attila': ['square']}, {'Attila': ['arch', 'v', 'delta']}):
            res = self.call('put', '/api/evaluation/settings/', {'settings': {}, 'formations': bad, 'formations_version': version})
            self.assertEqual(res.json(), {'formations': 'invalid'}, bad)
        # a player who only sees the overview may not
        self.assertEqual(self.call('put', '/api/evaluation/settings/', body, self.nelly).status_code, 403)

    def test_the_commander_pairs_live_in_the_database(self):
        # the table the migration put in (meta-rok.com + RoKBattles), the best first, each order its own row
        data = self.admin.get('/api/evaluation/').json()
        pairs, version = data['pairs'], data['pairs_version']
        self.assertIn(['Ivan IV', 'Achilles', 116], pairs)
        self.assertIn(['Achilles', 'Ivan IV', 92], pairs)
        self.assertEqual([p[2] for p in pairs], sorted((p[2] for p in pairs), reverse=True))
        # saved with the variables over the version loaded: the whole table, names like the roster, the best first;
        # an empty row and the same commander twice are left out
        rows = [['ivan iv', 'ACHILLES', 110.25], ['Attila', 'Achilles', 90], ['', '', 0], ['Attila', 'attila', 50]]
        res = self.call('put', '/api/evaluation/settings/', {'settings': {'a': 1}, 'pairs': rows, 'pairs_version': version})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['pairs'], [['Ivan IV', 'Achilles', 110.2], ['Attila', 'Achilles', 90]])
        self.assertEqual(list(CommanderPair.objects.values_list('primary', flat=True)), ['Ivan IV', 'Attila'])
        version = res.json()['pairs_version']
        # only what changed is written
        attila = CommanderPair.objects.get(primary='Attila')
        rows = [['Ivan IV', 'Achilles', 116], ['Attila', 'Achilles', 90]]
        res = self.call('put', '/api/evaluation/settings/', {'settings': {'a': 1}, 'pairs': rows, 'pairs_version': version})
        self.assertEqual(CommanderPair.objects.get(primary='Attila').updated_at, attila.updated_at)
        version = res.json()['pairs_version']
        # changed meanwhile (the admin): a save over the old version is refused, nothing is saved
        CommanderPair.objects.create(primary='Arthur Pendragon', secondary='Ivan IV', points=112)
        res = self.call('put', '/api/evaluation/settings/', {'settings': {'z': 1}, 'pairs': rows, 'pairs_version': version})
        self.assertEqual((res.status_code, res.json()), (409, {'pairs': 'stale'}))
        self.assertEqual(EvaluationSettings.load().data, {'a': 1})
        self.assertEqual(CommanderPair.objects.count(), 3)
        # without the table: the variables saved, the table stays and comes back as it is now
        res = self.call('put', '/api/evaluation/settings/', {'settings': {'c': 3}})
        self.assertEqual(len(res.json()['pairs']), 3)
        version = res.json()['pairs_version']
        # a commander a march cannot name: nothing is saved, the names come back
        rows = [['Ivan IV', 'Achilles', 100], ['Ivar', 'Achiles', 50]]
        res = self.call('put', '/api/evaluation/settings/', {'settings': {'b': 2}, 'pairs': rows, 'pairs_version': version})
        self.assertEqual(res.json(), {'pairs': 'unknown', 'names': ['Achiles', 'Ivar']})
        self.assertEqual(EvaluationSettings.load().data, {'c': 3})
        for bad in ('x', [['A', 'B']], [['Attila', 'Achilles', 600]], [['Attila', 'Achilles', True]]):
            res = self.call('put', '/api/evaluation/settings/', {'settings': {}, 'pairs': bad, 'pairs_version': version})
            self.assertEqual(res.json(), {'pairs': 'invalid'}, bad)
        self.assertEqual(CommanderPair.objects.count(), 3)


    def test_every_commander_of_the_pair_table_can_be_picked(self):
        # the commanders of our guides count too (Gonzalo de Cordoba, Gajah Mada are not in the roster of the client)
        sync_guides()
        commander_index._cache.clear()
        known = commander_names()
        names = {name for pair in CommanderPair.objects.all() for name in (pair.primary, pair.secondary)}
        self.assertTrue(names)
        self.assertEqual({name for name in names if known.get(fold(name)) != name}, set())

    def test_the_migration_keeps_rows_changed_on_the_page(self):
        seed = import_module('guides.migrations.0012_commander_pairs').seed
        CommanderPair.objects.all().delete()
        row = EvaluationSettings.load()
        row.data = {
            'pairs': {
                'rows': [
                    ['Qin Shi Huang', 'Zhuge Liang', 120],  # the spreadsheet's, untouched: the new table
                    ['Arthur Pendragon', 'Achilles', 95],  # changed on the page: kept
                    ['Ivan IV', 'Achilles', 70],  # added on the page: kept
                ],
                'curve': 2,
            },
            'acclaim': {'minimum': 1},
        }
        row.save()
        seed(django_apps, None)
        points = {(p.primary, p.secondary): float(p.points) for p in CommanderPair.objects.all()}
        self.assertEqual(points[('Qin Shi Huang', 'Zhuge Liang')], 118)
        self.assertEqual(points[('Arthur Pendragon', 'Achilles')], 95)
        self.assertEqual(points[('Ivan IV', 'Achilles')], 70)
        self.assertEqual(points[('Achilles', 'Ivan IV')], 92)
        self.assertEqual(EvaluationSettings.load().data, {'pairs': {'curve': 2}, 'acclaim': {'minimum': 1}})


@override_settings(STORAGES=PLAIN_STATIC)
class EquipmentRankingTests(TestCase):
    """"Top 5 equip" (Gether 19. 10. 2026): R4 and the superuser get the approved players' infantry, cavalry and archer
    marches and only the variables scoring the equipment and the armaments."""

    def setUp(self):
        cache.clear()
        self.r4 = make_player('11')
        self.r4.kvk_reviewer = True
        self.r4.save()
        self.player = make_player('12')
        self.player.ingame_name = 'Nelly CZ'
        self.player.save()
        self.newbie = make_player('13', approved=False)
        for player in (self.player, self.newbie):
            March.objects.create(player=player, position=1, kind='cavalry', primary='Attila', secondary='Achilles')
        March.objects.create(player=self.player, position=2, kind='leadership', primary='Charles Martel', secondary='Yi Seong-Gye')
        March.objects.create(player=self.player, position=3, kind='archer', primary='Yi Seong-Gye', secondary='Ashurbanipal')
        EvaluationSettings.objects.update_or_create(
            pk=1,
            defaults={'data': {
                'equipment': {'statsWeight': 0.2},
                'armaments': {'gold': 40},
                'marches': {'equipment': 0.6, 'armaments': 0.4, 'max': 5},
                'acclaim': {'benchmark': 5600000},
            }},
        )

    def get(self, user):
        client = Client()
        client.force_login(user)
        return client.get('/api/evaluation/equipment/')

    def test_r4_and_the_superuser_only(self):
        self.assertEqual(Client().get('/api/evaluation/equipment/').status_code, 403)
        self.assertEqual(self.get(self.player.user).status_code, 403)
        self.player.evaluation_settings = True
        self.player.save()
        self.assertEqual(self.get(self.player.user).status_code, 403)
        self.assertEqual(self.get(self.r4.user).status_code, 200)
        # taking the approval back cuts R4 off
        self.r4.approved = False
        self.r4.save()
        self.assertEqual(self.get(self.r4.user).status_code, 403)
        admin = make_player('14')
        admin.user.is_superuser = True
        admin.user.save()
        self.assertEqual(self.get(admin.user).status_code, 200)

    def test_open_field_marches_of_approved_players(self):
        KvkSignup.objects.create(player=self.player, role='rally', kind='cavalry', primary='Attila', secondary='Achilles')
        # a sign-up without troops chosen is left out; a player with a sign-up only is in
        KvkSignup.objects.create(player=self.player, role='garrison', kind='', primary='Attila')
        KvkSignup.objects.create(player=self.r4, role='garrison', kind='infantry', primary='Charles Martel')
        data = self.get(self.r4.user).json()
        # the player waiting is left out
        self.assertEqual([p['id'] for p in data['players']], [self.r4.pk, self.player.pk])
        self.assertEqual([(s['role'], s['kind']) for s in data['players'][0]['signups']], [('garrison', 'infantry')])
        self.assertEqual(data['players'][0]['marches'], [])
        row = data['players'][1]
        self.assertEqual([(s['role'], s['primary']) for s in row['signups']], [('rally', 'Attila')])
        self.assertEqual(row['name'], 'Nelly CZ')
        self.assertEqual([m['kind'] for m in row['marches']], ['cavalry', 'archer'])
        self.assertIn('gear', row['marches'][0])
        self.assertNotIn('power', row)
        # never the acclaim, the march count or the pairs
        self.assertEqual(
            data['settings'],
            {'equipment': {'statsWeight': 0.2}, 'armaments': {'gold': 40}, 'marches': {'equipment': 0.6, 'armaments': 0.4}},
        )

    def test_me_tells_the_reviewer(self):
        client = Client()
        client.force_login(self.r4.user)
        self.assertTrue(client.get('/api/auth/me/').json()['user']['reviewer'])
        client.force_login(self.player.user)
        self.assertFalse(client.get('/api/auth/me/').json()['user']['reviewer'])


class EvaluationAdminTests(TestCase):
    """The variables in the Django admin (Gether 13. 10. 2026) as readable JSON; the commander pairs as a table with
    many rows at once from a spreadsheet."""

    url = '/admin/accounts/evaluationsettings/'
    pairs = '/admin/guides/commanderpair/'

    def setUp(self):
        self.client.force_login(User.objects.create_superuser('boss', password='x'))

    def change_url(self):
        return f'{self.url}{EvaluationSettings.load().pk}/change/'

    def test_superuser_only(self):
        self.client.force_login(User.objects.create_user('r4', password='x', is_staff=True))
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.assertEqual(self.client.get(self.pairs).status_code, 403)
        self.assertEqual(self.client.get(f'{self.pairs}import/').status_code, 403)

    def test_the_variables_as_json(self):
        self.assertRedirects(self.client.get(self.url), self.change_url())
        self.assertEqual(self.client.get(f'{self.url}add/').status_code, 403)
        row = EvaluationSettings.load()
        row.data = {'acclaim': {'minimum': 150000}}
        row.save()
        self.assertContains(self.client.get(self.change_url()), '&quot;minimum&quot;: 150000')
        data = json.dumps({'acclaim': {'minimum': 120000}})
        self.assertEqual(self.client.post(self.change_url(), {'data': data}).status_code, 302)
        self.assertEqual(EvaluationSettings.load().data, {'acclaim': {'minimum': 120000}})
        for bad in ('[1]', json.dumps({'t': 'x' * 300}), '{'):
            self.assertEqual(self.client.post(self.change_url(), {'data': bad}).status_code, 200, bad)
        # empty = the page's defaults
        self.assertEqual(self.client.post(self.change_url(), {'data': ''}).status_code, 302)
        self.assertEqual(EvaluationSettings.load().data, {})

    def test_pairs_one_by_one(self):
        page = self.client.get(self.pairs)
        self.assertContains(page, 'Ivan IV')
        self.assertContains(page, 'Vložiť z Excelu')
        new = {'primary': 'ivar the boneless', 'secondary': 'achilles', 'points': '60'}
        self.assertEqual(self.client.post(f'{self.pairs}add/', new).status_code, 302)
        self.assertTrue(CommanderPair.objects.filter(primary='Ivar the Boneless', secondary='Achilles', points=60).exists())
        # a name a march cannot have, the same commander twice, a pair already there, too many points
        for data in (
            {'primary': 'Ivar', 'secondary': 'Achilles', 'points': '60'},
            {'primary': 'Achilles', 'secondary': 'Achilles', 'points': '60'},
            {'primary': 'Ivan IV', 'secondary': 'Achilles', 'points': '60'},
            {'primary': 'Attila', 'secondary': 'Hector', 'points': '501'},
        ):
            self.assertEqual(self.client.post(f'{self.pairs}add/', data).status_code, 200, data)

    def test_points_saved_from_the_list(self):
        # a row whose commander is not pickable (any more) does not stop a save of the points from the list
        CommanderPair.objects.all().delete()
        good = CommanderPair.objects.create(primary='Ivan IV', secondary='Achilles', points=116)
        old = CommanderPair.objects.create(primary='Mulan', secondary='Achilles', points=40)
        form = {
            'form-TOTAL_FORMS': '2',
            'form-INITIAL_FORMS': '2',
            'form-0-id': str(good.pk),
            'form-0-points': '110',
            'form-1-id': str(old.pk),
            'form-1-points': '30',
            '_save': 'Uložiť',
        }
        self.assertEqual(self.client.post(self.pairs, form).status_code, 302)
        self.assertEqual(sorted(CommanderPair.objects.values_list('points', flat=True)), [30, 110])

    def test_a_page_opened_before_somebody_elses_change_does_not_undo_it(self):
        CommanderPair.objects.all().delete()
        mine = CommanderPair.objects.create(primary='Ivan IV', secondary='Achilles', points=116)
        theirs = CommanderPair.objects.create(primary='Attila', secondary='Achilles', points=40)

        def hidden(url):
            page = self.client.get(url).content.decode()
            tags = re.findall(r'<input type="hidden"[^>]*>', page)
            return {re.search('name="([^"]*)"', t)[1]: (re.search('value="([^"]*)"', t) or ['', ''])[1] for t in tags}

        listed, sheet, variables = hidden(self.pairs), hidden(f'{self.pairs}import/'), hidden(self.change_url())
        # an evaluator saves on /evaluation meanwhile
        CommanderPair.objects.filter(pk=theirs.pk).update(points=95)
        row = EvaluationSettings.load()
        row.data = {'acclaim': {'minimum': 1}}
        row.save()
        # the list: only the points changed on it
        form = {k: v for k, v in listed.items() if k.startswith(('form-', 'initial-form-'))}
        order = {form[f'form-{i}-id']: i for i in range(2)}
        form |= {f'form-{order[str(mine.pk)]}-points': '110', f'form-{order[str(theirs.pk)]}-points': '40', '_save': 'x'}
        self.assertEqual(self.client.post(self.pairs, form).status_code, 302)
        self.assertEqual(dict(CommanderPair.objects.values_list('primary', 'points')), {'Ivan IV': 110, 'Attila': 95})
        # the whole table and the variables: refused
        data = {'lines': 'Ivan IV; Achilles; 116', 'replace': 'on', 'version': sheet['version']}
        self.assertContains(self.client.post(f'{self.pairs}import/', data), 'medzitým niekto zmenil')
        self.assertEqual(CommanderPair.objects.count(), 2)
        data = {'data': '{}', 'version': variables['version']}
        self.assertContains(self.client.post(self.change_url(), data), 'medzitým niekto zmenil')
        self.assertEqual(EvaluationSettings.load().data, {'acclaim': {'minimum': 1}})
        # opened again: saved
        data['version'] = hidden(self.change_url())['version']
        self.assertEqual(self.client.post(self.change_url(), data).status_code, 302)
        data = {'lines': 'Ivan IV; Achilles; 116', 'replace': 'on', 'version': hidden(f'{self.pairs}import/')['version']}
        self.assertEqual(self.client.post(f'{self.pairs}import/', data).status_code, 302)
        self.assertEqual(CommanderPair.objects.count(), 1)

    def test_many_pairs_from_a_spreadsheet(self):
        self.assertContains(self.client.get(f'{self.pairs}import/'), 'Ivan IV; Achilles; 116')
        # a tab from a spreadsheet, a decimal comma, any case: new pairs added, others' points changed, the rest stays
        lines = 'Achilles\tIvar the Boneless\t80\nivan iv; achilles; 99,5\n\n'
        self.assertEqual(self.client.post(f'{self.pairs}import/', {'lines': lines}).status_code, 302)
        points = {(p.primary, p.secondary): float(p.points) for p in CommanderPair.objects.all()}
        self.assertEqual(points[('Achilles', 'Ivar the Boneless')], 80)
        self.assertEqual(points[('Ivan IV', 'Achilles')], 99.5)
        self.assertEqual(points[('Achilles', 'Ivan IV')], 92)
        # errors by line, nothing saved
        bad = 'Atila; Achilles; 90\nAttila; Achilles\nAttila; Achilles; x\nAttila; Achilles; 900\nAttila; attila; 50'
        response = self.client.post(f'{self.pairs}import/', {'lines': bad, 'replace': 'on'})
        for error in ('1. riadok: neznámy commander „Atila“', '2. riadok', '3. riadok', '4. riadok', '5. riadok: primárny'):
            self.assertContains(response, error)
        self.assertGreater(CommanderPair.objects.count(), 100)
        # the whole table replaced
        self.client.post(f'{self.pairs}import/', {'lines': 'Attila; Achilles; 90', 'replace': 'on'})
        self.assertEqual(list(CommanderPair.objects.values_list('primary', 'secondary')), [('Attila', 'Achilles')])


class DeltaInscriptionsMigrationTests(TestCase):
    """The second Delta armaments (Gether 29. 10. 2026): their inscriptions go into a saved tier list"""

    delta_ii = staticmethod(import_module('accounts.migrations.0050_delta_ii_inscriptions').delta_ii)

    def test_adds_the_new_names_and_keeps_tiers_set_on_the_page(self):
        row = EvaluationSettings.load()
        row.data = {'armaments': {'inscriptions': {'Flurry': 'S', 'Surge': 'B'}, 'gold': 50}}
        row.save()
        self.delta_ii(django_apps, None)
        self.delta_ii(django_apps, None)  # once only
        tiers = EvaluationSettings.load().data['armaments']['inscriptions']
        self.assertEqual((tiers['Flurry'], tiers['Surge'], tiers['Raging Tide'], tiers['Driven']), ('S', 'B', 'S+', 'A+'))
        self.assertEqual(len(tiers), 9)

    def test_leaves_variables_without_a_tier_list_alone(self):
        row = EvaluationSettings.load()
        row.data = {'armaments': {'gold': 50}}
        row.save()
        self.delta_ii(django_apps, None)
        self.assertEqual(EvaluationSettings.load().data, {'armaments': {'gold': 50}})



class DeltaLikeWedgeMigrationTests(TestCase):
    """Gether 3. 11. 2026: Delta 2.0 scores like Wedge 2.0 and Pincer 2.0 – S 50, B 30, C 20; S+ and A+ are gone"""

    migrate = staticmethod(import_module('accounts.migrations.0054_delta_ii_like_wedge_ii').delta_like_wedge)

    def test_moves_the_delta_names_and_drops_the_old_tiers(self):
        row = EvaluationSettings.load()
        row.data = {
            'armaments': {
                'inscriptions': {'Raging Tide': 'S+', 'Surge': 'A+', 'Steady': 'A+', 'Driven': 'B', 'Charge': 'S+'},
                'tiers': {'S+': 55, 'S': 50, 'A+': 45},
            }
        }
        row.save()
        self.migrate(django_apps, None)
        self.migrate(django_apps, None)
        armaments = EvaluationSettings.load().data['armaments']
        # a Delta name set by hand to another tier stays; another S+ becomes S
        self.assertEqual(
            armaments['inscriptions'], {'Raging Tide': 'S', 'Surge': 'B', 'Steady': 'C', 'Driven': 'B', 'Charge': 'S'}
        )
        self.assertEqual(armaments['tiers'], {'S': 50})
