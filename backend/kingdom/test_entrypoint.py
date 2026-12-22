import os
import stat
import subprocess
import tempfile
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase


class EntrypointTests(SimpleTestCase):
    """entrypoint.sh with a stand-in `python` that writes down what it was asked to do."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.db = self.folder / 'db.sqlite3'
        self.calls = self.folder / 'calls'
        python = self.folder / 'python'
        python.write_text('#!/bin/sh\necho "$2" >> "$CALLS"\necho x >> "$SQLITE_PATH"\n[ "$2" != "$FAIL" ]\n')
        python.chmod(python.stat().st_mode | stat.S_IXUSR)
        self.script = self.folder / 'entrypoint.sh'
        source = (Path(settings.BASE_DIR) / 'entrypoint.sh').read_text(encoding='utf-8')
        self.script.write_text(source.replace('/app/check_instance.sh', str(Path(settings.BASE_DIR) / 'check_instance.sh')))

    def start(self, fail='') -> list[str]:
        self.calls.write_text('')
        env = os.environ | {
            'PATH': f"{self.folder}:{os.environ['PATH']}", 'SQLITE_PATH': str(self.db), 'CALLS': str(self.calls), 'FAIL': fail,
        }
        subprocess.run(['sh', str(self.script), 'true'], env=env, capture_output=True, check=False)
        return self.calls.read_text().split()

    def test_a_first_start_stopped_half_way_is_finished_by_the_next_one(self):
        self.assertNotIn('init_instance', self.start(fail='migrate'))
        self.assertTrue(self.db.stat().st_size)
        finished = self.start()
        self.assertIn('seed_initial_events', finished)
        self.assertIn('init_instance', finished)
        # and never again
        self.assertNotIn('init_instance', self.start())

    def test_a_database_that_was_here_before_is_never_seeded(self):
        self.db.write_text('data')
        calls = self.start()
        self.assertIn('migrate', calls)
        self.assertNotIn('seed_initial_events', calls)
