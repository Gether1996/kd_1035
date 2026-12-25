import io
import json
import os
import tempfile
import time
from pathlib import Path
from unittest import mock

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from PIL import Image

from . import cleanup, hall, private_images
from .models import HallEntry
from .test_reminders import make_player


def jpeg(size=(1600, 1200)) -> SimpleUploadedFile:
    buffer = io.BytesIO()
    Image.new('RGB', size, (200, 40, 40)).save(buffer, 'JPEG')
    return SimpleUploadedFile('me.jpg', buffer.getvalue(), content_type='image/jpeg')


class HallBase(TestCase):
    """Nelly (approved), Eve (waits for approval), the superadmin"""

    def setUp(self):
        cache.clear()
        self.media = tempfile.TemporaryDirectory()
        self.addCleanup(self.media.cleanup)
        override = override_settings(PRIVATE_MEDIA_ROOT=self.media.name)
        override.enable()
        self.addCleanup(override.disable)
        self.nelly = make_player('1')
        self.nelly.ingame_name = 'Nelly'
        self.nelly.save()
        self.eve = make_player('2', approved=False)
        admin = make_player('3')
        admin.user.is_superuser = True
        admin.user.save()
        self.as_nelly, self.as_eve, self.as_admin = (self.login(p) for p in (self.nelly, self.eve, admin))

    def login(self, player):
        client = Client(enforce_csrf_checks=True)
        client.force_login(player.user)
        client.token = client.get('/api/auth/me/').cookies['csrftoken'].value
        return client

    def put(self, client, url, data):
        return client.put(url, json.dumps(data), content_type='application/json', HTTP_X_CSRFTOKEN=client.token)


