import os
import subprocess
import tempfile
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

SCRIPT = Path(settings.BASE_DIR) / 'check_instance.sh'


class CheckInstanceTests(SimpleTestCase):
    """check_instance.sh – a container of one kingdom never starts on the database of another."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Path(folder.name) / 'db.sqlite3'
        self.mark = Path(folder.name) / 'kd_instance'

    def run_script(self, instance=None, *args):
        env = {k: v for k, v in os.environ.items() if k != 'KD_INSTANCE'} | {'SQLITE_PATH': str(self.db)}
        if instance is not None:
            env['KD_INSTANCE'] = instance
        return subprocess.run(['sh', str(SCRIPT), *args], env=env, capture_output=True, text=True)

    def test_a_new_volume_is_marked_and_starts_again(self):
        self.assertEqual(self.run_script('kd2492').returncode, 0)
        self.assertEqual(self.mark.read_text().strip(), 'kd2492')
        self.db.write_text('data')
        self.assertEqual(self.run_script('kd2492').returncode, 0)

    def test_the_database_of_kd1035_from_before_the_marks_keeps_working(self):
        self.db.write_text('data')
        # .env of the server has no KD_INSTANCE, or an empty one
        for instance in (None, '', 'kd1035'):
            self.assertEqual(self.run_script(instance).returncode, 0)
        self.assertEqual(self.mark.read_text().strip(), 'kd1035')

    def test_another_kingdom_is_refused_with_and_without_a_mark(self):
        self.db.write_text('data')
        for marked in (False, True):
            if marked:
                self.mark.write_text('kd1035\n')
            for args in ((), ('--check',)):
                result = self.run_script('kd2492', *args)
                self.assertEqual(result.returncode, 1)
                self.assertIn('COMPOSE_PROJECT_NAME=kd2492', result.stderr)
            self.assertEqual(self.db.read_text(), 'data')
            self.assertEqual(self.mark.exists(), marked)

    def test_the_worker_only_checks(self):
        self.assertEqual(self.run_script('kd2492', '--check').returncode, 0)
        self.assertFalse(self.mark.exists())
