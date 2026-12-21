import tempfile
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings

from . import design_file
from .models import SiteSettings


class DesignTests(TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        media = override_settings(MEDIA_ROOT=Path(folder.name))
        media.enable()
        self.addCleanup(media.disable)
        self.admin = get_user_model().objects.create_superuser('boss', password='x')
        self.player = get_user_model().objects.create_user('player', password='x')

    def put(self, design):
        return self.client.put('/api/design/', {'design': design}, content_type='application/json')

    def test_everyone_reads_the_default_and_nothing_is_written(self):
        self.assertEqual(self.client.get('/api/design/').json(), {'design': 'dusk'})
        self.assertFalse(SiteSettings.objects.exists())

    def test_the_kingdoms_pack_can_have_its_own_default(self):
        with override_settings(INSTANCE={'design': 'jade'}):
            self.assertEqual(SiteSettings.current_design(), 'jade')

    def test_superadmin_changes_it_for_everyone(self):
        self.client.force_login(self.admin)
        self.assertEqual(self.put('fjord').json(), {'design': 'fjord'})
        self.assertEqual(design_file.path().read_bytes(), b'fjord')
        self.client.logout()
        self.assertEqual(self.client.get('/api/design/').json(), {'design': 'fjord'})

    def test_nobody_else_changes_it(self):
        self.assertEqual(self.put('fjord').status_code, 403)
        self.client.force_login(self.player)
        self.assertEqual(self.put('fjord').status_code, 403)
        self.assertFalse(design_file.path().exists())

    def test_unknown_design_is_refused(self):
        self.client.force_login(self.admin)
        for wrong in ('neon', '', '<!--#', None):
            self.assertEqual(self.put(wrong).status_code, 400, wrong)
        self.assertFalse(SiteSettings.objects.exists())

    def test_file_that_cannot_be_written_changes_nothing(self):
        self.client.force_login(self.admin)
        (Path(design_file.path().parent.parent) / 'site').write_text('a file where the folder should be')
        with self.assertRaises(OSError):
            self.put('fjord')
        self.assertFalse(SiteSettings.objects.exists())

    def test_command_writes_the_file_and_a_removed_design_falls_back(self):
        SiteSettings.objects.create(pk=1, design='gone')
        call_command('write_design', verbosity=0)
        self.assertEqual(design_file.path().read_text(), 'dusk')
