import gzip
import io
import os
import json
import sqlite3
import tarfile
import tempfile
import time
from contextlib import ExitStack
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from unittest import mock

from django.contrib.auth.models import User
from django.core.exceptions import NON_FIELD_ERRORS, ValidationError
from django.db import IntegrityError, transaction
from django.test import SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from accounts.models import EventReminder, Player
from guides.models import Guide

from . import backups, discord, event_icons, events
from .admin import local_time, repeat_text
from .models import EVENING_BEFORE, TWIN_EVENT_ERROR, Alliance, EventNotification, KingdomEvent, SocialLink

Status = EventNotification.Status


def utc(*args):
    return datetime(*args, tzinfo=UTC)


class ApiTests(TestCase):
    def test_health(self):
        self.assertEqual(self.client.get('/api/health/').json(), {'status': 'ok'})

    def test_alliances_hide_inactive(self):
        Alliance.objects.create(tag='OFF', name='Hidden', is_active=False)
        data = self.client.get('/api/alliances/').json()
        self.assertEqual([a['tag'] for a in data], ['CS35'])  # seeded by migration
        self.assertEqual(set(data[0]), {'id', 'tag', 'name', 'officers'})
        self.assertEqual([o['name'] for o in data[0]['officers']], ['Methiu von CzF', 'Gether', 'Hefarion'])

    def test_officer_focus(self):
        # the seeded officers have no focus yet (nothing invented); the admin fills it in
        officers = Alliance.objects.get(tag='CS35').officers.all()
        self.assertEqual({(o.focus_sk, o.focus_cs) for o in officers}, {('', '')})
        officers.filter(name='Gether').update(focus_sk='Web, eventy', focus_cs='Web, eventy')
        data = self.client.get('/api/alliances/').json()[0]['officers']
        self.assertEqual(
            set(data[0]),
            {'name', 'title_sk', 'title_cs', 'title_en', 'focus_sk', 'focus_cs', 'focus_en', 'discord_id', 'discord_username'},
        )
        self.assertEqual([(o['focus_sk'], o['focus_cs']) for o in data], [('', ''), ('Web, eventy', 'Web, eventy'), ('', '')])

    def test_links_hide_inactive(self):
        # both links are seeded by migration
        SocialLink.objects.filter(platform='facebook').update(is_active=False)
        self.assertEqual(self.client.get('/api/links/').json(), [{'platform': 'discord', 'url': 'https://discord.gg/NhwP6y9ssM'}])


@override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook', DISCORD_EVENT_ROLE_ID='42')
class DiscordTests(TestCase):
    def make(self, minutes_ago=1, **kwargs):
        return EventNotification.objects.create(
            title='MGE', send_at=timezone.now() - timedelta(minutes=minutes_ago), **kwargs
        )

    def test_a_wrong_webhook_address_is_never_quoted(self):
        event = EventNotification.objects.create(title='Ruins', send_at=timezone.now())
        with override_settings(DISCORD_WEBHOOK_URL='discord.com/api/webhooks/1/SECRET'), self.assertLogs('kingdom', 'WARNING') as logs:
            self.assertFalse(discord.deliver(event))
        event.refresh_from_db()
        self.assertIn('webhook', event.error)
        self.assertNotIn('SECRET', event.error + '\n'.join(logs.output))

    def test_sends_only_due_notifications(self):
        due = self.make()
        later = self.make(minutes_ago=-60)
        with mock.patch.object(discord, 'post') as post:
            self.assertEqual(discord.send_due(), 1)
        post.assert_called_once_with(due)
        due.refresh_from_db()
        later.refresh_from_db()
        self.assertEqual(due.status, EventNotification.Status.SENT)
        self.assertIsNotNone(due.sent_at)
        self.assertEqual(later.status, EventNotification.Status.PENDING)

    def planned(self, reminders, lead=timedelta(minutes=12)):
        """An event starting in `lead` with its reminders planned long ago and none sent (the worker was down)"""
        start = (timezone.now() + lead).replace(microsecond=0)
        event = KingdomEvent.objects.create(
            name_sk='Silk Road',
            message='{name} {relative}',
            starts_at=start,
            reminders=reminders,
            notify_discord=True,
            mention_everyone=True,
        )
        events.plan_reminders(now=start - timedelta(hours=30), events=KingdomEvent.objects.filter(pk=event.pk))
        return event

    def test_after_an_outage_one_message_of_a_run_not_two(self):
        event = self.planned([60, 15])
        with mock.patch.object(discord, 'post') as post:
            self.assertEqual(discord.send_due(), 1)
        self.assertEqual(post.call_args.args[0].offset_minutes, 15)
        states = dict(event.notifications.values_list('offset_minutes', 'status'))
        self.assertEqual(states, {60: EventNotification.Status.CANCELLED, 15: EventNotification.Status.SENT})
        self.assertEqual(events.plan_reminders(), 0)  # the dropped one is not planned again

    def test_a_text_edited_by_hand_still_goes_out_beside_the_other(self):
        event = self.planned([60, 15])
        event.notifications.filter(offset_minutes=60).update(message='Prineste gemy')
        with mock.patch.object(discord, 'post') as post:
            self.assertEqual(discord.send_due(), 2)
        self.assertEqual(post.call_count, 2)

    def test_an_edit_reaches_a_message_that_waits_for_discord(self):
        event = self.planned([60, 15])
        event.name_sk, event.reminders = 'Silk Road II', [15]
        event.save()
        events.replan(event)
        with mock.patch.object(discord, 'post') as post:
            self.assertEqual(discord.send_due(), 1)
        self.assertEqual(post.call_args.args[0].title, 'Silk Road II')
        self.assertIn('Silk Road II', discord.message_text(post.call_args.args[0]))
        self.assertEqual(event.notifications.get(offset_minutes=60).status, EventNotification.Status.CANCELLED)

    def test_failure_is_stored(self):
        n = self.make()
        with mock.patch.object(discord, 'post', side_effect=discord.DiscordError('boom')):
            discord.send_due()
        n.refresh_from_db()
        self.assertEqual((n.status, n.error, n.sent_at), (EventNotification.Status.FAILED, 'boom', None))

    def test_discord_down_is_tried_again_on_the_next_tick(self):
        first, second = self.make(minutes_ago=2), self.make()
        down = discord.DiscordError('Discord odpovedal 502', temporary=True)
        with mock.patch.object(discord, 'post', side_effect=down) as post:
            self.assertEqual(discord.send_due(), 0)
        post.assert_called_once_with(first)  # the tick stops at the first one
        first.refresh_from_db()
        self.assertEqual((first.status, first.error), (EventNotification.Status.PENDING, 'Discord odpovedal 502'))
        with mock.patch.object(discord, 'post') as post:
            self.assertEqual(discord.send_due(), 2)
        first.refresh_from_db()
        second.refresh_from_db()
        self.assertEqual((first.status, second.status), (EventNotification.Status.SENT, EventNotification.Status.SENT))
        # still down past MAX_DELAY: given up with the reason
        late = self.make(minutes_ago=7 * 60, error='Discord odpovedal 502')
        with mock.patch.object(discord, 'post') as post:
            discord.send_due()
        post.assert_not_called()
        late.refresh_from_db()
        self.assertEqual((late.status, late.error), (EventNotification.Status.FAILED, 'Zmeškaná – Discord odpovedal 502'))

    def test_no_answer_after_sending_is_never_retried(self):
        import urllib.error

        with mock.patch('urllib.request.urlopen', side_effect=urllib.error.URLError('refused')):
            with self.assertRaises(discord.DiscordError) as before:
                discord.send({}, 'https://discord.test/hook')
        self.assertTrue(before.exception.temporary)  # nothing was sent: try again
        import http.client

        for error in (TimeoutError('read timed out'), ConnectionResetError(), http.client.IncompleteRead(b'')):
            with mock.patch('urllib.request.urlopen', side_effect=error):
                with self.assertRaises(discord.DiscordError) as after:
                    discord.send({}, 'https://discord.test/hook')
            self.assertFalse(after.exception.temporary)  # it may be in the channel: no second ping
            self.assertIn(discord.UNCERTAIN, str(after.exception))

    def test_an_error_answer_that_cannot_be_read(self):
        import io
        import urllib.error

        class Broken(io.BytesIO):
            def read(self, *args):
                raise TimeoutError('read timed out')

        error = urllib.error.HTTPError('https://discord.test/hook', 502, 'Bad Gateway', {}, Broken())
        n = self.make()
        with override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook'):
            with mock.patch('urllib.request.urlopen', side_effect=error):
                discord.send_due()
        n.refresh_from_db()
        # the 502 still counts as temporary: back to pending for the next tick, never left as sent
        self.assertEqual((n.status, n.sent_at), (EventNotification.Status.PENDING, None))
        self.assertIn('502', n.error)
        # anything unexpected while posting: failed, not sent
        with mock.patch.object(discord, 'post', side_effect=RuntimeError('boom')):
            with self.assertRaises(RuntimeError):
                discord.deliver(n)
        n.refresh_from_db()
        self.assertEqual(n.status, EventNotification.Status.FAILED)

    def test_sent_early_by_hand_while_discord_is_down_it_still_goes_at_its_time(self):
        n = self.make(minutes_ago=-240)
        for error, status in (
            (discord.DiscordError('503', temporary=True), EventNotification.Status.PENDING),
            (discord.DiscordError(discord.UNCERTAIN), EventNotification.Status.FAILED),
        ):
            with mock.patch.object(discord, 'post', side_effect=error):
                self.assertFalse(discord.deliver(n))
            n.refresh_from_db()
            self.assertEqual((n.status, n.sent_at), (status, None))

    def test_a_row_sent_or_deleted_meanwhile_is_not_sent_again(self):
        n = self.make()
        EventNotification.objects.filter(pk=n.pk).update(status=EventNotification.Status.SENT)
        with mock.patch.object(discord, 'post') as post:
            self.assertFalse(discord.deliver(n))
        post.assert_not_called()
        other = self.make()

        def delete(notification):
            EventNotification.objects.filter(pk=notification.pk).delete()  # replan() during the HTTP call

        with mock.patch.object(discord, 'post', side_effect=delete):
            self.assertTrue(discord.deliver(other))

    def test_long_missed_notification_is_not_sent(self):
        n = self.make(minutes_ago=60 * 24)
        with mock.patch.object(discord, 'post') as post:
            discord.send_due()
        post.assert_not_called()
        n.refresh_from_db()
        self.assertEqual(n.status, EventNotification.Status.FAILED)

    def test_payload_pings_role(self):
        n = self.make()
        with mock.patch('urllib.request.urlopen') as urlopen:
            discord.post(n)
        request = urlopen.call_args.args[0]
        self.assertIn(b'"content": "<@&42> ', request.data)
        self.assertIn(b'"roles": ["42"]', request.data)

    @override_settings(DISCORD_WEBHOOK_URL='')
    def test_missing_webhook_is_an_error(self):
        with self.assertRaises(discord.DiscordError):
            discord.post(self.make())

    def test_reminder_cancelled_after_the_query_is_not_sent(self):
        first, second = self.make(minutes_ago=2), self.make()

        def cancel_second(notification):
            # the admin cancels the second one while the worker is posting the first
            EventNotification.objects.filter(pk=second.pk).update(status=Status.CANCELLED)

        with mock.patch.object(discord, 'post', side_effect=cancel_second) as post:
            self.assertEqual(discord.send_due(), 1)
        post.assert_called_once_with(first)
        second.refresh_from_db()
        self.assertEqual((second.status, second.sent_at), (Status.CANCELLED, None))


