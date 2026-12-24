import logging
import signal
import sys
import time
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import close_old_connections, connection
from django.db.migrations.executor import MigrationExecutor
from django.utils import timezone

from accounts.alarms import prune_alarms, send_alarms
from accounts.cleanup import sweep_files
from accounts.evaluation_history import prune as prune_evaluation_history
from accounts.violations import prune as prune_violations
from accounts.newcomers import announce_new_players, send_welcomes
from accounts.notices import send_march_notices
from accounts.reminders import DiscordPaused, prune_sent, send_personal_reminders
from kingdom.backups import backup_due, create_backup, sweep_unfinished
from kingdom.discord import send_due
from kingdom.events import plan_reminders
from kingdom.overview import Heartbeat

log = logging.getLogger(__name__)

TICK_SECONDS = 30
WAIT_SECONDS = 5
PLAN_SECONDS = 300
BACKUP_CHECK_SECONDS = 3600
SESSION_CLEANUP_SECONDS = 24 * 3600


def database_ready() -> bool:
    """The backend has migrated the database and filled a new one (entrypoint.sh). The worker starts beside it: before
    that it would back up an empty database – and count it as this week's backup – or read columns not there yet."""
    path = Path(settings.SQLITE_PATH)
    if (path.parent / 'first_start').exists():
        return False
    if not connection.is_in_memory_db() and not (path.exists() and path.stat().st_size):
        return False  # not even connecting: that would create the file and hide the first start from the backend
    executor = MigrationExecutor(connection)
    return not executor.migration_plan(executor.loader.graph.leaf_nodes())


class Command(BaseCommand):
    help = (
        'Background loop: plans reminders of recurring kingdom events, sends due Discord notifications and the '
        "players' personal reminders, tells the superadmin about new players, backs up the database every "
        'BACKUP_INTERVAL_DAYS and deletes expired sessions and old reminder logs once a day.'
    )

    stopping = sleeping = False

    def stop(self, *_):
        """docker stop / a new deploy: the message or backup in progress is finished, a sleeping worker ends at once
        (without a handler the process with PID 1 ignores the signal and is killed after 10 s, whatever it does)"""
        self.stopping = True
        if self.sleeping:
            sys.exit(0)

    def pause(self, seconds):
        self.sleeping = True
        if self.stopping:
            sys.exit(0)
        time.sleep(seconds)
        self.sleeping = False

    def wait_for_database(self):
        waiting = False
        while True:
            try:
                if database_ready():
                    return
            except Exception:
                log.exception('The database is not ready')
            if not waiting:
                waiting = True
                log.info('Waiting for the backend to migrate the database')
            close_old_connections()
            self.pause(WAIT_SECONDS)

    def handle(self, *args, **options):
        signal.signal(signal.SIGTERM, self.stop)
        self.wait_for_database()
        folder = Path(settings.BACKUP_DIR)
        log.info('Worker started (backups → %s every %s days)', folder, settings.BACKUP_INTERVAL_DAYS)
        heartbeat = Heartbeat(folder)  # keeps the last backup across restarts
        next_plan = next_backup_check = next_session_cleanup = 0.0
        while True:
            close_old_connections()
            if time.monotonic() >= next_plan:
                next_plan = time.monotonic() + PLAN_SECONDS
                try:
                    if planned := plan_reminders():
                        log.info('Planned %s event reminders', planned)
                except Exception:
                    log.exception('Planning event reminders failed')

            try:
                send_due()
            except Exception:  # keep the loop alive – e.g. tables not migrated yet on first start
                log.exception('Sending notifications failed')

            try:
                send_personal_reminders()
            except Exception:
                log.exception('Sending personal reminders failed')

            try:
                send_alarms()
            except DiscordPaused:
                pass  # the rest waits for the next tick
            except Exception:
                log.exception('Sending alarms failed')

            try:
                # a player signing in for the first time waits for the superadmin – who gets a Discord DM about it
                announce_new_players(timezone.now())
            except DiscordPaused:
                pass
            except Exception:
                log.exception('Announcing new players failed')

            try:
                # ... and the player they approve gets a DM that they can start
                send_welcomes(timezone.now())
            except DiscordPaused:
                pass
            except Exception:
                log.exception('Sending welcomes to approved players failed')

            try:
                # the superadmin's notices about wrong pairs and formations in the players' marches
                send_march_notices(timezone.now())
            except DiscordPaused:
                pass
            except Exception:
                log.exception('Sending march notices failed')

            if time.monotonic() >= next_backup_check:
                next_backup_check = time.monotonic() + BACKUP_CHECK_SECONDS
                try:
                    if backup_due(folder, settings.BACKUP_INTERVAL_DAYS):
                        archive = create_backup(folder, settings.BACKUP_KEEP)
                        heartbeat.backup_written(archive)
                        log.info('Backup written: %s', archive)
                    else:
                        heartbeat.backup_current(folder)
                except Exception as exc:
                    heartbeat.backup_failed(exc)  # the superadmin's red "!" in the header
                    log.exception('Backup failed')

            if time.monotonic() >= next_session_cleanup:
                next_session_cleanup = time.monotonic() + SESSION_CLEANUP_SECONDS
                try:
                    # expired logins (player user IDs) and unfinished Discord sign-ins would pile up, also in backups
                    call_command('clearsessions')
                except Exception:
                    log.exception('Clearing expired sessions failed')
                try:
                    # a backup killed by a restart leaves its unpacked copy; the next one comes only in a week
                    sweep_unfinished(folder)
                except Exception:
                    log.exception('Sweeping unfinished backups failed')
                try:
                    prune_sent()
                    prune_alarms()
                except Exception:
                    log.exception('Pruning sent reminders failed')
                try:
                    # the history of the KvK evaluation after 180 days (privacy page)
                    prune_evaluation_history()
                except Exception:
                    log.exception('Pruning the evaluation history failed')
                try:
                    # yellow cards after ViolationSettings.keep_days (privacy page)
                    prune_violations()
                except Exception:
                    log.exception('Pruning the violations failed')
                try:
                    # screenshot files without a row (privacy page)
                    sweep_files()
                except Exception:
                    log.exception('Sweeping screenshot files failed')

            heartbeat.tick()  # a file for the admin overview, never a DB write
            self.pause(TICK_SECONDS)
