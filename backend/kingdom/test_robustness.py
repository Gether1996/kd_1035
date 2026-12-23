"""One bad value or an unlucky moment must not take the website, the reminders or the backups down (autopilot 23. 12.
2026): dates at the edge of the calendar, JSON no database can carry, a worker faster than the migrations, a backup
killed half-way."""

import json
import os
import sqlite3
import tempfile
import time
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from unittest import mock

from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from accounts.models import EvaluationSettings, EventNote, ForumThread

from . import backups, events
from .management.commands import run_worker
from .models import KingdomEvent

NOW = datetime(2026, 12, 23, 9, tzinfo=UTC)


def an_event(**fields) -> KingdomEvent:
    fields = {'name_sk': 'Lov', 'starts_at': NOW + timedelta(days=1), 'repeat_days': 7, **fields}
    return KingdomEvent.objects.create(**fields)


class BadValueTests(TestCase):
    def setUp(self):
        self.client.force_login(User.objects.create_superuser('gether', password='x'))

    def send(self, method, url, body):
        body = body if isinstance(body, str) else json.dumps(body)
        return getattr(self.client, method)(url, body, content_type='application/json')

    def test_repeat_until_the_year_9999_is_refused(self):
        event = an_event()
        for values in ({'until': '9999-12-31'}, {'until': '1999-12-31'}, {'starts_at': '9999-12-31T23:00:00Z'}):
            with self.subTest(values=values):
                refused = self.send('patch', f'/api/events/manage/{event.pk}/', values)
                self.assertEqual(refused.status_code, 400, refused.content)
        new = {'name_sk': 'Nový', 'starts_at': '2026-12-30T00:00:00Z', 'repeat_days': 7, 'until': '9999-12-31'}
        self.assertEqual(self.send('post', '/api/events/manage/', new).status_code, 400)
        self.assertFalse(KingdomEvent.objects.filter(name_sk='Nový').exists())

    def test_such_a_date_saved_before_takes_nothing_down(self):
        event = an_event()
        KingdomEvent.objects.filter(pk=event.pk).update(until=date.max)
        self.assertEqual(self.client.get('/api/events/').status_code, 200)
        self.assertEqual(self.client.get('/api/calendar.ics').status_code, 200)
        self.assertEqual(self.client.get('/api/events/manage/').status_code, 200)
        events.plan_reminders()

    def test_the_admin_list_shows_a_reason_about_a_field_it_has_not(self):
        event = an_event()
        KingdomEvent.objects.exclude(pk=event.pk).delete()
        KingdomEvent.objects.filter(pk=event.pk).update(until=date(2999, 1, 1))
        rows = {'form-TOTAL_FORMS': 1, 'form-INITIAL_FORMS': 1, 'form-0-id': event.pk, '_save': 'x'}
        page = self.client.post('/admin/kingdom/kingdomevent/', rows)
        self.assertContains(page, 'Rok musí byť od 2000 do 2100.')

    def test_the_first_and_the_last_day_of_the_calendar(self):
        event = an_event()
        for start in ('0001-01-01T00:00:00+14:00', '9999-12-31T23:59:59-12:00'):
            with self.subTest(start=start):
                self.assertEqual(
                    self.send('put', f'/api/events/manage/{event.pk}/run/', {'start': start, 'variant': 1}).status_code,
                    400,
                )
                refused = self.send('post', f'/api/events/manage/{event.pk}/notes/', {'text': 'x', 'run_start': start})
                self.assertEqual(refused.status_code, 400)
        self.assertFalse(EventNote.objects.exists())

    def test_json_no_database_can_carry(self):
        bad = {
            'half a surrogate pair': '{"settings": {"note": "\\ud800"}}',
            'as a key': '{"settings": {"\\ud800": 1}}',
            'infinity': '{"settings": {"power": 1e999}}',
            'over 64 bits': '{"settings": {"marches": {"max": 1' + '0' * 400 + '}}}',
            'nested': '[' * 100_000,
        }
        for name, body in bad.items():
            with self.subTest(name):
                self.assertEqual(self.send('put', '/api/evaluation/settings/', body).status_code, 400)
        self.assertFalse(EvaluationSettings.objects.exclude(data={}).exists())
        self.assertEqual(self.client.get('/api/evaluation/').status_code, 200)

    def test_an_emoji_is_a_whole_pair(self):
        event = an_event()
        saved = self.send('post', f'/api/events/manage/{event.pk}/notes/', '{"text": "\\ud83d\\ude00"}')
        self.assertEqual(saved.status_code, 201, saved.content)
        self.assertEqual(EventNote.objects.get().text, '\N{GRINNING FACE}')

    def test_the_forum_ignores_odd_parameters(self):
        self.client.logout()
        thread = ForumThread.objects.create(title='x', last_post_at=timezone.now())
        for query in ('after=%C2%B2', 'after=' + '9' * 5000, 'after=1&since=0001-01-01T00:00:00%2B14:00'):
            with self.subTest(query[:20]):
                self.assertEqual(self.client.get(f'/api/forum/{thread.pk}/?{query}').status_code, 200)