class OccurrenceTests(SimpleTestCase):
    def event(self, **kwargs):
        return KingdomEvent(**{'name_sk': 'Ruiny', 'repeat_days': 7, **kwargs})

    def test_utc_basis_keeps_utc_hour_across_october_dst(self):
        # 2026-10-25 = last Sunday of October: Bratislava goes from UTC+2 to UTC+1
        event = self.event(starts_at=utc(2026, 10, 18, 18), time_basis='utc')
        got = list(events.occurrences(event, utc(2026, 10, 1), utc(2026, 11, 5)))
        self.assertEqual(got, [utc(2026, 10, 18, 18), utc(2026, 10, 25, 18), utc(2026, 11, 1, 18)])
        self.assertEqual([d.astimezone(events.LOCAL_TZ).hour for d in got], [20, 19, 19])

    def test_local_basis_keeps_bratislava_hour_across_october_dst(self):
        event = self.event(starts_at=utc(2026, 10, 18, 18), time_basis='local')
        got = list(events.occurrences(event, utc(2026, 10, 1), utc(2026, 11, 5)))
        self.assertEqual(got, [utc(2026, 10, 18, 18), utc(2026, 10, 25, 19), utc(2026, 11, 1, 19)])
        self.assertEqual([d.astimezone(events.LOCAL_TZ).hour for d in got], [20, 20, 20])

    def test_the_first_run_is_the_moment_saved(self):
        # 2:30 comes twice on 31 October 2027 – the second one stays the second one
        event = self.event(starts_at=utc(2027, 10, 31, 1, 30), time_basis='local')
        got = list(events.occurrences(event, utc(2027, 10, 1), utc(2027, 11, 8)))
        self.assertEqual(got, [utc(2027, 10, 31, 1, 30), utc(2027, 11, 7, 1, 30)])

    def test_jumps_straight_to_the_window(self):
        daily = self.event(starts_at=utc(2026, 1, 1, 12), repeat_days=1)
        self.assertEqual(next(events.occurrences(daily, utc(2030, 6, 1, 12, 0, 1))), utc(2030, 6, 2, 12))
        self.assertEqual(next(events.occurrences(daily, utc(2030, 6, 1, 12))), utc(2030, 6, 1, 12))  # inclusive
        # 12:00 Bratislava = 11:00 UTC in winter, 10:00 UTC in summer
        local = self.event(starts_at=utc(2026, 1, 1, 11), repeat_days=1, time_basis='local')
        self.assertEqual(next(events.occurrences(local, utc(2030, 6, 1, 10))), utc(2030, 6, 1, 10))
        self.assertEqual(next(events.occurrences(local, utc(2030, 6, 1, 10, 1))), utc(2030, 6, 2, 10))
        # before the first start → the first start
        self.assertEqual(next(events.occurrences(daily, utc(2020, 1, 1))), utc(2026, 1, 1, 12))

    def test_until_includes_the_whole_local_day(self):
        # 21:30 UTC = 23:30 in Bratislava (summer time)
        event = self.event(starts_at=utc(2026, 9, 20, 21, 30), repeat_days=1, until=date(2026, 9, 22))
        got = list(events.occurrences(event, utc(2026, 9, 1), utc(2026, 12, 1)))
        self.assertEqual(got, [utc(2026, 9, 20, 21, 30), utc(2026, 9, 21, 21, 30), utc(2026, 9, 22, 21, 30)])
        self.assertEqual(list(events.occurrences(event, utc(2026, 9, 23))), [])  # unbounded end stops too

    def test_one_off_event(self):
        event = self.event(starts_at=utc(2026, 10, 20, 18), repeat_days=0)
        self.assertEqual(list(events.occurrences(event, utc(2026, 10, 1), utc(2026, 12, 1))), [utc(2026, 10, 20, 18)])
        self.assertEqual(list(events.occurrences(event, utc(2026, 10, 20, 18, 0, 1))), [])
        self.assertEqual(list(events.occurrences(event, utc(2026, 10, 1), utc(2026, 10, 20, 18))), [])

    def test_render_placeholders_and_keeps_unknown_braces(self):
        event = self.event(
            starts_at=utc(2026, 10, 20, 18),
            duration_minutes=90,
            message='{name}: {start} ({relative}) – {end} {foo} {0} {',
        )
        # in Slovak, the kingdom's time; {relative} from when the message goes out (Gether 13. 11. 2026)
        self.assertEqual(
            events.render(event, utc(2026, 10, 20, 18), at=utc(2026, 10, 20, 7)),
            'Ruiny: utorok 20. októbra 2026 o 20:00 (o 11 h) – 21:30 {foo} {0} {',
        )


class RepeatTextTests(SimpleTestCase):
    def test_slovak_plurals(self):
        expected = {
            0: 'jednorazovo',
            1: 'denne',
            2: 'každé 2 dni',
            3: 'každé 3 dni',
            4: 'každé 4 dni',
            5: 'každých 5 dní',
            7: 'týždenne',
            10: 'každých 10 dní',
            14: 'každé 2 týždne',
            28: 'každé 4 týždne',
            56: 'každých 8 týždňov',
        }
        self.assertEqual({days: repeat_text(days) for days in expected}, expected)


@override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook', DISCORD_EVENT_ROLE_ID='42')
class PlanRemindersTests(TestCase):
    now = utc(2026, 10, 7, 12)

    def make(self, **kwargs):
        defaults = {
            'name_sk': 'Ruiny',
            'message': 'Začiatok {start}',
            'starts_at': utc(2026, 10, 8, 18),  # tomorrow, weekly
            'repeat_days': 7,
            'reminders': [60, 0],
            'notify_discord': True,
        }
        return KingdomEvent.objects.create(**{**defaults, **kwargs})

    def test_plans_reminders_within_horizon_once(self):
        event = self.make()
        self.assertEqual(events.plan_reminders(now=self.now), 2)
        self.assertEqual(events.plan_reminders(now=self.now), 0)
        self.assertEqual(events.plan_reminders(now=self.now + timedelta(hours=1)), 0)
        rows = list(event.notifications.order_by('send_at'))
        self.assertEqual([n.send_at for n in rows], [utc(2026, 10, 8, 17), utc(2026, 10, 8, 18)])
        self.assertEqual([n.offset_minutes for n in rows], [60, 0])
        for n in rows:
            self.assertEqual((n.status, n.title, n.event_start), (Status.PENDING, 'Ruiny', utc(2026, 10, 8, 18)))
            self.assertEqual(n.message, 'Začiatok štvrtok 8. októbra 2026 o 20:00')
        # next week's occurrence is outside the 48 h horizon
        self.assertFalse(event.notifications.filter(occurrence_start=utc(2026, 10, 15, 18)).exists())

    def test_reminder_whose_time_passed_is_skipped(self):
        event = self.make(starts_at=self.now + timedelta(hours=3), reminders=[1440, 0])
        self.assertEqual(events.plan_reminders(now=self.now), 1)
        self.assertEqual(event.notifications.get().offset_minutes, 0)

    def test_unique_reminder_per_occurrence(self):
        event = self.make()
        events.plan_reminders(now=self.now)
        with self.assertRaises(IntegrityError), transaction.atomic():
            EventNotification.objects.create(
                title='x', send_at=self.now, event=event, occurrence_start=utc(2026, 10, 8, 18), offset_minutes=0
            )
        # manual notifications (no event) are not restricted
        EventNotification.objects.create(title='a', send_at=self.now)
        EventNotification.objects.create(title='b', send_at=self.now)

    def test_cancelled_reminder_is_not_recreated(self):
        event = self.make()
        events.plan_reminders(now=self.now)
        event.notifications.filter(offset_minutes=60).update(status=Status.CANCELLED)
        events.replan(event, now=self.now)
        events.plan_reminders(now=self.now)
        self.assertEqual(event.notifications.count(), 2)
        self.assertEqual(event.notifications.get(offset_minutes=60).status, Status.CANCELLED)
        with mock.patch.object(discord, 'post') as post:
            discord.send_due(now=utc(2026, 10, 8, 17, 1))
        post.assert_not_called()

    def test_a_reminder_is_not_sent_once_the_run_has_started(self):
        # Discord or the worker was down from before the reminder until after the start
        event = self.make()
        events.plan_reminders(now=self.now)
        event.notifications.filter(offset_minutes=60).update(error='Discord odpovedal 502')
        with mock.patch.object(discord, 'post') as post:
            self.assertEqual(discord.send_due(now=utc(2026, 10, 8, 19, 30)), 2)
        post.assert_not_called()
        self.assertEqual(
            list(event.notifications.order_by('send_at').values_list('status', 'error')),
            [
                (Status.FAILED, 'Zmeškaná – event už začal: Discord odpovedal 502'),
                (Status.FAILED, 'Zmeškaná – event už začal'),
            ],
        )

    def test_a_late_worker_still_sends(self):
        start = utc(2026, 10, 8, 18)
        cases = [
            # (offset, minutes the worker is late): long before the start, at the start, a short deploy over the start
            (60, 45),
            (0, 0),
            (0, 9),
            (5, 9),
        ]
        for offset, late in cases:
            event = self.make(name_sk=f'Ruiny {offset} {late}', reminders=[offset])
            events.plan_reminders(now=self.now, events=KingdomEvent.objects.filter(pk=event.pk))
            with self.subTest(offset=offset, late=late), mock.patch.object(discord, 'post') as post:
                discord.send_due(now=start - timedelta(minutes=offset - late))
                post.assert_called_once()
        # an event of whole days (00:00 UTC): its evening before, hours late
        event = self.make(name_sk='MGE', starts_at=utc(2026, 10, 9), duration_minutes=6 * 1440, reminders=[EVENING_BEFORE])
        events.plan_reminders(now=self.now, events=KingdomEvent.objects.filter(pk=event.pk))
        with mock.patch.object(discord, 'post') as post:
            discord.send_due(now=utc(2026, 10, 8, 20))
        post.assert_called_once()
        # a row whose time was edited by hand to after the start
        event = self.make(name_sk='Ručne', reminders=[0])
        events.plan_reminders(now=self.now, events=KingdomEvent.objects.filter(pk=event.pk))
        event.notifications.update(send_at=start + timedelta(hours=1), message='Ešte hodinu!')
        with mock.patch.object(discord, 'post') as post:
            discord.send_due(now=start + timedelta(minutes=61))
        post.assert_called_once()

    def test_a_due_reminder_of_a_cancelled_run_is_not_sent(self):
        off, moved = 'Zmeškaná – event alebo jeho kanál je vypnutý', 'Zmeškaná – termín eventu sa zmenil'
        cases = [
            ({'is_active': False}, off),
            ({'notify_discord': False}, off),
            ({'starts_at': utc(2026, 10, 8, 20)}, moved),
            ({'until': date(2026, 10, 1)}, moved),
        ]
        for i, (change, error) in enumerate(cases):
            event = self.make(name_sk=f'Ruiny {i}', reminders=[60])
            rows = KingdomEvent.objects.filter(pk=event.pk)
            events.plan_reminders(now=self.now, events=rows)
            rows.update(**change)
            with self.subTest(change=change), mock.patch.object(discord, 'post') as post:
                discord.send_due(now=utc(2026, 10, 8, 17, 5))
                post.assert_not_called()
                row = event.notifications.get()
                self.assertEqual((row.status, row.error), (Status.FAILED, error))

    def test_replan_after_time_change_keeps_history(self):
        event = self.make(reminders=[1440, 180, 60, 0])
        self.assertEqual(events.plan_reminders(now=self.now), 4)
        for offset, status in [(1440, Status.SENT), (180, Status.FAILED), (60, Status.CANCELLED)]:
            event.notifications.filter(offset_minutes=offset).update(status=status)
        due = {'send_at': self.now - timedelta(minutes=1), 'occurrence_start': self.now, 'offset_minutes': 0}
        past_pending = EventNotification.objects.create(title='Ruiny', event=event, **due)
        event.starts_at = utc(2026, 10, 8, 20)
        event.save()
        self.assertEqual(events.replan(event, now=self.now), 4)
        old = event.notifications.filter(occurrence_start=utc(2026, 10, 8, 18))
        self.assertEqual(
            sorted(old.values_list('offset_minutes', 'status')),
            [(60, Status.CANCELLED), (180, Status.FAILED), (1440, Status.SENT)],
        )
        new = event.notifications.filter(occurrence_start=utc(2026, 10, 8, 20))
        self.assertEqual(sorted(new.values_list('offset_minutes', flat=True)), [0, 60, 180, 1440])
        self.assertEqual(new.filter(status=Status.PENDING).count(), 4)
        self.assertTrue(EventNotification.objects.filter(pk=past_pending.pk).exists())  # about to be sent

    def test_inactive_expired_or_silent_events_plan_nothing(self):
        self.make(is_active=False)
        self.make(notify_discord=False)
        self.make(starts_at=utc(2026, 9, 3, 18), until=date(2026, 10, 1))
        self.make(starts_at=utc(2026, 10, 1, 18), repeat_days=0)
        self.assertEqual(events.plan_reminders(now=self.now), 0)
        self.assertFalse(EventNotification.objects.exists())

    def test_evening_before_is_18_00_in_bratislava_in_summer_and_winter(self):
        # a game event at 00:00 UTC: 8 h before in summer (CEST), 7 h in winter (CET); the DST change on 25. 10.
        self.assertEqual(events.send_time(utc(2026, 10, 12), EVENING_BEFORE), utc(2026, 10, 11, 16))
        self.assertEqual(events.send_time(utc(2026, 10, 26), EVENING_BEFORE), utc(2026, 10, 25, 17))
        self.assertEqual(events.send_time(utc(2026, 11, 2), EVENING_BEFORE), utc(2026, 11, 1, 17))
        # an evening event (20:00 our time) – the day before, too
        self.assertEqual(events.send_time(utc(2026, 11, 2, 19), EVENING_BEFORE), utc(2026, 11, 1, 17))

    def test_plans_the_evening_before(self):
        event = self.make(starts_at=utc(2026, 10, 9), reminders=[EVENING_BEFORE, 60])
        self.assertEqual(events.plan_reminders(now=self.now), 2)
        rows = list(event.notifications.order_by('send_at').values_list('offset_minutes', 'send_at'))
        self.assertEqual(rows, [(EVENING_BEFORE, utc(2026, 10, 8, 16)), (60, utc(2026, 10, 8, 23))])
        self.assertEqual(events.plan_reminders(now=self.now), 0)

    def test_evening_before_already_past_is_skipped(self):
        # tonight at 22:00 our time: its evening before was yesterday
        event = self.make(starts_at=utc(2026, 10, 7, 20), repeat_days=0, reminders=[EVENING_BEFORE])
        self.assertEqual(events.plan_reminders(now=self.now), 0)
        self.assertFalse(event.notifications.exists())

    @override_settings(DISCORD_WEBHOOK_URL='')
    def test_without_webhook_nothing_is_planned(self):
        event = self.make()
        self.assertEqual(events.plan_reminders(now=self.now), 0)
        self.assertEqual(events.replan(event, now=self.now), 0)
        self.assertFalse(EventNotification.objects.exists())


