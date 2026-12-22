import json
from datetime import UTC, datetime
from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.test import TestCase, override_settings

from accounts import discord_bot
from accounts.test_reminders import make_player

from . import discord, events
from .models import EVENING_BEFORE, EventNotification, EventRun, EventVariant, KingdomEvent

DAY = 24 * 60


def utc(*args):
    return datetime(*args, tzinfo=UTC)


# Thursday 29 October 2026, 12:00 UTC
NOW = utc(2026, 10, 29, 12)


@override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook')
@mock.patch('django.utils.timezone.now', return_value=NOW)
class ChannelApiTests(TestCase):
    """The superadmin's channel reminders on /pripomienky (Gether 29. 10. 2026): any times like a player's own,
    @everyone, the same rows the worker sends."""

    def setUp(self):
        self.gh = KingdomEvent.objects.create(
            name_sk='20 GH', starts_at=utc(2026, 10, 30), repeat_days=14, duration_minutes=2 * DAY, notify_discord=False
        )
        self.url = f'/api/events/channel/{self.gh.pk}/'

    def call(self, method, url, data=None):
        return getattr(self.client, method)(url, json.dumps(data or {}), content_type='application/json')

    def login(self):
        self.client.force_login(User.objects.create_superuser('gether', password='x'))

    def test_only_a_superuser(self, _now):
        self.assertEqual(self.client.get('/api/events/channel/').status_code, 403)
        User.objects.create_user('player', password='x')
        self.client.login(username='player', password='x')
        self.assertEqual(self.client.get('/api/events/channel/').status_code, 403)
        self.assertEqual(self.call('put', self.url, {'offsets': [10]}).status_code, 403)
        self.gh.refresh_from_db()
        self.assertFalse(self.gh.notify_discord)

    def test_lists_active_events_with_the_channel_times(self, _now):
        self.login()
        KingdomEvent.objects.create(name_sk='Vypnutý', starts_at=utc(2026, 11, 1), is_active=False)
        hidden = KingdomEvent.objects.create(
            name_sk='Skrytý',
            starts_at=utc(2026, 11, 2),
            show_on_web=False,
            reminders=[EVENING_BEFORE, 60],
            notify_discord=True,
        )
        data = self.client.get('/api/events/channel/').json()
        self.assertTrue(data['webhook'])
        rows = {row['name_sk']: row for row in data['events']}
        self.assertEqual(list(rows), ['20 GH', 'Skrytý'])
        self.assertIsNone(rows['20 GH']['offsets'])
        self.assertEqual(rows['Skrytý']['offsets'], [EVENING_BEFORE, 60])
        self.assertEqual((rows['Skrytý']['id'], rows['Skrytý']['everyone']), (hidden.pk, False))
        self.assertIn(15, rows['20 GH']['offered'])

    def test_a_change_beside_another_one_keeps_it(self, _now):
        self.login()
        real = KingdomEvent.save

        def meanwhile(event, *args, **kwargs):
            # @everyone was taken off by another request between the read and the save of this one
            KingdomEvent.objects.filter(pk=event.pk).update(mention_everyone=False)
            real(event, *args, **kwargs)

        KingdomEvent.objects.filter(pk=self.gh.pk).update(mention_everyone=True)
        with mock.patch.object(KingdomEvent, 'save', meanwhile):
            self.assertEqual(self.call('put', self.url, {'offsets': [10]}).status_code, 200)
        self.gh.refresh_from_db()
        self.assertEqual((self.gh.mention_everyone, self.gh.reminders), (False, [10]))

    def test_the_tab_knows_that_the_channel_was_on_before(self, _now):
        """@everyone is only suggested for the first switch-on, also after a reload of the page."""
        self.login()
        used = lambda: self.client.get('/api/events/channel/').json()['events'][0]['used']  # noqa: E731
        self.assertFalse(used())
        self.call('put', self.url, {'offsets': [10], 'everyone': True})
        self.call('patch', self.url, {'everyone': False})
        self.call('delete', self.url)
        self.assertTrue(used())

    def test_an_event_with_six_times_can_be_switched_on_again(self, _now):
        self.login()
        times = [DAY, EVENING_BEFORE, 180, 60, 30, 15]
        self.gh.reminders = times
        self.gh.save()
        self.assertEqual(self.call('put', self.url, {'offsets': times}).status_code, 200)
        self.gh.refresh_from_db()
        self.assertEqual((self.gh.notify_discord, len(self.gh.reminders)), (True, 6))
        self.assertEqual(self.call('put', self.url, {'offsets': [*times, 5]}).status_code, 400)

    def test_put_sets_any_times_with_everyone_and_plans_them(self, _now):
        self.login()
        response = self.call('put', self.url, {'offsets': [10, EVENING_BEFORE], 'everyone': True})
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual((response.json()['offsets'], response.json()['everyone']), ([EVENING_BEFORE, 10], True))
        self.gh.refresh_from_db()
        self.assertTrue(self.gh.notify_discord and self.gh.mention_everyone)
        sent = sorted(EventNotification.objects.filter(event=self.gh).values_list('send_at', flat=True))
        # 18:00 in Bratislava (17:00 UTC in winter) the day before and 10 minutes before 00:00 UTC
        self.assertEqual(sent, [utc(2026, 10, 29, 17), utc(2026, 10, 29, 23, 50)])

    def test_bad_times_are_refused(self, _now):
        self.login()
        for offsets in ([], [-5], [10] * 2 + [1, 2, 3, 4, 5], 'x'):
            self.assertEqual(self.call('put', self.url, {'offsets': offsets}).status_code, 400, offsets)
        self.assertEqual(self.call('patch', self.url, {'everyone': 'maybe'}).status_code, 400)

    def test_patch_everyone_keeps_the_planned_rows(self, _now):
        self.login()
        self.call('put', self.url, {'offsets': [10]})
        planned = list(EventNotification.objects.values_list('pk', flat=True))
        response = self.call('patch', self.url, {'everyone': True})
        self.assertTrue(response.json()['everyone'])
        self.assertEqual(list(EventNotification.objects.values_list('pk', flat=True)), planned)

    def test_delete_switches_the_channel_off_and_drops_pending_rows(self, _now):
        self.login()
        self.call('put', self.url, {'offsets': [10, 60]})
        self.assertTrue(EventNotification.objects.exists())
        self.assertEqual(self.call('delete', self.url).status_code, 204)
        self.gh.refresh_from_db()
        self.assertFalse(self.gh.notify_discord)
        self.assertEqual(self.gh.reminders, [60, 10])
        self.assertFalse(EventNotification.objects.filter(status=EventNotification.Status.PENDING).exists())
        self.assertIsNone(self.client.get('/api/events/channel/').json()['events'][0]['offsets'])

    def test_inactive_event_is_404(self, _now):
        self.login()
        self.gh.is_active = False
        self.gh.save()
        self.assertEqual(self.call('put', self.url, {'offsets': [10]}).status_code, 404)