class WorkerStartTests(SimpleTestCase):
    databases = {'default'}

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        settings = override_settings(SQLITE_PATH=self.folder / 'db.sqlite3')
        settings.enable()
        self.addCleanup(settings.disable)

    def test_waits_for_the_migrations_and_the_first_content(self):
        self.assertTrue(run_worker.database_ready())
        (self.folder / 'first_start').touch()
        self.assertFalse(run_worker.database_ready())
        (self.folder / 'first_start').unlink()
        with mock.patch.object(run_worker.MigrationExecutor, 'migration_plan', return_value=['0099']):
            self.assertFalse(run_worker.database_ready())

    def test_never_creates_the_database_the_backend_has_not_started(self):
        with (
            mock.patch.object(run_worker.connection, 'is_in_memory_db', return_value=False),
            mock.patch.object(run_worker, 'MigrationExecutor') as executor,
        ):
            self.assertFalse(run_worker.database_ready())
            self.assertFalse((self.folder / 'db.sqlite3').exists())
            (self.folder / 'db.sqlite3').touch()  # still empty
            self.assertFalse(run_worker.database_ready())
            executor.assert_not_called()

    def test_nothing_runs_before_that(self):
        with (
            mock.patch.object(run_worker, 'database_ready', side_effect=[False, OSError('locked'), True]) as ready,
            mock.patch.object(run_worker, 'close_old_connections'),
            mock.patch.object(run_worker, 'log'),
            mock.patch.object(run_worker, 'Heartbeat', side_effect=KeyboardInterrupt) as heartbeat,
            mock.patch('time.sleep'),
            self.assertRaises(KeyboardInterrupt),
        ):
            call_command('run_worker')
        self.assertEqual(ready.call_count, 3)
        heartbeat.assert_called_once()

    def test_a_stop_ends_the_sleep_but_not_the_work(self):
        worker = run_worker.Command()
        worker.stop()  # in the middle of a message: goes on …
        with mock.patch('time.sleep') as sleep, self.assertRaises(SystemExit):
            worker.pause(30)  # … and ends before the next sleep
        sleep.assert_not_called()
        asleep = run_worker.Command()
        with mock.patch('time.sleep', side_effect=lambda _: asleep.stop()), self.assertRaises(SystemExit):
            asleep.pause(30)


class UnfinishedBackupTests(TransactionTestCase):
    serialized_rollback = True

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        settings = override_settings(MEDIA_ROOT=self.folder / 'media', PRIVATE_MEDIA_ROOT=self.folder / 'private')
        settings.enable()
        self.addCleanup(settings.disable)

    def leave(self, name, hours):
        path = self.folder / name
        path.write_bytes(b'players')
        when = time.time() - hours * 3600
        os.utime(path, (when, when))
        return path

    def test_what_a_killed_backup_left_goes_with_the_next_one(self):
        stem = f'{backups.prefix()}2026-01-01_000000'
        left = [
            self.leave(f'{stem}{end}', 2)
            for end in (
                '.sqlite3.gz.raw', '.sqlite3.gz.raw-journal', '.sqlite3.gz.part', '_uploads.tar.gz.part', '.sqlite3.restore',
            )
        ]  # fmt: skip
        old = self.leave(f'{stem}.sqlite3', 24 * 90)  # a killed backup of an older version of the website
        fresh = self.leave(f'{backups.prefix()}2026-01-02_000000.sqlite3.gz.raw', 0)  # backup_db by hand, just running
        unpacked = self.leave(f'{backups.prefix()}2026-01-03_000000.sqlite3', 2)  # gunzip by hand, yesterday
        foreign = self.leave('notes.part', 2)
        archive = backups.create_backup(self.folder, keep=8)
        self.assertEqual([path.name for path in [*left, old] if path.exists()], [])
        self.assertTrue(all(path.exists() for path in (archive, fresh, unpacked, foreign)))

    def test_a_damaged_archive_leaves_nothing_unpacked(self):
        archive = backups.create_backup(self.folder, keep=8)
        data = archive.read_bytes()
        archive.write_bytes(data[: len(data) * 3 // 4])
        with self.assertRaises((EOFError, OSError, sqlite3.DatabaseError)):
            backups.restore_backup(archive)
        self.assertEqual(sorted(path.name for path in self.folder.iterdir()), [archive.name])

    def test_a_backup_of_an_empty_database_is_due_again(self):
        archive = self.leave(f'{backups.prefix()}2999-01-01_000000.sqlite3.gz', 0)
        self.assertTrue(backups.backup_due(self.folder, 7))
        archive.write_bytes(b'x' * backups.EMPTY_BYTES)
        self.assertFalse(backups.backup_due(self.folder, 7))
        archive.unlink()
        self.assertGreater(backups.create_backup(self.folder, keep=8).stat().st_size, 5 * backups.EMPTY_BYTES)
        self.assertLess(timezone.now() - backups.latest_backup_time(self.folder), timedelta(minutes=5))