class EventValidationTests(TestCase):
    def event(self, **kwargs):
        return KingdomEvent(**{'name_sk': 'Ruiny', 'starts_at': utc(2026, 10, 8, 18), **kwargs})

    def test_cancelled_status_is_valid(self):
        EventNotification(title='MGE', send_at=timezone.now(), status=Status.CANCELLED).full_clean()

    def test_role_ids_are_digits_only(self):
        self.event(mention_role_id='123456789012345678').full_clean()
        with self.assertRaises(ValidationError) as ctx:
            self.event(mention_role_id='@Eventy').full_clean()
        self.assertIn('mention_role_id', ctx.exception.error_dict)
        with self.assertRaises(ValidationError) as ctx:
            EventNotification(title='MGE', send_at=timezone.now(), mention_role_id='12 34').full_clean()
        self.assertIn('mention_role_id', ctx.exception.error_dict)

    def test_reminders_any_minutes_up_to_a_week(self):
        # any time since 29. 10. 2026 (the superadmin's channel tab: "napríklad 10 min pred eventom")
        self.event(reminders=[60, 45, 10]).full_clean()
        for bad in ([60, 60], [7 * 24 * 60 + 1], ['60']):
            with self.assertRaises(ValidationError) as ctx:
                self.event(reminders=bad).full_clean()
            self.assertIn('reminders', ctx.exception.error_dict)

    def test_message_must_fit_after_expanding_times(self):
        # '{start}' → 'štvrtok 8. októbra 2026 o 20:00' (31 chars)
        self.event(message='{start} ' * 50).full_clean()
        with self.assertRaises(ValidationError) as ctx:
            self.event(message='{start} ' * 60).full_clean()  # 480 chars → 1 920 on Discord
        self.assertIn('message', ctx.exception.error_dict)

    def test_end_placeholder_needs_a_duration(self):
        with self.assertRaises(ValidationError) as ctx:
            self.event(message='do {end}', duration_minutes=0).full_clean()
        self.assertIn('message', ctx.exception.error_dict)

    def test_until_not_before_start(self):
        with self.assertRaises(ValidationError) as ctx:
            self.event(repeat_days=1, until=date(2026, 10, 1)).full_clean()
        self.assertIn('until', ctx.exception.error_dict)

    def test_second_active_event_with_the_same_name_and_start(self):
        original = self.event()
        original.save()
        original.full_clean()  # itself is no twin
        with self.assertRaises(ValidationError) as ctx:
            self.event().full_clean()
        self.assertEqual(ctx.exception.message_dict, {NON_FIELD_ERRORS: [TWIN_EVENT_ERROR]})
        # an inactive copy, another start or another name is fine; an inactive original does not block
        self.event(is_active=False).full_clean()
        self.event(starts_at=utc(2026, 10, 8, 19)).full_clean()
        self.event(name_sk='Ruiny 2').full_clean()
        original.is_active = False
        original.save()
        self.event().full_clean()


@override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook', DISCORD_EVENT_ROLE_ID='42', SITE_URL='')
class EventPayloadTests(TestCase):
    def setUp(self):
        self.event = KingdomEvent.objects.create(
            name_sk='Ruiny',
            starts_at=utc(2026, 10, 8, 18),
            repeat_days=7,
            reminders=[60],
            mention_role_id='777777',
            notify_discord=True,
        )

    def test_one_short_line_with_the_start_in_slovak_and_event_role(self):
        """Gether 13. 11. 2026: "veľmi krátke, ideálne na jeden riadok … nadpis ani footer netreba, jednoduchý text."""
        events.plan_reminders(now=utc(2026, 10, 7, 12))
        n = self.event.notifications.get()
        # sent on time, an hour before
        with mock.patch('urllib.request.urlopen') as urlopen, mock.patch('django.utils.timezone.now', return_value=n.send_at):
            discord.post(n)
        payload = json.loads(urlopen.call_args.args[0].data)
        self.assertEqual(payload['content'], '<@&777777> **Ruiny** začína vo štvrtok 8. októbra 2026 o 20:00 (o 1 h).')
        self.assertNotIn('embeds', payload)
        self.assertEqual(payload['allowed_mentions'], {'parse': [], 'roles': ['777777']})
        # the event's own text when it has one, rendered when the row was planned
        self.event.message = '{name} o chvíľu: {start} ({relative}) – {end}'
        self.event.duration_minutes = 90
        self.event.save()
        events.replan(self.event, now=utc(2026, 10, 7, 12))
        n = self.event.notifications.get()
        with mock.patch('django.utils.timezone.now', return_value=n.send_at):
            self.assertEqual(
                discord.channel_line(n), 'Ruiny o chvíľu: štvrtok 8. októbra 2026 o 20:00 (o 1 h) – 21:30'
            )

    def test_a_message_sent_early_or_late_says_how_long_is_left_then(self):
        self.event.message = '**{name}** začína {start} ({relative}).'
        self.event.save()
        events.plan_reminders(now=utc(2026, 10, 7, 12))
        n = self.event.notifications.get()  # planned for 17:00 UTC, an hour before
        for now, left in (
            (utc(2026, 10, 7, 13), 'o 1 deň 5 h'),  # "Odoslať na Discord hneď"
            (utc(2026, 10, 8, 17, 0, 45), 'o 1 h'),  # the worker's usual tick
            (utc(2026, 10, 8, 17, 40), 'o 20 min'),  # Discord was down
        ):
            with mock.patch('django.utils.timezone.now', return_value=now):
                self.assertEqual(
                    discord.channel_line(n), f'**Ruiny** začína vo štvrtok 8. októbra 2026 o 20:00 ({left}).'
                )
        with (
            mock.patch('django.utils.timezone.now', return_value=utc(2026, 10, 8, 17, 40)),
            mock.patch('kingdom.discord.post'),
        ):
            self.assertTrue(discord.deliver(n))
        self.assertIn('(o 20 min)', self.event.notifications.get().message)  # the admin shows what was sent
        # a text edited by hand in the admin is sent as it was written
        n.message = 'Ruiny už o hodinu!'
        with mock.patch('django.utils.timezone.now', return_value=utc(2026, 10, 8, 17, 40)):
            self.assertEqual(discord.channel_line(n), 'Ruiny už o hodinu!')

    def test_role_fallback_order(self):
        n = EventNotification(title='MGE', send_at=timezone.now(), event=self.event, mention_role_id='111111')
        self.assertEqual(discord.mention_role_id(n), '111111')
        n.mention_role_id = ''
        self.assertEqual(discord.mention_role_id(n), '777777')
        self.event.mention_role_id = ''
        self.assertEqual(discord.mention_role_id(n), '42')
        n.event = None
        self.assertEqual(discord.mention_role_id(n), '42')
        n.mention_role = False
        self.assertEqual(discord.mention_role_id(n), '')
        self.assertEqual(discord.build_payload(n)['content'], '**MGE**')

    def test_manual_notification_without_start_is_its_text(self):
        payload = discord.build_payload(EventNotification(title='MGE', message='Dnes MGE!', send_at=timezone.now()))
        self.assertEqual(payload['content'], '<@&42> Dnes MGE!')
        payload = discord.build_payload(EventNotification(title='MGE', send_at=timezone.now(), mention_role=False))
        self.assertEqual(payload['content'], '**MGE**')

    def test_long_texts_are_truncated(self):
        n = EventNotification(title='x' * 300, message='y' * 5000, send_at=timezone.now())
        self.assertEqual(len(discord.build_payload(n)['content']), discord.MAX_CONTENT)


# admin pages link static files; the dev container has no collectstatic manifest
PLAIN_STATIC = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
}



@override_settings(STORAGES=PLAIN_STATIC)
class AllianceAdminTests(TestCase):
    """One main alliance, always (seeded by migration)."""

    def setUp(self):
        self.client.force_login(User.objects.create_superuser('boss', password='x'))
        self.alliance = Alliance.objects.get()

    def test_list_opens_the_alliance(self):
        response = self.client.get('/admin/kingdom/alliance/')
        self.assertRedirects(response, f'/admin/kingdom/alliance/{self.alliance.pk}/change/')

    def test_cannot_add_another_or_delete_it(self):
        self.assertEqual(self.client.get('/admin/kingdom/alliance/add/').status_code, 403)
        self.assertEqual(self.client.get(f'/admin/kingdom/alliance/{self.alliance.pk}/delete/').status_code, 403)
        self.assertNotContains(self.client.get(f'/admin/kingdom/alliance/{self.alliance.pk}/change/'), 'deletelink')