class Hall(HallBase):
    def test_the_superadmin_fills_it_in_approved_players_see_it(self):
        saved = self.put(self.as_admin, '/api/hall/forts/1/', {'player': self.nelly.pk, 'note_sk': '48 pevností', 'count': '48'})
        self.assertEqual((saved.status_code, saved.json()['count']), (200, '48'))
        self.put(self.as_admin, '/api/hall/mascot/2/', {'name': 'Bobo'})
        entries = self.as_nelly.get('/api/hall/').json()['entries']
        self.assertEqual(
            [(e['category'], e['place'], e['name'], e['note']['cs']) for e in entries],
            [('forts', 1, 'Nelly', '48 pevností'), ('mascot', 2, 'Bobo', '')],
        )
        # what the editor needs stays the superadmin's
        self.assertNotIn('player', entries[0])
        self.assertEqual(self.as_eve.get('/api/hall/').status_code, 403)
        self.assertEqual(Client().get('/api/hall/').status_code, 403)
        self.assertEqual(self.put(self.as_nelly, '/api/hall/kp/1/', {'name': 'Ja'}).status_code, 403)

    def test_the_count_is_text_as_written(self):
        kp = self.put(self.as_admin, '/api/hall/kp/1/', {'name': 'Maroš', 'count': ' 1.37B '})
        self.assertEqual(kp.json()['count'], '1.37B')

    def test_places_and_names_are_checked(self):
        self.assertEqual(self.put(self.as_admin, '/api/hall/mascot/3/', {'name': 'X'}).status_code, 404)
        # one champion per category – the fort destroyers and the KP have a top 3
        self.assertEqual(self.put(self.as_admin, '/api/hall/rally/2/', {'name': 'X'}).status_code, 404)
        self.assertEqual(self.put(self.as_admin, '/api/hall/kp/5/', {'name': 'X'}).status_code, 200)
        self.assertEqual(self.put(self.as_admin, '/api/hall/kp/6/', {'name': 'X'}).status_code, 404)
        self.assertEqual(self.put(self.as_admin, '/api/hall/forts/3/', {'name': 'X'}).status_code, 200)
        # the zero corner holds three
        self.assertEqual(self.put(self.as_admin, '/api/hall/zero/3/', {'name': 'X'}).status_code, 200)
        self.assertEqual(self.put(self.as_admin, '/api/hall/zero/4/', {'name': 'X'}).status_code, 404)
        self.assertEqual(self.put(self.as_admin, '/api/hall/nope/1/', {'name': 'X'}).status_code, 404)
        self.assertEqual(self.put(self.as_admin, '/api/hall/kp/1/', {'name': ' '}).status_code, 400)

    def test_the_photo_is_private_small_and_goes_with_the_place(self):
        self.put(self.as_admin, '/api/hall/mascot/1/', {'player': self.nelly.pk})
        uploaded = self.as_admin.post(
            '/api/hall/mascot/1/photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token
        ).json()
        url = uploaded['photo']
        self.assertTrue(url.startswith(f'/api/hall/photos/{uploaded["id"]}/'))
        served = self.as_nelly.get(url)
        self.assertEqual((served.status_code, served['Content-Type']), (200, 'image/webp'))
        with Image.open(io.BytesIO(b''.join(served.streaming_content))) as image:
            self.assertEqual(max(image.size), 900)
        self.assertEqual(self.as_eve.get(url).status_code, 403)
        not_image = SimpleUploadedFile('x.jpg', b'nope', content_type='image/jpeg')
        refused = self.as_admin.post('/api/hall/mascot/1/photo/', {'photo': not_image}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        self.assertEqual(refused.status_code, 400)
        # the account goes – the place and its photo too
        with self.captureOnCommitCallbacks(execute=True):
            self.nelly.delete_account()
        self.assertFalse(HallEntry.objects.exists())
        self.assertEqual(list((Path(self.media.name) / 'hall').iterdir()), [])

    def test_the_daily_sweep_takes_only_photos_no_place_shows(self):
        self.put(self.as_admin, '/api/hall/mascot/1/', {'player': self.nelly.pk})
        self.as_admin.post('/api/hall/mascot/1/photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        shown = hall.root() / HallEntry.objects.get().photo
        left = shown.with_name('forts-1-left.webp')
        left.write_bytes(b'x')
        old = time.time() - 2 * private_images.SWEEP_GRACE_SECONDS
        for file in (shown, left):
            os.utime(file, (old, old))
        self.assertEqual(cleanup.sweep_files(), 1)
        self.assertEqual((shown.exists(), left.exists()), (True, False))
        # a file that cannot be deleted does not stop the sweep
        for name in ('a', 'b'):
            (shown.parent / name).write_bytes(b'x')
            os.utime(shown.parent / name, (old, old))
        with mock.patch.object(Path, 'unlink', side_effect=[OSError, None]), self.assertLogs(private_images.log, 'ERROR'):
            self.assertEqual(cleanup.sweep_files(), 1)
        # a photo another place shows by now is not deleted with the old one
        hall.remove_photo(HallEntry.objects.get().photo)
        self.assertTrue(shown.exists())

    def test_the_photo_stays_with_its_person_never_under_another_name(self):
        bob = make_player('4')
        url, folder = '/api/hall/rally/1/', Path(self.media.name) / 'hall'
        photo = lambda: self.as_admin.post(f'{url}photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        self.put(self.as_admin, url, {'player': self.nelly.pk, 'count': '1'})
        photo()
        # the same player with a new number or another name on the page keeps it
        self.assertTrue(self.put(self.as_admin, url, {'player': self.nelly.pk, 'name': 'Nel', 'count': '2'}).json()['photo'])
        self.assertEqual(len(list(folder.iterdir())), 1)
        # another player, then only a name, then another name: never the face of the one before, its file is gone
        for other in ({'player': bob.pk}, {'name': 'Fox'}, {'name': 'Malkom'}):
            self.assertEqual(self.put(self.as_admin, url, other).json()['photo'], '', other)
            self.assertEqual(list(folder.iterdir()), [], other)
            photo()
        self.assertTrue(self.put(self.as_admin, url, {'name': 'Malkom', 'count': '3'}).json()['photo'])
        self.assertEqual(len(list(folder.iterdir())), 1)

    def test_a_page_left_open_does_not_write_over_a_place_changed_elsewhere(self):
        url = '/api/hall/rally/1/'
        token = {'HTTP_X_CSRFTOKEN': self.as_admin.token}
        old = self.put(self.as_admin, f'{url}?seen=', {'player': self.nelly.pk}).json()['version']
        new = self.put(self.as_admin, f'{url}?seen={old}', {'name': 'Bobo'}).json()['version']
        self.assertNotEqual(old, new)
        for refused in (
            self.put(self.as_admin, f'{url}?seen={old}', {'player': self.nelly.pk, 'count': '2'}),
            self.put(self.as_admin, f'{url}?seen=', {'name': 'Fox'}),
            self.put(self.as_admin, f'/api/hall/rally/?seen={old}', {'entries': [{'name': 'Fox'}]}),
            self.as_admin.post(f'{url}photo/?seen={old}', {'photo': jpeg()}, **token),
            self.as_admin.delete(f'{url}photo/?seen={old}', **token),
            self.as_admin.delete(f'{url}?seen={old}', **token),
        ):
            self.assertEqual((refused.status_code, refused.json()), (409, {'detail': 'changed'}))
        entry = HallEntry.objects.get(category='rally')
        self.assertEqual((entry.name, entry.player, entry.photo), ('Bobo', None, ''))
        # a photo is a new version too; one who loaded the place now goes on, emptied twice is fine
        shot = self.as_admin.post(f'{url}photo/?seen={new}', {'photo': jpeg()}, **token).json()
        for _ in range(2):
            self.assertEqual(self.as_admin.delete(f'{url}?seen={shot["version"]}', **token).status_code, 204)
        self.assertEqual(self.as_admin.post(f'{url}photo/?seen={new}', {'photo': jpeg()}, **token).status_code, 409)
        # nobody but the superadmin gets the versions
        self.put(self.as_admin, url, {'name': 'Bobo'})
        self.assertNotIn('version', self.as_nelly.get('/api/hall/').json()['entries'][0])

    def test_a_photo_never_lands_on_who_was_saved_while_it_was_being_made(self):
        url = '/api/hall/rally/1/'
        self.put(self.as_admin, url, {'player': self.nelly.pk})
        make = hall.ImageOps.exif_transpose

        def meanwhile(image):
            self.put(self.as_admin, url, {'name': 'Bobo'})
            return make(image)

        with mock.patch.object(hall.ImageOps, 'exif_transpose', side_effect=meanwhile):
            late = self.as_admin.post(f'{url}photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        self.assertEqual((late.status_code, late.json()), (409, {'detail': 'changed'}))
        self.assertEqual(HallEntry.objects.get(category='rally').photo, '')
        self.assertEqual(list((Path(self.media.name) / 'hall').iterdir()), [])

    def test_the_whole_ranking_at_once_photos_move_with_their_players(self):
        """/prepis-top-forty (Gether 29. 10. 2026): a new week's fort destroyers from a screenshot of the game"""
        for place, name in enumerate(['Fox', 'Malkom', 'Gether'], start=1):
            self.put(self.as_admin, f'/api/hall/forts/{place}/', {'name': name, 'count': '100'})
            self.as_admin.post(f'/api/hall/forts/{place}/photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        before = {e.name: (e.pk, e.photo) for e in HallEntry.objects.all()}
        url = '/api/hall/forts/'
        saved = self.put(
            self.as_admin,
            url,
            {
                'entries': [
                    {'name': 'Gether', 'count': '82', 'photo_from': before['Gether'][0]},
                    {'player': self.nelly.pk, 'count': '80'},
                ]
            },
        )
        self.assertEqual(saved.status_code, 200, saved.content)
        rows = [(e['place'], e['name'], e['count']) for e in saved.json()['entries']]
        self.assertEqual(rows, [(1, 'Gether', '82'), (2, 'Nelly', '80')])
        entries = list(HallEntry.objects.order_by('place'))
        self.assertEqual([e.photo for e in entries], [before['Gether'][1], ''])
        # Fox and Malkom left the top: their photos are gone, Gether's stays
        files = {p.name for p in (Path(self.media.name) / 'hall').iterdir()}
        self.assertEqual(files, {Path(before['Gether'][1]).name})

    def test_the_best_equipment_has_a_place_per_troop_type_and_may_leave_one_empty(self):
        """"Načítať z Top 5 equip" (3. 11. 2026): 1 infantry, 2 cavalry, 3 archers – a type nobody scored stays empty"""
        self.assertEqual(self.put(self.as_admin, '/api/hall/equipment/3/', {'name': 'X'}).status_code, 200)
        self.assertEqual(self.put(self.as_admin, '/api/hall/equipment/4/', {'name': 'X'}).status_code, 404)
        self.as_admin.post('/api/hall/equipment/3/photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        self.assertEqual(self.as_admin.get('/api/hall/').json()['places']['equipment'], 3)
        url = '/api/hall/equipment/'
        too_many = {'entries': [{'name': 'A'}, None, {'name': 'B'}, {'name': 'C'}]}
        self.assertEqual(self.put(self.as_admin, url, too_many).status_code, 400)
        # nothing at all would wipe the category by mistake
        self.assertEqual(self.put(self.as_admin, url, {'entries': [None, None, None]}).status_code, 400)
        infantry = {'player': self.nelly.pk, 'note_sk': 'pechota', 'note_cs': 'pěchota'}
        saved = self.put(self.as_admin, url, {'entries': [infantry, None, {'name': 'Bobo', 'note_sk': 'lukostrelci'}]})
        self.assertEqual(saved.status_code, 200, saved.content)
        self.assertEqual([(e['place'], e['name'], e['count']) for e in saved.json()['entries']], [(1, 'Nelly', ''), (3, 'Bobo', '')])
        # the archers' photo was not moved – it went with the old row
        self.assertEqual(list((Path(self.media.name) / 'hall').iterdir()), [])
        # what approved players get: the names and the troop type, never anything of the equipment
        entries = self.as_nelly.get('/api/hall/').json()['entries']
        self.assertEqual([(e['place'], e['name'], e['note']['cs']) for e in entries], [(1, 'Nelly', 'pěchota'), (3, 'Bobo', 'lukostrelci')])
        self.assertEqual(set(entries[0]), {'id', 'category', 'place', 'name', 'avatar_url', 'photo', 'note', 'count'})
        # cavalry filled later, the infantry emptied
        self.put(self.as_admin, url, {'entries': [None, {'name': 'Fox'}, {'name': 'Bobo'}]})
        self.assertEqual(list(HallEntry.objects.values_list('place', 'name')), [(2, 'Fox'), (3, 'Bobo')])

    def test_the_ranking_is_checked(self):
        url = '/api/hall/forts/'
        self.assertEqual(self.put(self.as_nelly, url, {'entries': [{'name': 'X'}]}).status_code, 403)
        self.assertEqual(self.put(self.as_admin, url, {'entries': []}).status_code, 400)
        self.assertEqual(self.put(self.as_admin, url, {'entries': [{'name': 'X'}] * 6}).status_code, 400)
        self.assertEqual(self.put(self.as_admin, url, {'entries': [{'count': '5'}]}).status_code, 400)
        # one photo for two places would be deleted with either of them
        twice = {'entries': [{'name': 'A', 'photo_from': 7}, {'name': 'B', 'photo_from': 7}]}
        self.assertEqual(self.put(self.as_admin, url, twice).json(), {'entries': 'photo_twice'})
        self.assertEqual(self.put(self.as_admin, '/api/hall/nope/', {'entries': [{'name': 'X'}]}).status_code, 404)
        self.assertFalse(HallEntry.objects.exists())


class HallArchiveTests(HallBase):
    """Sieň legiend: the superadmin copies categories of the hall into an archive, approved players read it"""

    def archive(self, client, data):
        return client.post('/api/hall/archive/', json.dumps(data), content_type='application/json', HTTP_X_CSRFTOKEN=client.token)

    def test_the_archive_is_a_copy_that_later_edits_and_deleted_accounts_do_not_change(self):
        self.put(self.as_admin, '/api/hall/forts/1/', {'player': self.nelly.pk, 'count': '48', 'note_sk': 'Najviac', 'note_cs': ''})
        self.put(self.as_admin, '/api/hall/forts/2/', {'name': 'Bobo', 'count': '30'})
        self.put(self.as_admin, '/api/hall/mascot/1/', {'name': 'Klaun'})
        self.as_admin.post('/api/hall/forts/1/photo/', {'photo': jpeg()}, HTTP_X_CSRFTOKEN=self.as_admin.token)
        saved = self.archive(self.as_admin, {'label': ' Týždeň 44 ', 'categories': ['forts']})
        self.assertEqual(saved.status_code, 201)
        # the hall is rewritten, Nelly renames herself and then deletes her account
        self.put(self.as_admin, '/api/hall/forts/1/', {'name': 'Iný', 'count': '60'})
        self.nelly.ingame_name = 'Premenovaná'
        self.nelly.save()
        self.assertEqual(self.as_nelly.delete('/api/auth/me/', HTTP_X_CSRFTOKEN=self.as_nelly.token).status_code, 204)
        archive = self.as_admin.get('/api/hall/').json()['archive']
        self.assertEqual([a['label'] for a in archive], ['Týždeň 44'])
        self.assertEqual(
            [(e['category'], e['place'], e['name'], e['count'], e['note']) for e in archive[0]['entries']],
            [('forts', 1, 'Nelly', '48', {'sk': 'Najviac', 'cs': 'Najviac'}), ('forts', 2, 'Bobo', '30', {'sk': '', 'cs': ''})],
        )
        # names and numbers only – no photo, no account
        self.assertEqual(set(archive[0]['entries'][0]), {'category', 'place', 'name', 'count', 'note'})

    def test_approved_players_read_it_newest_first_only_the_superadmin_writes(self):
        self.put(self.as_admin, '/api/hall/kp/1/', {'name': 'Maroš', 'count': '2273581583'})
        self.archive(self.as_admin, {'label': 'KvK 2', 'categories': ['kp']})
        self.archive(self.as_admin, {'label': 'KvK 3', 'categories': ['kp', 'mascot']})
        self.assertEqual([a['label'] for a in self.as_nelly.get('/api/hall/').json()['archive']], ['KvK 3', 'KvK 2'])
        self.assertEqual(self.as_eve.get('/api/hall/').status_code, 403)
        self.assertEqual(self.archive(self.as_nelly, {'label': 'X', 'categories': ['kp']}).status_code, 403)
        self.assertEqual(self.archive(self.as_eve, {'label': 'X', 'categories': ['kp']}).status_code, 403)
        first = self.as_admin.get('/api/hall/').json()['archive'][0]['id']
        self.assertEqual(self.as_nelly.delete(f'/api/hall/archive/{first}/', HTTP_X_CSRFTOKEN=self.as_nelly.token).status_code, 403)
        self.assertEqual(self.as_admin.delete(f'/api/hall/archive/{first}/', HTTP_X_CSRFTOKEN=self.as_admin.token).status_code, 204)
        self.assertEqual(self.as_admin.delete(f'/api/hall/archive/{first}/', HTTP_X_CSRFTOKEN=self.as_admin.token).status_code, 404)
        self.assertEqual([a['label'] for a in self.as_nelly.get('/api/hall/').json()['archive']], ['KvK 2'])

    def test_the_superadmin_sets_the_name_and_days_of_an_archive_by_hand(self):
        """Gether 16. 11. 2026: "sprav mi to ručne editovateľné" – any days, both or neither"""
        self.put(self.as_admin, '/api/hall/forts/1/', {'name': 'CrazyFox CZE', 'count': '200'})
        self.archive(self.as_admin, {'label': 'Pevnosti', 'categories': ['forts']})
        url = f"/api/hall/archive/{self.as_admin.get('/api/hall/').json()['archive'][0]['id']}/"

        def patch(client, body):
            return client.patch(url, body, content_type='application/json', HTTP_X_CSRFTOKEN=client.token)

        body = {'label': ' Ničitelia pevností ', 'week_from': '2026-10-26', 'week_to': '2026-11-01'}
        self.assertEqual(patch(self.as_nelly, body).status_code, 403)
        saved = patch(self.as_admin, body)
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(
            [(a['label'], a['week_from'], a['week_to'], len(a['entries'])) for a in saved.json()['archive']],
            [('Ničitelia pevností', '2026-10-26', '2026-11-01', 1)],
        )
        # the name alone leaves the days another tab set, and the other way round
        named = patch(self.as_admin, {'label': 'Pevnosti'}).json()['archive'][0]
        self.assertEqual((named['label'], named['week_from']), ('Pevnosti', '2026-10-26'))
        self.assertEqual(patch(self.as_admin, {**body, 'week_from': None, 'week_to': None}).json()['archive'][0]['week_from'], None)
        for bad in (
            {**body, 'week_to': None},
            {**body, 'week_from': '2026-11-02', 'week_to': '2026-11-01'},
            {**body, 'label': ' '},
            {**body, 'week_from': 'x'},
        ):
            self.assertEqual(patch(self.as_admin, bad).status_code, 400, bad)

    def test_the_label_and_categories_are_checked(self):
        self.put(self.as_admin, '/api/hall/rally/1/', {'name': 'Maroš'})
        self.assertEqual(self.archive(self.as_admin, {'label': ' ', 'categories': ['rally']}).status_code, 400)
        self.assertEqual(self.archive(self.as_admin, {'label': 'X' * 41, 'categories': ['rally']}).status_code, 400)
        self.assertEqual(self.archive(self.as_admin, {'label': 'KvK 3', 'categories': []}).status_code, 400)
        self.assertEqual(self.archive(self.as_admin, {'label': 'KvK 3', 'categories': ['nope']}).status_code, 400)
        # nothing to copy: no archive without a name in it
        empty = self.archive(self.as_admin, {'label': 'KvK 3', 'categories': ['kp', 'zero']})
        self.assertEqual((empty.status_code, empty.json()), (400, {'categories': 'empty'}))
        self.assertEqual(self.as_admin.get('/api/hall/').json()['archive'], [])