@override_settings(
    DISCORD_WEBHOOK_URL='https://discord.test/hook', DISCORD_BOT_TOKEN='bot', DISCORD_EVENT_ROLE_ID='42'
)
@mock.patch('django.utils.timezone.now', return_value=NOW)
@mock.patch('accounts.discord_bot.send_dm')
class ChannelPreviewTests(TestCase):
    """"Poslať ukážku mne": the next run's channel message privately to the superadmin, without any ping, nothing
    stored (critic 2. 11. 2026)."""

    def setUp(self):
        self.gh = KingdomEvent.objects.create(
            name_sk='20 GH', starts_at=utc(2026, 10, 30), repeat_days=14, duration_minutes=2 * DAY,
            reminders=[10], notify_discord=True, mention_everyone=True, mention_role=True,
            message='{name} začína {start} ({relative}).',
        )
        variant = EventVariant.objects.create(event=self.gh, name_sk='Training Day', max_reward_sk='8 100 min')
        EventRun.objects.create(event=self.gh, start=utc(2026, 10, 30), variant=variant)
        self.url = f'/api/events/channel/{self.gh.pk}/preview/'
        cache.clear()
        self.addCleanup(cache.clear)
        player = make_player('80351110224678999')
        player.user.is_superuser = True
        player.user.save()
        self.client.force_login(player.user)

    def test_sends_the_channel_embed_without_pings_and_stores_nothing(self, send_dm, _now):
        rows = EventNotification.objects.count()
        response = self.client.post(self.url)
        self.assertEqual((response.status_code, response.json()), (200, {'ok': True}))
        self.assertEqual(EventNotification.objects.count(), rows)
        discord_id, body = send_dm.call_args.args
        self.assertEqual(discord_id, '80351110224678999')
        self.assertEqual(set(body), {'content', 'allowed_mentions'})
        self.assertNotIn('@everyone', str(body))
        self.assertNotIn('<@&', str(body))
        # the same one line as the channel gets, led by "Ukážka:" – "o …" counted from now, when the preview goes out
        # (Gether 13. 11. 2026: "o 15 min" in a preview sent 11 h ahead), not from the planned send time
        self.assertEqual(
            body['content'],
            'Ukážka: 20 GH začína piatok 30. októbra 2026 o 01:00 (o 12 h). Typ: Training Day, max. odmena 8 100 min.',
        )
        events.plan_reminders(now=NOW)
        row = EventNotification.objects.get(event=self.gh)
        with mock.patch('django.utils.timezone.now', return_value=row.send_at):
            planned = discord.build_payload(row)
        self.assertIn('(o 10 min). Typ: Training Day', planned['content'])

    def test_errors(self, send_dm, _now):
        irregular = KingdomEvent.objects.create(name_sk='Silk Road', starts_at=utc(2026, 10, 1), irregular=True)
        response = self.client.post(f'/api/events/channel/{irregular.pk}/preview/')
        self.assertEqual((response.status_code, response.json()), (400, {'reason': 'no_date'}))
        with override_settings(DISCORD_BOT_TOKEN=''):
            self.assertEqual(self.client.post(self.url).status_code, 503)
        send_dm.side_effect = discord_bot.BotError('no', blocked=True)
        self.assertEqual(self.client.post(self.url).json(), {'reason': 'blocked'})
        # signed in by password: no Discord ID to write to
        self.client.force_login(User.objects.create_superuser('gether', password='x'))
        response = self.client.post(self.url)
        self.assertEqual((response.status_code, response.json()), (400, {'reason': 'no_discord'}))

    def test_six_a_minute(self, send_dm, _now):
        codes = [self.client.post(self.url).status_code for _ in range(7)]
        self.assertEqual(codes, [200] * 6 + [429])