@override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook', STORAGES=PLAIN_STATIC)
class KingdomEventAdminTests(TestCase):
    url = '/admin/kingdom/kingdomevent/'

    def setUp(self):
        self.admin = User.objects.create_superuser('boss', password='x')
        self.client.force_login(self.admin)

    def form_data(self, start, **kwargs):
        local = timezone.localtime(start)
        return {
            'name_sk': 'Ruiny',
            'name_cs': '',
            'message': '{name} {start}',
            'guide': '',
            'starts_at_0': local.strftime('%Y-%m-%d'),
            'starts_at_1': local.strftime('%H:%M:%S'),
            'duration_minutes': '60',
            'repeat_days': '7',
            'until': '',
            'time_basis': 'utc',
            'notify_discord': 'on',
            'reminders': '60, 0',
            'mention_role': 'on',
            'mention_role_id': '',
            'show_on_web': 'on',
            'is_active': 'on',
            'player_reminders': '10, 60',
            # the inline of the event's types (EventVariant), empty
            'variants-TOTAL_FORMS': '0',
            'variants-INITIAL_FORMS': '0',
            # the past dates of an irregular event (EventDate), empty
            'past_dates-TOTAL_FORMS': '0',
            'past_dates-INITIAL_FORMS': '0',
            **kwargs,
        }

    def soon(self):
        return (timezone.now() + timedelta(hours=3)).replace(second=0, microsecond=0)

    def test_superuser_only(self):
        staff = User.objects.create_user('r4', password='x', is_staff=True)
        self.client.force_login(staff)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get(self.url).status_code, 200)

    def test_a_guide_moved_to_another_category_stays_linked(self):
        guide = Guide.objects.create(category='eventy', slug='ruiny', title_sk='Ruiny', html_sk='<p>x</p>')
        other = Guide.objects.create(category='tipy', slug='tip', title_sk='Tip', html_sk='<p>x</p>')
        start = self.soon()
        self.client.post(f'{self.url}add/', self.form_data(start, guide=guide.pk))
        Guide.objects.filter(pk=guide.pk).update(category='tipy')
        event = KingdomEvent.objects.get()
        change = f'{self.url}{event.pk}/change/'
        self.assertContains(self.client.get(change), f'<option value="{guide.pk}" selected>', count=1)
        self.assertEqual(self.client.post(change, self.form_data(start, guide=guide.pk, message='nové')).status_code, 302)
        event.refresh_from_db()
        self.assertEqual((event.guide, event.message), (guide, 'nové'))
        # never linked: not offered
        self.assertEqual(self.client.post(change, self.form_data(start, guide=other.pk)).status_code, 200)

    def test_saving_plans_reminders_visible_by_event(self):
        start = self.soon()
        response = self.client.post(f'{self.url}add/', self.form_data(start))
        self.assertEqual(response.status_code, 302)
        event = KingdomEvent.objects.get()
        self.assertEqual(sorted(event.reminders), [0, 60])
        self.assertEqual(
            sorted(event.notifications.values_list('send_at', 'status')),
            [(start - timedelta(hours=1), Status.PENDING), (start, Status.PENDING)],
        )
        EventNotification.objects.create(title='MGE', send_at=start)  # manual one, filtered out
        listing = self.client.get(f'/admin/kingdom/eventnotification/?event__id__exact={event.pk}')
        self.assertEqual(listing.context['cl'].result_count, 2)

    def test_editing_the_time_replans(self):
        start = self.soon()
        self.client.post(f'{self.url}add/', self.form_data(start))
        event = KingdomEvent.objects.get()
        later = start + timedelta(hours=2)
        self.client.post(f'{self.url}{event.pk}/change/', self.form_data(later))
        self.assertEqual(
            sorted(event.notifications.values_list('send_at', flat=True)), [later - timedelta(hours=1), later]
        )

    @override_settings(DISCORD_WEBHOOK_URL='')
    def test_without_webhook_warns_and_plans_nothing(self):
        response = self.client.post(f'{self.url}add/', self.form_data(self.soon()), follow=True)
        self.assertContains(response, 'Webhook nie je nastavený – pripomienky sa neplánujú.')
        self.assertFalse(EventNotification.objects.exists())

    def test_reminder_required_when_discord_is_on(self):
        response = self.client.post(f'{self.url}add/', self.form_data(self.soon(), reminders=''))
        self.assertEqual(response.status_code, 200)
        self.assertFalse(KingdomEvent.objects.exists())

    def test_list_editable_is_active_replans(self):
        self.client.post(f'{self.url}add/', self.form_data(self.soon()))
        event = KingdomEvent.objects.get()
        self.assertEqual(event.notifications.count(), 2)
        response = self.client.post(
            self.url,
            {
                'form-TOTAL_FORMS': '1',
                'form-INITIAL_FORMS': '1',
                'form-0-id': str(event.pk),
                'form-0-show_on_web': 'on',
                '_save': 'Uložiť',
            },
        )
        self.assertEqual(response.status_code, 302)
        event.refresh_from_db()
        self.assertFalse(event.is_active)
        self.assertTrue(event.notify_discord)  # only shown in the list, not editable there
        self.assertFalse(event.notifications.exists())

    def test_preview_lists_next_five_occurrences(self):
        event = KingdomEvent.objects.create(
            name_sk='Ruiny', starts_at=self.soon(), repeat_days=1, reminders=[60, 0], time_basis='local',
            notify_discord=True,
        )
        response = self.client.get(f'{self.url}{event.pk}/change/')
        self.assertContains(response, 'Najbližšie termíny')
        dates = events.upcoming(event)
        self.assertEqual(len(dates), 5)
        for start in dates:
            self.assertContains(response, local_time(start))
            self.assertContains(response, local_time(start - timedelta(hours=1)))
        self.assertContains(response, ' UTC')

    def test_player_times_typed_as_text(self):
        start = self.soon()
        response = self.client.post(f'{self.url}add/', self.form_data(start, player_reminders='1440, 10 60,10'))
        self.assertEqual(response.status_code, 302)
        event = KingdomEvent.objects.get()
        self.assertEqual(event.player_reminders, [10, 60, 1440])  # sorted, duplicates dropped
        self.assertContains(self.client.get(f'{self.url}{event.pk}/change/'), 'value="10, 60, 1440"')

        bad = {
            'abc': 'celé minúty',
            '-5': 'celé minúty',
            '10.5': 'celé minúty',
            '10081': '10080',
            '1, 2, 3, 4, 5, 6, 7': 'Najviac 6',
        }
        for text, error in bad.items():
            with self.subTest(text):
                data = self.form_data(start, player_reminders=text)
                response = self.client.post(f'{self.url}{event.pk}/change/', data)
                self.assertContains(response, error)
        event.refresh_from_db()
        self.assertEqual(event.player_reminders, [10, 60, 1440])

        # empty = players only type their own times
        self.client.post(f'{self.url}{event.pk}/change/', self.form_data(start, player_reminders=''))
        event.refresh_from_db()
        self.assertEqual(event.player_reminders, [])

    def test_new_event_offers_the_evening_before(self):
        response = self.client.get(f'{self.url}add/')
        self.assertContains(response, 'value="18:00, 180"')
        event = KingdomEvent(name_sk='x', starts_at=self.soon())
        self.assertEqual((event.reminders, event.player_reminders), ([EVENING_BEFORE], [EVENING_BEFORE, 180]))

    def test_offered_times_take_the_evening_before_as_18_00(self):
        event = KingdomEvent.objects.create(name_sk='Ruiny', starts_at=self.soon())
        start = timezone.localtime(event.starts_at)
        self.client.post(f'{self.url}{event.pk}/change/', self.form_data(start, player_reminders='60, 18:00, 1440'))
        event.refresh_from_db()
        self.assertEqual(event.player_reminders, [60, EVENING_BEFORE, 1440])
        self.assertContains(self.client.get(f'{self.url}{event.pk}/change/'), 'value="60, 18:00, 1440"')

    def test_cancel_action(self):
        self.client.post(f'{self.url}add/', self.form_data(self.soon()))
        rows = EventNotification.objects.all()
        response = self.client.post(
            '/admin/kingdom/eventnotification/',
            {'action': 'cancel', '_selected_action': [str(n.pk) for n in rows]},
        )
        self.assertEqual(response.status_code, 302)
        self.assertEqual(set(rows.values_list('status', flat=True)), {Status.CANCELLED})

    def test_changelist_repeat_labels_and_players(self):
        def player(discord_id):
            user = User.objects.create_user(f'discord_{discord_id}')
            return Player.objects.create(user=user, discord_id=discord_id, username=f'p{discord_id}')

        labels = {2: 'každé 2 dni', 3: 'každé 3 dni', 5: 'každých 5 dní', 14: 'každé 2 týždne'}
        rows = {
            days: KingdomEvent.objects.create(name_sk=f'E{days}', starts_at=self.soon(), repeat_days=days)
            for days in labels
        }
        players = [player(str(10**17 + i)) for i in range(3)]
        for p in players:
            EventReminder.objects.create(player=p, event=rows[2], offsets=[60])
        EventReminder.objects.create(player=players[0], event=rows[3], offsets=[10])

        response = self.client.get(self.url)
        for label in labels.values():
            self.assertContains(response, f'<td class="field-repeat_label">{label}</td>', html=True)
        counts = {e.pk: e.players_count for e in response.context['cl'].result_list}
        self.assertEqual(counts, {rows[2].pk: 3, rows[3].pk: 1, rows[5].pk: 0, rows[14].pk: 0})
        link = f'/admin/accounts/eventreminder/?event__id__exact={rows[2].pk}'
        self.assertContains(response, f'<a href="{link}" title="Pripomienky hráčov">3</a>', html=True)
        self.assertEqual(self.client.get(link).context['cl'].result_count, 3)
        # the date sits above the time (each unbroken), "posielať na Discord" only shown (switching it on needs
        # the reminders)
        self.assertContains(response, '<span style="white-space:nowrap">')
        self.assertNotContains(response, 'name="form-0-notify_discord"')
        self.assertContains(response, 'name="form-0-is_active"')

    def test_save_as_new_plans_the_copy_and_refuses_a_duplicate(self):
        start = self.soon()
        self.client.post(f'{self.url}add/', self.form_data(start))
        original = KingdomEvent.objects.get()
        change = f'{self.url}{original.pk}/change/'
        self.assertContains(self.client.get(change), 'name="_saveasnew"')

        # an unchanged active copy would send every reminder twice – through "Uložiť ako nový" and through Add
        error = 'Aktívny event s rovnakým názvom a prvým začiatkom už existuje – zmeň názov alebo čas.'
        self.assertContains(self.client.post(change, self.form_data(start, _saveasnew='Uložiť ako nový')), error)
        self.assertContains(self.client.post(f'{self.url}add/', self.form_data(start)), error)
        self.assertEqual(KingdomEvent.objects.count(), 1)

        later = start + timedelta(hours=1)
        response = self.client.post(change, self.form_data(later, _saveasnew='Uložiť ako nový'))
        self.assertEqual(response.status_code, 302)
        copy = KingdomEvent.objects.exclude(pk=original.pk).get()
        self.assertEqual(
            sorted(copy.notifications.values_list('send_at', flat=True)), [later - timedelta(hours=1), later]
        )
        self.assertEqual(original.notifications.count(), 2)

        # an inactive draft with the same name and start sends nothing, the original itself still saves
        draft = self.form_data(start, _saveasnew='Uložiť ako nový')
        del draft['is_active']
        self.assertEqual(self.client.post(change, draft).status_code, 302)
        self.assertEqual(self.client.post(change, self.form_data(start)).status_code, 302)
        self.assertEqual(KingdomEvent.objects.count(), 3)

    def list_save(self, *rows):
        """Saves the list's checkboxes: rows = (event, aktívny) pairs, "zobraziť na webe" stays ticked."""
        data = {'form-TOTAL_FORMS': str(len(rows)), 'form-INITIAL_FORMS': str(len(rows)), '_save': 'Uložiť'}
        for i, (event, active) in enumerate(rows):
            data |= {f'form-{i}-id': str(event.pk), f'form-{i}-show_on_web': 'on'}
            if active:
                data[f'form-{i}-is_active'] = 'on'
        return self.client.post(self.url, data)

    def test_list_checkbox_does_not_switch_on_a_twin(self):
        start = self.soon()
        self.client.post(f'{self.url}add/', self.form_data(start))
        original = KingdomEvent.objects.get()
        draft = self.form_data(start, _saveasnew='Uložiť ako nový')  # an unchanged copy saved as inactive
        del draft['is_active']
        self.client.post(f'{self.url}{original.pk}/change/', draft)
        copy = KingdomEvent.objects.exclude(pk=original.pk).get()

        # ticking "aktívny" in the list goes through the list's own form, not KingdomEventForm
        response = self.list_save((original, True), (copy, True))
        self.assertContains(response, TWIN_EVENT_ERROR)
        copy.refresh_from_db()
        self.assertFalse(copy.is_active)
        self.assertFalse(copy.notifications.exists())
        self.assertEqual(original.notifications.count(), 2)

        # two inactive twins switched on in one save pass the database check, so the list compares them
        self.assertEqual(self.list_save((original, False), (copy, False)).status_code, 302)
        response = self.list_save((original, True), (copy, True))
        self.assertContains(response, TWIN_EVENT_ERROR)
        self.assertFalse(KingdomEvent.objects.filter(is_active=True).exists())

        # one of them is fine
        self.assertEqual(self.list_save((original, False), (copy, True)).status_code, 302)
        self.assertEqual(list(KingdomEvent.objects.filter(is_active=True)), [copy])
        self.assertEqual(copy.notifications.count(), 2)


