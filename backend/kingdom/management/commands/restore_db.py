from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from kingdom.backups import pre_restore_copy, private_archive, restore_backup, restore_private


class Command(BaseCommand):
    help = (
        'Restores the database from a backup file (name inside BACKUP_DIR or a full path) and puts back the players\' '
        'screenshots of the same backup (_private.tar.gz), if there is one.'
    )

    def add_arguments(self, parser):
        parser.add_argument('backup', help='e.g. kd1035_2026-10-07_120000.sqlite3.gz')

    def handle(self, *args, **options):
        archive = Path(options['backup'])
        if not archive.is_absolute():
            archive = Path(settings.BACKUP_DIR) / archive
        if not archive.is_file():
            raise CommandError(f'{archive} does not exist')
        safety = pre_restore_copy(Path(settings.BACKUP_DIR))
        self.stdout.write(f'The current database was saved as {safety.name} first')
        restore_backup(archive)
        # the backup may predate migrations the running code needs (the same steps as import_snapshot)
        call_command('migrate', interactive=False, verbosity=0)
        call_command('sync_meta_guides')
        call_command('ensure_superuser')
        self.stdout.write(self.style.SUCCESS(f'Database restored from {archive.name}'))
        screenshots = private_archive(archive)
        if screenshots.is_file():
            count = restore_private(screenshots)
            self.stdout.write(self.style.SUCCESS(f'Screenshots restored from {screenshots.name}: {count} files'))