class ChannelMessageTests(TestCase):
    def notification(self, **event):
        gh = KingdomEvent.objects.create(**{'name_sk': '20 GH', 'starts_at': utc(2026, 10, 30), **event})
        return EventNotification(title='20 GH', send_at=NOW, event=gh, event_start=gh.starts_at)

    @override_settings(DISCORD_EVENT_ROLE_ID='42')
    def test_everyone_wins_over_the_role(self):
        payload = discord.build_payload(self.notification(mention_everyone=True))
        self.assertTrue(payload['content'].startswith('@everyone **20 GH** začína '), payload['content'])
        self.assertEqual(payload['allowed_mentions'], {'parse': ['everyone']})
        payload = discord.build_payload(self.notification(name_sk='MGE'))
        self.assertTrue(payload['content'].startswith('<@&42> '), payload['content'])
        self.assertEqual(payload['allowed_mentions']['parse'], [])

    def test_any_minutes_up_to_a_week_or_the_evening_before(self):
        event = KingdomEvent(name_sk='MGE', starts_at=NOW, reminders=[10, 5, EVENING_BEFORE, 7 * DAY])
        event.full_clean()
        for bad in ([7 * DAY + 1], [10, 10], [-1], [1, 2, 3, 4, 5, 6, 7]):
            event.reminders = bad
            with self.assertRaises(ValidationError):
                event.full_clean()


class ChannelOffMigrationTests(TestCase):
    channel_off = staticmethod(__import__('importlib').import_module('kingdom.migrations.0023_channel_off_by_default').channel_off)

    def test_switches_the_channel_off_except_events_set_with_everyone(self):
        from django.apps import apps

        default = KingdomEvent.objects.create(name_sk='MGE', starts_at=utc(2026, 11, 2), notify_discord=True)
        chosen = KingdomEvent.objects.create(
            name_sk='20 GH', starts_at=utc(2026, 10, 30), notify_discord=True, mention_everyone=True, reminders=[10]
        )
        planned = EventNotification.objects.create(title='MGE', send_at=NOW, event=default, occurrence_start=NOW)
        sent = EventNotification.objects.create(
            title='MGE', send_at=NOW, event=default, status=EventNotification.Status.SENT, occurrence_start=NOW,
            offset_minutes=60,
        )
        kept = EventNotification.objects.create(title='20 GH', send_at=NOW, event=chosen, occurrence_start=NOW)
        self.channel_off(apps, None)
        default.refresh_from_db()
        chosen.refresh_from_db()
        self.assertEqual((default.notify_discord, chosen.notify_discord), (False, True))
        self.assertEqual(set(EventNotification.objects.values_list('pk', flat=True)), {sent.pk, kept.pk})
        self.assertNotEqual(planned.pk, kept.pk)
        self.assertFalse(KingdomEvent(name_sk='Nový', starts_at=NOW).notify_discord)