@override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook', STORAGES=PLAIN_STATIC)
class EventNotificationAdminTests(TestCase):
    url = '/admin/kingdom/eventnotification/'

    def setUp(self):
        self.client.force_login(User.objects.create_superuser('boss', password='x'))

    def make(self, status, minutes_ago=1, **kwargs):
        send_at = timezone.now() - timedelta(minutes=minutes_ago)
        return EventNotification.objects.create(title=f'MGE {status}', send_at=send_at, status=status, **kwargs)

    def act(self, action, rows):
        return self.client.post(
            self.url, {'action': action, '_selected_action': [str(n.pk) for n in rows]}, follow=True
        )

    @override_settings(DISCORD_WEBHOOK_URL='https://discord.test/hook')
    def test_a_deleted_reminder_of_an_event_is_not_planned_again(self):
        event = KingdomEvent.objects.create(
            name_sk='Ruiny', starts_at=timezone.now() + timedelta(hours=5), reminders=[60, 30, 15], notify_discord=True
        )
        self.assertEqual(events.plan_reminders(), 3)
        by = {n.offset_minutes: n for n in event.notifications.all()}
        by[30].status = Status.SENT  # "Odoslať hneď" ahead of its time
        by[30].save()
        written = self.make(Status.PENDING)
        self.client.post(f'{self.url}{by[60].pk}/delete/', {'post': 'yes'})
        rows = [by[30], by[15], written]
        data = {'action': 'delete_selected', '_selected_action': [str(n.pk) for n in rows], 'post': 'yes'}
        page = self.client.post(f'{self.url}?status__exact=pending', data, follow=True)
        self.assertEqual(page.status_code, 200)
        self.client.post(self.url, data)
        self.assertEqual(events.plan_reminders(), 0)
        states = dict(event.notifications.values_list('offset_minutes', 'status'))
        self.assertEqual(states, {60: Status.CANCELLED, 30: Status.SENT, 15: Status.CANCELLED})
        self.assertFalse(EventNotification.objects.filter(pk=written.pk).exists())

    def form_data(self, send_at, **kwargs):
        local = timezone.localtime(send_at)
        return {
            'title': 'Ruiny',
            'message': '',
            'send_at_0': local.strftime('%Y-%m-%d'),
            'send_at_1': local.strftime('%H:%M:%S'),
            'event_start_0': '',
            'event_start_1': '',
            'mention_role': 'on',
            'mention_role_id': '',
            **kwargs,
        }

    def test_send_now_skips_sent_and_cancelled(self):
        yesterday = timezone.now() - timedelta(days=1)
        rows = {status: self.make(status) for status in Status}
        rows[Status.SENT].sent_at = yesterday
        rows[Status.SENT].save()
        with mock.patch.object(discord, 'post') as post:
            response = self.act('send_now', rows.values())
        self.assertEqual({c.args[0].pk for c in post.call_args_list}, {rows[Status.PENDING].pk, rows[Status.FAILED].pk})
        self.assertContains(response, 'Odoslané: 2')
        self.assertContains(response, 'Preskočené (odoslané alebo zrušené): 2')
        statuses = dict(EventNotification.objects.values_list('pk', 'status'))
        self.assertEqual(
            [statuses[rows[s].pk] for s in Status], [Status.SENT, Status.SENT, Status.SENT, Status.CANCELLED]
        )
        rows[Status.SENT].refresh_from_db()
        self.assertEqual(rows[Status.SENT].sent_at, yesterday)

    def test_send_now_starts_no_other_message_when_discord_is_slow(self):
        rows = [self.make(Status.PENDING) for _ in range(3)]
        with mock.patch.object(discord, 'post') as post, mock.patch('kingdom.admin.time.monotonic', side_effect=[0, 0, 9]):
            response = self.act('send_now', rows)
        self.assertEqual(post.call_count, 1)
        self.assertContains(response, 'Odoslané: 1')
        self.assertContains(response, 'neskúšané: 2')
        self.assertNotContains(response, 'Neodoslané')
        self.assertEqual(EventNotification.objects.filter(status=Status.PENDING).count(), 2)

    def test_reschedule_leaves_sent_alone_and_warns_about_old_times(self):
        yesterday = timezone.now() - timedelta(days=1)
        sent = self.make(Status.SENT, sent_at=yesterday)
        failed = self.make(Status.FAILED, error='boom')
        cancelled = self.make(Status.CANCELLED, minutes_ago=7 * 60)  # the worker would call it missed
        pending = self.make(Status.PENDING)
        response = self.act('reschedule', [sent, failed, cancelled, pending])
        self.assertContains(response, 'Znova naplánované: 2')
        self.assertContains(response, 'Preskočené (odoslané alebo už naplánované): 2')
        self.assertContains(response, 'Čas odoslania je starší ako 6 h – uprav ho, inak ju worker označí ako zmeškanú.')
        for n in (sent, failed, cancelled, pending):
            n.refresh_from_db()
        self.assertEqual((sent.status, sent.sent_at), (Status.SENT, yesterday))
        self.assertEqual((failed.status, failed.error), (Status.PENDING, ''))
        self.assertEqual((cancelled.status, pending.status), (Status.PENDING, Status.PENDING))

        failed.status = Status.FAILED
        failed.save()
        self.assertNotContains(self.act('reschedule', [failed]), 'starší ako 6 h')

    def test_reschedule_skips_a_copy_that_is_already_planned(self):
        # cancelled, then saved as a new one with the same title and time
        cancelled = self.make(Status.CANCELLED)
        copy = EventNotification.objects.create(title=cancelled.title, send_at=cancelled.send_at)
        twin = 'Preskočené – rovnaká pripomienka je už naplánovaná na ten istý čas: 1'
        self.assertContains(self.act('reschedule', [cancelled]), twin)
        cancelled.refresh_from_db()
        self.assertEqual(cancelled.status, Status.CANCELLED)

        # two cancelled copies selected together: only the first one goes back
        copy.status = Status.CANCELLED
        copy.save()
        response = self.act('reschedule', [cancelled, copy])
        self.assertContains(response, 'Znova naplánované: 1')
        self.assertContains(response, twin)
        self.assertEqual(EventNotification.objects.filter(status=Status.PENDING).count(), 1)

    def test_save_as_new_and_duplicate_guard(self):
        start = (timezone.now() + timedelta(hours=3)).replace(second=0, microsecond=0)
        event = KingdomEvent.objects.create(name_sk='Ruiny', starts_at=start, reminders=[60], notify_discord=True)
        events.plan_reminders()
        generated = event.notifications.get()
        change = f'{self.url}{generated.pk}/change/'
        self.assertContains(self.client.get(change), 'name="_saveasnew"')

        # Discord would cut the end off
        long = self.form_data(generated.send_at, title='Dlhá', message='x' * 1801)
        self.assertContains(self.client.post(f'{self.url}add/', long), 'Najviac 1800 znakov')
        # the same title at the same time would go out twice – through "Uložiť ako nový" and through Add
        error = 'Rovnaká pripomienka je už naplánovaná na tento čas – zmeň čas.'
        self.assertContains(self.client.post(change, self.form_data(generated.send_at, _saveasnew='x')), error)
        self.assertContains(self.client.post(f'{self.url}add/', self.form_data(generated.send_at)), error)
        self.assertEqual(EventNotification.objects.count(), 1)
        self.assertEqual(self.client.post(change, self.form_data(generated.send_at)).status_code, 302)  # itself

        later = generated.send_at + timedelta(minutes=30)
        response = self.client.post(change, self.form_data(later, _saveasnew='Uložiť ako nový'))
        self.assertEqual(response.status_code, 302)
        copy = EventNotification.objects.exclude(pk=generated.pk).get()
        # a plain notification: no event link, so a later edit of the event does not replan it
        self.assertEqual(
            (copy.status, copy.send_at, copy.event, copy.occurrence_start, copy.offset_minutes),
            (Status.PENDING, later, None, None, None),
        )

        # a sent or cancelled one with the same title and time does not block a new one
        EventNotification.objects.filter(pk__in=[generated.pk, copy.pk]).update(status=Status.CANCELLED)
        self.assertEqual(self.client.post(f'{self.url}add/', self.form_data(later)).status_code, 302)


