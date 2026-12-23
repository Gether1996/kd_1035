"""The profile saved while something else writes the same player, and what a deleted account leaves (/api/auth/me/)."""

from unittest import mock

from django.contrib.auth.models import User
from django.test import TestCase

from .models import EvaluationSettings, Player
from .serializers import ProfileSerializer, ReminderSettingsSerializer


class ProfileRaceTests(TestCase):
    def setUp(self):
        user = User.objects.create(username='discord_1')
        self.player = Player.objects.create(user=user, discord_id='1', username='nelly', ingame_name='Nelly', vip=10)

    def save(self, serializer, data):
        form = serializer(self.player, data=data, partial=True)
        form.is_valid(raise_exception=True)
        form.save()
        return Player.objects.get()

    def test_only_the_fields_sent_are_written(self):
        # read before the superadmin approved the player and another request saved the name
        Player.objects.update(approved=True, kvk_reviewer=True, ingame_name='Nelly II')
        player = self.save(ProfileSerializer, {'vip': 12})
        self.assertEqual((player.approved, player.kvk_reviewer, player.ingame_name, player.vip), (True, True, 'Nelly II', 12))
        self.assertIsNotNone(player.stats_updated_at)
        player = self.save(ReminderSettingsSerializer, {'discord': False})
        self.assertEqual((player.approved, player.remind_discord), (True, False))

    def test_a_player_without_discord_keeps_signing_in_with_the_new_name(self):
        Player.objects.update(discord_id=None, login='nelly')
        self.player.refresh_from_db()
        player = self.save(ProfileSerializer, {'ingame_name': 'Nelly Nová'})
        self.assertEqual((player.ingame_name, player.login), ('Nelly Nová', 'nelly nová'))

    def test_two_players_taking_the_same_name_at_the_same_moment(self):
        Player.objects.update(discord_id=None, login='nelly')
        other = User.objects.create(username='local_2')
        Player.objects.create(user=other, ingame_name='Methiu', login='methiu')
        self.client.force_login(self.player.user)
        # the other one saved it between this request's check and its save
        with mock.patch('accounts.local_auth.name_taken', return_value=False):
            refused = self.client.patch('/api/auth/me/', {'ingame_name': 'Methiu'}, content_type='application/json')
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(refused.json(), {'ingame_name': ['name_taken']})
        self.assertEqual(Player.objects.get(pk=self.player.pk).ingame_name, 'Nelly')

    def test_a_deleted_account_leaves_the_published_overview(self):
        row = EvaluationSettings.load()
        row.overview = [{'id': self.player.pk, 'power': 80}, {'id': self.player.pk + 1, 'power': 90}]
        row.save()
        self.player.delete_account()
        self.assertEqual([r['id'] for r in EvaluationSettings.load().overview], [row.overview[1]['id']])
        self.assertFalse(User.objects.exists())
