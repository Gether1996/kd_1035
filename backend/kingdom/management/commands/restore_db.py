from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

from kingdom.backups import files_archive, restore_backup, restore_files, safety_copy


class Command(BaseCommand):
    help = (
        'Restores the database from a backup file (name inside BACKUP_DIR or a full path) and puts back the '
        'uploads and the private photos of the same backup (_uploads.tar.gz, _private.tar.gz), if there are such.'
    )

    def add_arguments(self, parser):
        parser.add_argument('backup', help='e.g. kd1035_2026-10-07_120000.sqlite3.gz')

    def handle(self, *args, **options):
        archive = Path(options['backup'])
        if not archive.is_absolute():
            archive = Path(settings.BACKUP_DIR) / archive
        if not archive.is_file():
            raise CommandError(f'{archive} does not exist')
        safety, broken = safety_copy(Path(settings.BACKUP_DIR))
        if broken:
            self.stderr.write(f'The current database cannot be read ({broken}), it is kept as it is')
        self.stdout.write(f'The current database was saved as {safety.name} first')
        restore_backup(archive)
        # the backup may predate migrations the running code needs (the same steps as import_snapshot)
        call_command('migrate', interactive=False, verbosity=0)
        call_command('sync_meta_guides')
        call_command('ensure_superuser')
        self.stdout.write(self.style.SUCCESS(f'Database restored from {archive.name}'))
        for arcname in ('private', 'uploads'):
            files = files_archive(archive, arcname)
            if files.is_file():
                count = restore_files(files, arcname)
                self.stdout.write(self.style.SUCCESS(f'Files restored from {files.name}: {count} missing ones'))
        try:
            call_command('write_design')
        except OSError as exc:
            # everything is restored; the backend writes the design at its next start
            self.stderr.write(f'The design file was not written: {exc}')