class WorkerTests(TestCase):
    def test_first_round_deletes_expired_sessions(self):
        from django.contrib.sessions.models import Session
        from django.core.management import call_command

        now = timezone.now()
        Session.objects.create(session_key='a' * 32, session_data='', expire_date=now - timedelta(days=1))
        Session.objects.create(session_key='b' * 32, session_data='', expire_date=now + timedelta(days=1))

        class Stop(Exception):
            pass

        worker = 'kingdom.management.commands.run_worker'
        with (
            mock.patch(f'{worker}.close_old_connections'),  # would drop the test transaction
            mock.patch(f'{worker}.plan_reminders', return_value=0),
            mock.patch(f'{worker}.send_due'),
            mock.patch(f'{worker}.send_personal_reminders') as personal,
            mock.patch(f'{worker}.prune_sent') as prune,
            mock.patch(f'{worker}.backup_due', return_value=False),
            mock.patch(f'{worker}.Heartbeat'),  # would write the real /app/data/worker_status.json
            mock.patch('time.sleep', side_effect=Stop),
            self.assertRaises(Stop),
        ):
            call_command('run_worker')
        self.assertEqual(list(Session.objects.values_list('session_key', flat=True)), ['b' * 32])
        personal.assert_called_once_with()
        prune.assert_called_once_with()

    def test_every_step_runs_once_a_round_also_when_all_of_them_fail(self):
        """a step taken out of the loop would only be noticed by its silence: alarms not sent, data kept too long"""
        from django.core.management import call_command

        class Stop(Exception):
            pass

        worker = 'kingdom.management.commands.run_worker'
        steps = [
            'plan_reminders', 'send_due', 'send_personal_reminders', 'send_alarms', 'announce_new_players',
            'send_welcomes', 'send_march_notices', 'backup_due', 'call_command', 'prune_sent', 'prune_alarms',
            'prune_evaluation_history', 'prune_violations', 'sweep_files', 'sweep_unfinished',
        ]  # fmt: skip
        for failing in (False, True):
            with self.subTest(failing=failing), ExitStack() as stack:
                called = {}
                for step in steps:
                    # prune_alarms shares its try with prune_sent
                    fails = failing and step != 'prune_sent'
                    patch = mock.patch(f'{worker}.{step}', side_effect=OSError('x') if fails else None, return_value=0)
                    called[step] = stack.enter_context(patch)
                stack.enter_context(mock.patch(f'{worker}.close_old_connections'))
                heartbeat = stack.enter_context(mock.patch(f'{worker}.Heartbeat'))
                stack.enter_context(mock.patch(f'{worker}.log'))
                stack.enter_context(mock.patch('time.sleep', side_effect=Stop))
                with self.assertRaises(Stop):
                    call_command('run_worker')
                self.assertEqual({step: m.call_count for step, m in called.items()}, dict.fromkeys(steps, 1))
                heartbeat.return_value.tick.assert_called_once_with()


class BackupTests(TransactionTestCase):
    # reloads the alliance seeded by migration 0002 – every TransactionTestCase flushes the database after itself
    serialized_rollback = True

    def test_backup_prune_and_restore(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            private = folder / 'private'
            (private / 'marches').mkdir(parents=True)
            (private / 'marches' / 'abc.webp').write_bytes(b'shot')
            with override_settings(MEDIA_ROOT=folder / 'media', PRIVATE_MEDIA_ROOT=private):
                first = backups.create_backup(folder, keep=2)
                self.assertTrue(first.name.endswith('.sqlite3.gz'))
                # the players' screenshots go into their own archive of the same backup
                screenshots = backups.files_archive(first, 'private')
                self.assertTrue(screenshots.is_file())
                (private / 'marches' / 'abc.webp').unlink()
                self.assertEqual(backups.restore_files(screenshots, 'private'), 1)
                self.assertEqual((private / 'marches' / 'abc.webp').read_bytes(), b'shot')
                self.assertEqual(backups.restore_files(screenshots, 'private'), 0)  # nothing is overwritten
                with gzip.open(first) as f, open(folder / 'check.sqlite3', 'wb') as out:
                    out.write(f.read())
                tables = sqlite3.connect(folder / 'check.sqlite3').execute(
                    "SELECT name FROM sqlite_master WHERE name='kingdom_alliance'"
                ).fetchall()
                self.assertEqual(len(tables), 1)

                self.assertFalse(backups.backup_due(folder, interval_days=7))
                for i in range(3):
                    (folder / f'kd1035_2000-01-0{i + 1}_000000.sqlite3.gz').write_bytes(b'')
                    (folder / f'kd1035_2000-01-0{i + 1}_000000_private.tar.gz').write_bytes(b'')
                backups.prune(folder, keep=2)
                self.assertEqual(len(list(folder.glob('kd1035_*.sqlite3.gz'))), 2)
                # the archives go with their database backup (the 2 newest: 2000-01-03 and the real one)
                self.assertEqual(
                    sorted(p.name for p in folder.glob('kd1035_*_private.tar.gz')),
                    sorted(['kd1035_2000-01-03_000000_private.tar.gz', first.name.removesuffix('.sqlite3.gz') + '_private.tar.gz']),
                )
                # only the owner may read a backup (personal data)
                self.assertEqual(first.stat().st_mode & 0o777, 0o600)
                self.assertEqual(screenshots.stat().st_mode & 0o777, 0o600)

                # an unfinished backup of this very moment (backup_db by hand beside the worker) is no leftover
                running = folder / 'kd1035_2999-01-01_000000.incomplete'
                running.touch()
                beside = running.with_name('kd1035_2999-01-01_000000_uploads.tar.gz')
                beside.write_bytes(b'')
                # (another second than the first one, else it would be the same file)
                with mock.patch.object(backups, 'prune'), mock.patch.object(backups, '_stamp', return_value='2000-02-01_000000'):
                    second = backups.create_backup(folder, keep=2)
                self.assertTrue(running.exists() and beside.exists())
                for file in (running, beside, second, backups.files_archive(second, 'private')):
                    file.unlink(missing_ok=True)

                # restore_db keeps the live database first; the copy goes with the backups of its age
                safety = backups.pre_restore_copy(folder)
                self.assertTrue(safety.name.startswith('pre-restore_kd1035_'))
                old = folder / 'pre-restore_kd1035_2000-01-01_000000.sqlite3.gz'
                old_photos = backups.files_archive(old, 'private')
                for file in (old, old_photos):
                    file.write_bytes(b'')
                    os.utime(file, (0, 0))
                backups.prune(folder, keep=2)
                # with the photos: undoing a wrong restore brings back the ones the daily sweep deleted meanwhile
                photos = backups.files_archive(safety, 'private')
                self.assertEqual({p.name for p in folder.glob('pre-restore_*')}, {safety.name, photos.name})
                # 8 backups a week apart: a safety copy goes after 7 weeks, within the 8 the privacy page promises
                for days, there in ((48, True), (50, False)):
                    old.write_bytes(b'')
                    os.utime(old, (time.time() - days * 86400,) * 2)
                    with override_settings(BACKUP_INTERVAL_DAYS=7):
                        backups.prune(folder, keep=8)
                    self.assertEqual(old.exists(), there, days)
                old.unlink(missing_ok=True)
                self.assertEqual(photos.stat().st_mode & 0o777, 0o600)
                (private / 'marches' / 'abc.webp').unlink()
                self.assertEqual(backups.restore_files(photos, 'private'), 1)
                self.assertEqual(len(list(folder.glob('kd1035_*.sqlite3.gz'))), 2)  # never counted as a backup

                Alliance.objects.all().delete()
                backups.restore_backup(first)
                self.assertTrue(Alliance.objects.filter(tag='CS35').exists())

    def test_restore_db_brings_an_old_schema_up_to_date(self):
        from django.core.management import call_command

        restored = []
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with (
                override_settings(BACKUP_DIR=folder, MEDIA_ROOT=folder / 'media', PRIVATE_MEDIA_ROOT=folder / 'private'),
                mock.patch(
                    'kingdom.management.commands.restore_db.call_command',
                    # each step already runs on the restored database
                    side_effect=lambda name, **_: restored.append((name, Alliance.objects.filter(tag='CS35').exists())),
                ),
            ):
                archive = backups.create_backup(folder, keep=2)
                Alliance.objects.all().delete()
                call_command('restore_db', archive.name, stdout=io.StringIO())
        self.assertEqual(restored, [('migrate', True), ('sync_meta_guides', True), ('ensure_superuser', True), ('write_design', True)])

    def test_an_archive_writes_nothing_outside_its_folder(self):
        with tempfile.TemporaryDirectory() as tmp, override_settings(PRIVATE_MEDIA_ROOT=Path(tmp) / 'a' / 'private'):
            archive = Path(tmp) / 'x_private.tar.gz'
            with tarfile.open(archive, 'w:gz') as tar:
                for name in ('private/../x.webp', 'other/y.webp', 'private/hall/z.webp'):
                    member = tarfile.TarInfo(name)
                    member.size = 1
                    tar.addfile(member, io.BytesIO(b'x'))
            self.assertEqual(backups.restore_files(archive, 'private'), 1)
            self.assertEqual([p.name for p in (Path(tmp) / 'a').rglob('*.webp')], ['z.webp'])

    def test_a_failed_backup_leaves_nothing_and_is_tried_again(self):
        full = OSError('No space left on device')
        with tempfile.TemporaryDirectory() as tmp:
            folder, media = Path(tmp) / 'backups', Path(tmp) / 'media'
            media.mkdir()
            (media / 'a.webp').write_bytes(b'x')
            with override_settings(MEDIA_ROOT=media, PRIVATE_MEDIA_ROOT=Path(tmp) / 'private'):
                with mock.patch.object(backups.shutil, 'copyfileobj', side_effect=full), self.assertRaises(OSError):
                    backups.create_backup(folder, keep=2)
                self.assertEqual(list(folder.iterdir()), [])
                self.assertTrue(backups.backup_due(folder, interval_days=7))
                # only the uploads fail: the good database backup stays, no broken archive next to it
                with mock.patch.object(backups.tarfile.TarFile, 'add', side_effect=full), self.assertRaises(OSError):
                    backups.create_backup(folder, keep=2)
                self.assertEqual(sorted(''.join(p.suffixes) for p in folder.iterdir()), ['.incomplete', '.sqlite3.gz'])
                # tried again at the next check, not in a week – and the whole one takes its place
                self.assertTrue(backups.backup_due(folder, interval_days=7))
                with mock.patch.object(backups, '_stamp', return_value='2999-01-01_000000'):
                    for left in folder.glob('*.incomplete'):
                        os.utime(left, (0, 0))
                    backups.create_backup(folder, keep=2)
                self.assertEqual(
                    sorted(p.name for p in folder.iterdir()),
                    ['kd1035_2999-01-01_000000.sqlite3.gz', 'kd1035_2999-01-01_000000_uploads.tar.gz'],
                )
                self.assertFalse(backups.backup_due(folder, interval_days=7))

    def test_a_restore_posts_nothing_again_and_brings_the_uploads_back(self):
        from django.core.management import call_command

        now = timezone.now()
        due = EventNotification.objects.create(message='@everyone', send_at=now - timedelta(hours=1))
        ahead = EventNotification.objects.create(message='@everyone', send_at=now + timedelta(hours=1))
        with tempfile.TemporaryDirectory() as tmp:
            folder, media = Path(tmp) / 'backups', Path(tmp) / 'media'
            media.mkdir()
            (media / 'a.webp').write_bytes(b'x')
            with (
                override_settings(BACKUP_DIR=folder, MEDIA_ROOT=media, PRIVATE_MEDIA_ROOT=Path(tmp) / 'private'),
                mock.patch(
                    'kingdom.management.commands.restore_db.call_command',
                    side_effect=lambda name, **_: (_ for _ in ()).throw(OSError('read-only')) if name == 'write_design' else None,
                ),
            ):
                archive = backups.create_backup(folder, keep=2)
                EventNotification.objects.filter(pk=due.pk).update(status=EventNotification.Status.SENT)
                (media / 'a.webp').unlink()
                call_command('restore_db', archive.name, stdout=io.StringIO(), stderr=io.StringIO())
                self.assertEqual((media / 'a.webp').read_bytes(), b'x')
        due.refresh_from_db()
        ahead.refresh_from_db()
        self.assertEqual(due.status, EventNotification.Status.FAILED)
        self.assertEqual(ahead.status, EventNotification.Status.PENDING)

    def test_a_restore_sends_no_private_message_again(self):
        from accounts.models import Alarm, MarchNotice, Player, SentReminder

        now = timezone.now()
        player = Player.objects.create(user=User.objects.create_user('hrac'), login='hrac', username='hrac', welcome_due=True)
        notice = MarchNotice.objects.create(player=player, fingerprint='x')
        event = KingdomEvent.objects.create(name_sk='Ruiny', starts_at=now + timedelta(minutes=10), duration_minutes=60)
        due = Alarm.objects.create(player=player, target_at=now, remind_at=now - timedelta(minutes=2))
        ahead = Alarm.objects.create(player=player, target_at=now + timedelta(hours=2), remind_at=now + timedelta(hours=1))
        sent = {'player': player, 'event': event, 'occurrence': event.starts_at, 'ok': True}
        SentReminder.objects.create(**sent, offset=60)
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with override_settings(MEDIA_ROOT=folder / 'media', PRIVATE_MEDIA_ROOT=folder / 'private'):
                archive = backups.create_backup(folder, keep=2)
                # after the backup: the alarm rang, the next reminder went out – also to a player the backup lacks
                Alarm.objects.filter(pk=due.pk).update(sent_at=now)
                Player.objects.filter(pk=player.pk).update(announced=True, welcome_due=False)
                SentReminder.objects.create(**sent, offset=15)
                newer = Player.objects.create(user=User.objects.create_user('novy'), login='novy', username='novy')
                SentReminder.objects.create(**{**sent, 'player': newer}, offset=15)
                backups.restore_backup(archive)
        self.assertEqual(sorted(SentReminder.objects.values_list('player_id', 'offset')), [(player.pk, 15), (player.pk, 60)])
        self.assertEqual(list(Alarm.objects.values_list('pk', flat=True)), [ahead.pk])
        notice.refresh_from_db()
        self.assertEqual(notice.state, MarchNotice.State.FAILED)
        player.refresh_from_db()
        self.assertEqual((player.announced, player.welcome_due), (True, False))

    def test_restore_db_replaces_a_database_that_cannot_be_read(self):
        from django.core.management import call_command

        with tempfile.TemporaryDirectory() as tmp:
            media, private = Path(tmp) / 'media', Path(tmp) / 'private'
            private.mkdir()
            (private / 'a.webp').write_bytes(b'photo')
            # the unpacked backup holds every player's data: only the owner reads it
            modes = []
            unpacked = lambda path: modes.append(path.stat().st_mode & 0o777)
            with (
                override_settings(MEDIA_ROOT=media, PRIVATE_MEDIA_ROOT=private),
                mock.patch.object(backups, '_give_up_due_messages', side_effect=unpacked),
            ):
                archive = backups.create_backup(Path(tmp) / 'backups', keep=2)
                whole = gzip.decompress(archive.read_bytes())
                # another file, and one cut off in the middle (its header still says SQLite)
                for name, content in (('garbage', b'broken disk' * 500), ('cut', whole[: len(whole) // 2]), ('page', whole[:4096])):
                    with self.subTest(name):
                        folder = Path(tmp) / name
                        folder.mkdir()
                        live = folder / 'live.sqlite3'
                        live.write_bytes(content)
                        live.with_name('live.sqlite3-wal').write_bytes(b'latest')
                        with (
                            override_settings(BACKUP_DIR=folder),
                            mock.patch.object(backups, '_db_name', return_value=str(live)),
                            mock.patch('kingdom.management.commands.restore_db.call_command'),
                        ):
                            call_command('restore_db', str(archive), stdout=io.StringIO(), stderr=io.StringIO())
                        (kept,) = folder.glob('pre-restore_*.sqlite3')
                        self.assertEqual(kept.read_bytes(), content)
                        self.assertEqual(kept.with_name(f'{kept.name}-wal').read_bytes(), b'latest')
                        self.assertEqual(kept.stat().st_mode & 0o777, 0o600)
                        self.assertEqual(len(list(folder.glob('pre-restore_*_private.tar.gz'))), 1)
                        db = sqlite3.connect(live)
                        self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
                        self.assertEqual(db.execute("SELECT COUNT(*) FROM kingdom_alliance WHERE tag = 'CS35'").fetchone()[0], 1)
                        db.close()
                self.assertEqual(modes, [0o600] * 3)


class SnapshotTests(TransactionTestCase):
    serialized_rollback = True  # see BackupTests

    def test_export_import_and_outdated_guard(self):
        from django.contrib.sessions.backends.db import SessionStore

        from . import snapshot

        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with override_settings(
                SNAPSHOT_PATH=folder / 'snapshot' / 'db.sqlite3', SNAPSHOT_BASE_PATH=folder / 'snapshot_base'
            ):
                SessionStore().create()
                self.assertTrue(snapshot.export_snapshot())
                path = folder / 'snapshot' / 'db.sqlite3'
                conn = sqlite3.connect(path)
                self.assertEqual(conn.execute('SELECT COUNT(*) FROM django_session').fetchone()[0], 0)
                self.assertEqual(conn.execute('SELECT COUNT(*) FROM kingdom_alliance').fetchone()[0], 1)
                conn.close()

                # same data → the committed file stays byte-identical
                before = path.read_bytes()
                SessionStore().create()
                self.assertFalse(snapshot.export_snapshot())
                self.assertEqual(path.read_bytes(), before)

                # a pulled snapshot that was not imported must not be overwritten
                snapshot.write_base('something-else')
                with self.assertRaises(snapshot.SnapshotOutdated):
                    snapshot.export_snapshot()

                Alliance.objects.all().delete()
                snapshot.import_snapshot()
                self.assertTrue(Alliance.objects.filter(tag='CS35').exists())
                self.assertEqual(snapshot.read_base(), snapshot.file_hash(path))
                self.assertFalse(snapshot.export_snapshot())


class EventTemplateTests(TestCase):
    def test_creates_valid_inactive_drafts_once(self):
        from io import StringIO

        from django.core.management import call_command

        from .event_templates import IRREGULAR_TEMPLATES, TEMPLATES

        Guide.objects.create(
            category='eventy', slug='more-than-gems', title_sk='MTG', html_sk='<p>x</p>', is_published=True
        )
        call_command('seed_event_templates', stdout=StringIO())
        self.assertEqual(KingdomEvent.objects.count(), len(TEMPLATES) + len(IRREGULAR_TEMPLATES))
        # rotation drafts go out only after Gether checks the dates; irregular events wait for a date (nothing planned)
        self.assertFalse(KingdomEvent.objects.filter(is_active=True, irregular=False).exists())
        for event in KingdomEvent.objects.filter(irregular=True):
            self.assertTrue(event.is_active)
            self.assertEqual(events.upcoming(event, 1, now=utc(2026, 10, 20)), [])
        for event in KingdomEvent.objects.all():
            event.full_clean()
        mtg = KingdomEvent.objects.get(name_sk='More Than Gems')
        self.assertEqual(mtg.guide.slug, 'more-than-gems')
        self.assertEqual(events.upcoming(mtg, 2, now=utc(2026, 10, 8)), [utc(2026, 10, 10), utc(2026, 11, 7)])
        self.assertEqual(KingdomEvent.objects.get(name_sk='MGE – Jazda').name_cs, 'MGE – Jízda')
        # Alliance Mobilization: a week from Monday 00:00 UTC, reminded the evening before (00:00 UTC is at night here)
        am = KingdomEvent.objects.get(name_sk='Alliance Mobilization')
        self.assertEqual((am.irregular, am.time_basis, am.duration_minutes), (True, 'utc', 7 * 24 * 60))
        self.assertEqual((am.reminders, am.player_reminders), ([EVENING_BEFORE], [EVENING_BEFORE, 180]))
        karuak = KingdomEvent.objects.get(name_sk='Karuak Ceremony')
        self.assertEqual((karuak.irregular, karuak.duration_minutes, karuak.icon), (True, 4 * 24 * 60, 'karuak'))
        self.assertEqual(karuak.reminders, [EVENING_BEFORE])
        # every template with game art gets its icon, and the icon file exists
        self.assertEqual(KingdomEvent.objects.get(name_sk='Karuak Boss').icon, 'karuak')
        self.assertEqual(KingdomEvent.objects.get(name_sk='20 GH').icon, 'gold-head')
        for event in KingdomEvent.objects.exclude(icon=''):
            self.assertIsNotNone(event_icons.icon_url(event.icon), event.icon)

        # an edited or renamed draft is never overwritten, a deleted one comes back
        KingdomEvent.objects.filter(name_sk='Golden Kingdom').delete()
        KingdomEvent.objects.filter(name_sk='Wheel of Fortune').update(repeat_days=21)
        call_command('seed_event_templates', stdout=StringIO())
        self.assertEqual(KingdomEvent.objects.count(), len(TEMPLATES) + len(IRREGULAR_TEMPLATES))
        self.assertEqual(KingdomEvent.objects.get(name_sk='Wheel of Fortune').repeat_days, 21)

    def test_initial_events_are_valid_and_created_once(self):
        from io import StringIO

        from django.core.management import call_command

        from .event_templates import INITIAL_EVENTS

        rows = json.loads(INITIAL_EVENTS.read_text(encoding='utf-8'))
        Guide.objects.create(
            category='eventy', slug='more-than-gems', title_sk='MTG', html_sk='<p>x</p>', is_published=True
        )
        KingdomEvent.objects.create(name_sk='Silk Road', starts_at=utc(2026, 10, 9, 18), repeat_days=0, is_active=False)
        call_command('seed_initial_events', stdout=StringIO())
        self.assertEqual(KingdomEvent.objects.count(), len(rows))
        for event in KingdomEvent.objects.all():
            event.full_clean()
            if event.icon:
                self.assertIsNotNone(event_icons.icon_url(event.icon), event.icon)
        # guides are linked by slug, a missing one is left empty; an existing event is never overwritten
        self.assertEqual(KingdomEvent.objects.get(name_sk='More Than Gems').guide.slug, 'more-than-gems')
        self.assertIsNone(KingdomEvent.objects.get(name_sk='Ark of Osiris').guide)
        self.assertFalse(KingdomEvent.objects.get(name_sk='Silk Road').is_active)
        call_command('seed_initial_events', stdout=StringIO())
        self.assertEqual(KingdomEvent.objects.count(), len(rows))

    def test_export_initial_events_round_trips(self):
        from io import StringIO

        from django.core.management import call_command

        from . import event_templates

        guide = Guide.objects.create(
            category='eventy', slug='more-than-gems', title_sk='MTG', html_sk='<p>x</p>', is_published=True
        )
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'initial_events.json'
            path.write_text(json.dumps([{'name_sk': 'Ark of Osiris'}]), encoding='utf-8')
            KingdomEvent.objects.create(
                name_sk='More Than Gems', starts_at=utc(2026, 10, 10), repeat_days=28, until=date(2026, 12, 31),
                guide=guide, reminders=[1440],
            )  # fmt: skip
            ark = KingdomEvent.objects.create(name_sk='Ark of Osiris', starts_at=utc(2026, 10, 14), repeat_days=14)
            ark.variants.create(name_sk='Training Day', max_reward_sk='8 100 min')
            with mock.patch.object(event_templates, 'INITIAL_EVENTS', path):
                call_command('export_initial_events', stdout=StringIO())
                rows = json.loads(path.read_text(encoding='utf-8'))
                # the file's order first, new events at the end
                self.assertEqual([r['name_sk'] for r in rows], ['Ark of Osiris', 'More Than Gems'])
                self.assertEqual(list(rows[1]), event_templates.INITIAL_FIELDS)
                self.assertEqual(
                    (rows[1]['starts_at'], rows[1]['until'], rows[1]['guide']),
                    ('2026-10-10T00:00:00+00:00', '2026-12-31', 'more-than-gems'),
                )
                self.assertIsNone(rows[0]['guide'])
                # the types of the runs go along, the event without any has no key
                self.assertEqual(
                    rows[0]['variants'],
                    [{'name_sk': 'Training Day', 'name_cs': '', 'name_en': '', 'icon': 'training-day',
                      'max_reward_sk': '8 100 min', 'max_reward_cs': '', 'max_reward_en': '', 'order': 0}],
                )  # fmt: skip
                self.assertNotIn('variants', rows[1])

                before = list(KingdomEvent.objects.order_by('name_sk').values(*event_templates.INITIAL_FIELDS))
                KingdomEvent.objects.all().delete()
                self.assertEqual(len(event_templates.create_initial_events()), 2)
            after = list(KingdomEvent.objects.order_by('name_sk').values(*event_templates.INITIAL_FIELDS))
            self.assertEqual(after, before)
            self.assertEqual(
                list(KingdomEvent.objects.get(name_sk='Ark of Osiris').variants.values_list('name_sk', 'icon')),
                [('Training Day', 'training-day')],
            )

    def test_hunt_for_history_is_split_into_hammer_and_egg(self):
        from importlib import import_module

        from django.apps import apps

        split = import_module('kingdom.migrations.0008_hunt_for_history_hammer_and_egg').split
        event = KingdomEvent.objects.create(
            name_sk='Hunt for History (vajce)', name_cs='Hunt for History (vejce)', icon='egg',
            starts_at=utc(2026, 10, 16), duration_minutes=2880, repeat_days=14,
        )
        EventNotification.objects.create(title='x', send_at=utc(2026, 10, 29), event=event)
        split(apps, None)
        split(apps, None)  # once only
        hammer = KingdomEvent.objects.get(pk=event.pk)
        egg = KingdomEvent.objects.get(name_sk='Hunt for History (vajce)')
        self.assertEqual((hammer.name_sk, hammer.repeat_days, hammer.starts_at), ('Hunt for History (kladivo)', 28, utc(2026, 10, 16)))
        self.assertEqual((egg.name_cs, egg.icon, egg.repeat_days, egg.starts_at), ('Hunt for History (vejce)', 'egg', 28, utc(2026, 10, 30)))
        self.assertEqual(KingdomEvent.objects.count(), 2)
        self.assertFalse(EventNotification.objects.exists())

    def test_the_egg_is_holy_knights_treasure_and_the_hammer_hunt_for_history(self):
        from importlib import import_module

        from django.apps import apps

        rename = import_module('kingdom.migrations.0009_holy_knights_treasure').rename
        hammer = KingdomEvent.objects.create(name_sk='Hunt for History (kladivo)', icon='egg', starts_at=utc(2026, 10, 16))
        egg = KingdomEvent.objects.create(
            name_sk='Hunt for History (vajce)', name_cs='Hunt for History (vejce)', icon='egg', starts_at=utc(2026, 10, 30)
        )
        EventNotification.objects.create(title='Hunt for History (vajce)', send_at=utc(2026, 10, 29), event=egg)
        rename(apps, None)
        hammer.refresh_from_db()
        egg.refresh_from_db()
        self.assertEqual((hammer.name_sk, hammer.name_cs, hammer.icon), ('Hunt for History', '', 'hammer'))
        self.assertEqual((egg.name_sk, egg.name_cs, egg.icon), ("Holy Knight's Treasure", '', 'egg'))
        self.assertFalse(EventNotification.objects.exists())

    def test_holy_knights_treasure_takes_turns_with_three_equipment_sets(self):
        from importlib import import_module

        from django.apps import apps

        split = import_module('kingdom.migrations.0010_holy_knights_treasure_sets').split
        egg = KingdomEvent.objects.create(
            name_sk="Holy Knight's Treasure", icon='egg', starts_at=utc(2026, 10, 30), duration_minutes=2880,
            repeat_days=28,
        )
        EventNotification.objects.create(title="Holy Knight's Treasure", send_at=utc(2026, 10, 29), event=egg)
        split(apps, None)
        split(apps, None)  # once only
        sets = list(KingdomEvent.objects.order_by('starts_at').values_list('name_cs', 'starts_at', 'repeat_days', 'icon'))
        self.assertEqual(sets, [
            ("Holy Knight's Treasure – hruď, rukavice, boty", utc(2026, 10, 30), 84, 'egg'),
            ("Holy Knight's Treasure – helma, kalhoty", utc(2026, 11, 27), 84, 'egg'),
            ("Holy Knight's Treasure – zbraň, doplňky", utc(2026, 12, 25), 84, 'egg'),
        ])  # fmt: skip
        # the first set keeps the original event (and the players' reminders of it)
        self.assertEqual(KingdomEvent.objects.get(pk=egg.pk).name_sk, "Holy Knight's Treasure – hruď, rukavice, topánky")
        self.assertFalse(EventNotification.objects.exists())

    def test_karuak_ceremony_is_added_once_to_a_kingdom_with_events(self):
        from importlib import import_module

        from django.apps import apps

        create = import_module('kingdom.migrations.0014_karuak_ceremony').create
        create(apps, None)
        self.assertFalse(KingdomEvent.objects.exists())  # a new database takes initial_events.json
        KingdomEvent.objects.create(name_sk='MGE', starts_at=utc(2026, 10, 5))
        create(apps, None)
        create(apps, None)
        karuak = KingdomEvent.objects.get(name_sk='Karuak Ceremony')
        self.assertEqual((karuak.starts_at, karuak.duration_minutes), (utc(2026, 10, 14), 3 * 24 * 60))
        self.assertEqual((karuak.irregular, karuak.time_basis, karuak.icon), (True, 'utc', 'ceroli'))
        self.assertEqual((karuak.reminders, karuak.player_reminders), ([EVENING_BEFORE], [EVENING_BEFORE, 180]))
        karuak.full_clean()

    def test_karuak_ceremony_runs_four_days(self):
        from importlib import import_module

        from django.apps import apps

        four_days = import_module('kingdom.migrations.0017_karuak_ceremony_four_days').four_days
        karuak = KingdomEvent.objects.create(
            name_sk='Karuak Ceremony', starts_at=utc(2026, 10, 14), duration_minutes=3 * 24 * 60, irregular=True
        )
        pending = EventNotification.objects.create(
            title='x', send_at=utc(2026, 10, 13, 16), event=karuak, occurrence_start=utc(2026, 10, 14), offset_minutes=-1080
        )
        sent = EventNotification.objects.create(
            title='y', send_at=utc(2026, 10, 12), status=EventNotification.Status.SENT, event=karuak
        )
        # a Karuak Ceremony moved by hand in the admin stays as it is
        moved = KingdomEvent.objects.create(
            name_sk='Karuak Ceremony', starts_at=utc(2026, 11, 4), duration_minutes=3 * 24 * 60, irregular=True
        )
        four_days(apps, None)
        four_days(apps, None)
        karuak.refresh_from_db()
        self.assertEqual(karuak.duration_minutes, 4 * 24 * 60)
        self.assertEqual(list(events.overlapping(karuak, utc(2026, 10, 17, 23), utc(2026, 10, 18))), [utc(2026, 10, 14)])
        self.assertFalse(EventNotification.objects.filter(pk=pending.pk).exists())
        self.assertTrue(EventNotification.objects.filter(pk=sent.pk).exists())
        moved.refresh_from_db()
        self.assertEqual(moved.duration_minutes, 3 * 24 * 60)

    def test_irregular_event_has_no_cycle(self):
        event = KingdomEvent(name_sk='Silk Road', starts_at=utc(2026, 10, 9, 18), repeat_days=7, irregular=True)
        with self.assertRaises(ValidationError) as ctx:
            event.full_clean()
        self.assertIn('repeat_days', ctx.exception.message_dict)


class DiscordTimeTests(SimpleTestCase):
    """The time in Discord messages written out in Slovak or Czech (Gether 13. 11. 2026) – not Discord's <t:…>,
    which takes the language of each reader's app"""

    def test_the_day_and_time_in_the_kingdoms_zone(self):
        from .discord_time import when

        # 19:00 UTC in November = 20:00 in Bratislava, 18:00 UTC in summer = 20:00 too
        self.assertEqual(when(utc(2026, 11, 13, 19)), 'piatok 13. novembra 2026 o 20:00')
        self.assertEqual(when(utc(2026, 11, 13, 19), 'cs'), 'pátek 13. listopadu 2026 ve 20:00')
        self.assertEqual(when(utc(2026, 7, 5, 18), 'cs'), 'neděle 5. července 2026 ve 20:00')

    def test_czech_ve_before_two_consonants(self):
        from .discord_time import when

        # November: Bratislava = UTC+1
        texts = [when(utc(2026, 11, 12, 23) + timedelta(hours=hour), 'cs') for hour in range(24)]
        self.assertEqual(
            [hour for hour, text in enumerate(texts) if f' ve {hour:02}:00' in text], [2, 3, 4, 12, 13, 14, 20, 21, 22, 23]
        )
        self.assertTrue(all(f' v {hour:02}:00' in texts[hour] for hour in (0, 1, 5, 11, 15, 19)))

    def test_the_weekday_in_the_channel_sentence(self):
        from .discord_time import STANDARD_MESSAGES

        expected = {
            9: 'v pondelok', 10: 'v utorok', 11: 'v stredu', 12: 'vo štvrtok', 13: 'v piatok', 14: 'v sobotu', 15: 'v nedeľu',
        }  # fmt: skip
        for day, text in expected.items():
            start = utc(2026, 11, day, 19)
            event = KingdomEvent(name_sk='MGE', starts_at=start, message=STANDARD_MESSAGES['sk'])
            sentence = f'**MGE** začína {text} {day}. novembra 2026 o 20:00 (o 1 h).'
            self.assertEqual(events.render(event, start, at=start - timedelta(hours=1)), sentence)
        # Gether's own text gets the plain day
        event.message = 'Začiatok: {start}'
        self.assertEqual(events.render(event, start), 'Začiatok: nedeľa 15. novembra 2026 o 20:00')
        from .discord_time import when

        self.assertEqual(when(utc(2026, 11, 11, 19), 'cs', in_sentence=True), 've středu 11. listopadu 2026 ve 20:00')
        self.assertEqual(when(utc(2026, 11, 11, 19), 'en', in_sentence=True), 'Wednesday 11 November 2026 at 20:00 CET')

    def test_how_long_until_it(self):
        from .discord_time import until

        start = utc(2026, 11, 13, 19)
        cases = [
            (timedelta(hours=11), 'sk', 'o 11 h'),
            (timedelta(hours=11), 'cs', 'za 11 h'),
            (timedelta(minutes=90), 'sk', 'o 1 h 30 min'),
            (timedelta(minutes=10), 'cs', 'za 10 min'),
            (timedelta(days=1, hours=6, minutes=20), 'sk', 'o 1 deň 6 h'),
            (timedelta(days=3), 'cs', 'za 3 dny'),
            # sent a minute late
            (timedelta(days=2, minutes=-1), 'sk', 'o 2 dni'),
            (timedelta(days=2, minutes=-1), 'en', 'in 2 days'),
            (timedelta(days=1, minutes=-1), 'sk', 'o 1 deň'),
            (timedelta(hours=23, minutes=30), 'sk', 'o 23 h 30 min'),
            (timedelta(days=7), 'sk', 'o 7 dní'),
            (timedelta(seconds=20), 'sk', 'teraz'),
            (-timedelta(minutes=5), 'cs', 'teď'),
        ]
        for ahead, lang, text in cases:
            self.assertEqual(until(start, start - ahead, lang), text, (ahead, lang))
