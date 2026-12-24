import json
from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.contrib.auth.models import User
from django.core.cache import cache
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from guides.models import CommanderFormation, CommanderPair

from . import discord_bot, notices
from .models import March, MarchNotice, Player
from .names import name_key
from .pair_check import march_checker
from .reminders import DiscordPaused
from .test_reminders import make_player

STATS = {'attack': Decimal(10), 'defense': Decimal(10), 'health': Decimal(10)}

BOT = {'DISCORD_BOT_TOKEN': 'token', 'SITE_URL': 'https://kd1035.eu'}


@override_settings(**BOT)
class RedMarches(TestCase):
    """Nelly with three red marches (and a rally march the evaluation skips), Bob with a right one, the superadmin"""

    def setUp(self):
        cache.clear()
        CommanderPair.objects.all().delete()
        CommanderPair.objects.create(primary='Attila', secondary='Takeda Shingen', points=100)
        CommanderFormation.objects.all().delete()
        CommanderFormation.objects.create(commander='Attila', formations=['arch', 'delta'])
        self.nelly = self.player('80351110224678912', 'Nelly')
        self.march(self.nelly, 1, 'Attila', '')  # solo
        self.march(self.nelly, 2, 'Takeda Shingen', 'Attila')  # the other order scores
        self.march(self.nelly, 3, 'Attila', 'Takeda Shingen', formation='wedge')  # a wrong formation
        self.march(self.nelly, 4, 'Attila', '', kind='conquering')  # rally is not evaluated
        self.bob = self.player('42', 'Bob')
        self.march(self.bob, 1, 'Attila', 'Takeda Shingen', formation='delta')  # all right
        admin = make_player('43')
        admin.user.is_superuser = True
        admin.user.save()
        self.admin = self.login(admin.user)

    def player(self, discord_id, ingame_name):
        player = make_player(discord_id)
        player.ingame_name = ingame_name
        player.save()
        return player

    def march(self, player, position, primary, secondary, kind='cavalry', formation='', filled=True):
        # clicked together and with its bonuses unless `filled` is off – an empty one is a problem of its own
        built = {'gear': {'weapon': {'item': 'sacred-dominion'}}, 'inscriptions': ['common-brave'], **STATS} if filled else {}
        return March.objects.create(
            player=player, position=position, kind=kind, primary=primary, secondary=secondary, formation=formation, **built
        )

    def login(self, user):
        client = Client(enforce_csrf_checks=True)
        client.force_login(user)
        client.token = client.get('/api/auth/me/').cookies['csrftoken'].value
        return client

    def post(self, data, client=None):
        client = client or self.admin
        return client.post(
            '/api/marches/notices/', json.dumps(data), content_type='application/json', HTTP_X_CSRFTOKEN=client.token
        )


class MarchNoticeTests(RedMarches):
    """Gether 14. 10. 2026: the superadmin tells players by a bot DM what is red in their marches."""

    def test_told_to_swap_the_formation_is_of_the_one_who_leads_then(self):
        CommanderFormation.objects.create(commander='Takeda Shingen', formations=['echelon'])
        swapped = March.objects.get(player=self.nelly, position=2)
        for formation, said in (('delta', None), ('echelon', 'Formácia Echelon: Attila má viesť Arch alebo Delta')):
            swapped.formation = formation
            swapped.save()
            problem = next(p for p in notices.problems_of(self.nelly, march_checker()) if p['position'] == 2)
            text = '\n'.join(notices.lines(self.nelly, [problem]))
            self.assertIn('prehoď commanderov: Attila + Takeda Shingen', text)
            self.assertIn(said, text) if said else self.assertNotIn('Formácia', text)

    def test_the_message_says_what_is_wrong_and_links_to_the_marches(self):
        problems = notices.problems_of(self.nelly, notices.march_checker())
        self.assertEqual([p['position'] for p in problems], [1, 2, 3])
        text = notices.message(self.nelly, problems)['embeds'][0]['description']
        self.assertIn('Ahoj Nelly', text)
        self.assertIn('**1. march** · jazda · Attila', text)
        self.assertIn('Chýba sekundárny commander', text)
        self.assertIn('prehoď commanderov: Attila + Takeda Shingen', text)
        self.assertIn('Formácia Wedge: Attila má viesť Arch alebo Delta', text)
        self.assertIn('(https://kd1035.eu/marches)', text)
        # never the points
        self.assertNotIn('100', text)
        # Czech for a Czech player; a pair with no other order to suggest
        self.nelly.lang = 'cs'
        CommanderPair.objects.all().delete()
        problems = notices.problems_of(self.nelly, notices.march_checker())
        text = notices.message(self.nelly, problems)['embeds'][0]['description']
        self.assertIn('Tento pár se ve vyhodnocování KvK nehodnotí', text)
        self.assertIn('/cz/marches', text)

    def test_the_fingerprint_follows_the_problem_itself(self):
        check = notices.march_checker()
        before = notices.fingerprint(notices.problems_of(self.nelly, check))
        March.objects.filter(player=self.nelly, position=2).update(primary='Achilles')
        self.assertNotEqual(notices.fingerprint(notices.problems_of(self.nelly, notices.march_checker())), before)

    def test_a_bonus_over_its_cap_is_told_whatever_the_type(self):
        """Gether 19. 10. 2026: ATK, DEF and HP over 14 %, All DMG over 8 % is a typo – red like a wrong pair."""
        before = notices.fingerprint(notices.problems_of(self.nelly, notices.march_checker()))
        # the caps themselves are fine
        March.objects.filter(player=self.bob).update(attack=14, defense=14, health=Decimal('10.5'), damage=2)
        self.assertEqual(notices.problems_of(self.bob, notices.march_checker()), [])
        # HP and All DMG share the four armaments (Gether 22. 12. 2026): both at their cap cannot be – one sentence
        March.objects.filter(player=self.bob).update(health=14, damage=8)
        both = notices.problems_of(self.bob, notices.march_checker())
        self.assertEqual([p['stats_problem'] for p in both], [['health', 'damage']])
        self.assertIn(
            '• Bonusy armamentov nad maximum: HP 14 % + All DMG 8 % (každý zo 4 armamentov dá buď najviac 3,5 % HP, '
            'alebo 2 % All DMG). Skontroluj ich v hre a oprav.',
            notices.lines(self.bob, both, markdown=False),
        )
        March.objects.filter(player=self.bob).update(damage=Decimal('24'))
        # the rally march gets no pair warning, but a bonus over its cap all the same
        March.objects.filter(player=self.nelly, position=4).update(health=Decimal('14.1'), attack=Decimal('20'))
        check = notices.march_checker()
        bob = notices.problems_of(self.bob, check)
        self.assertEqual([(p['position'], p['pair_problem'], p['stats_problem']) for p in bob], [(1, None, ['damage'])])
        text = notices.message(self.bob, bob)['embeds'][0]['description']
        self.assertIn('Bonusy armamentov nad maximum: All DMG 24 % (max 8 %).', text)
        nelly = notices.problems_of(self.nelly, check)
        self.assertEqual([p['stats_problem'] for p in nelly], [None, None, None, ['attack', 'health']])
        self.nelly.lang = 'cs'
        lines = notices.lines(self.nelly, nelly, markdown=False)
        self.assertIn('• Bonusy armamentů nad maximum: ATK 20 % (max 14 %), HP 14,1 % (max 14 %). Zkontroluj je ve hře a oprav.', lines)
        # marches without such a bonus keep the fingerprint they had before the caps (no message told twice)
        self.assertEqual(notices.fingerprint(nelly[:3]), before)

    def test_equipment_or_armaments_not_filled_in_are_told(self):
        """Gether 30. 10. 2026: like a wrong pair, for the player and the superadmin, whatever the type"""
        before = notices.fingerprint(notices.problems_of(self.bob, notices.march_checker()))
        March.objects.filter(player=self.bob).update(gear={})
        bob = notices.problems_of(self.bob, notices.march_checker())
        self.assertEqual([p['gear_problem'] for p in bob], [['gear']])
        March.objects.filter(player=self.bob).update(formation='', inscriptions=[])
        March.objects.filter(player=self.bob).update(gear={'weapon': {'item': 'sacred-dominion'}})
        self.assertEqual(notices.problems_of(self.bob, notices.march_checker())[0]['gear_problem'], ['armaments'])
        # no ATK/DEF/HP is armaments not filled in too
        March.objects.filter(player=self.bob).update(inscriptions=['common-brave'], health=None)
        bob = notices.problems_of(self.bob, notices.march_checker())
        self.assertEqual(bob[0]['gear_problem'], ['armaments'])
        text = notices.message(self.bob, bob)['embeds'][0]['description']
        self.assertIn('• Chýbajú armamenty – formácia, inscriptions a bonusy ATK, DEF, HP.', text)
        self.assertNotEqual(notices.fingerprint(bob), before)
        # the player and the superadmin see it on the march
        own = self.login(self.bob.user).get('/api/me/marches/').json()['marches'][0]
        self.assertEqual(own['gear_problem'], ['armaments'])
        players = self.admin.get('/api/marches/').json()['players']
        bob_row = next(p for p in players if p['id'] == self.bob.pk)
        self.assertEqual(bob_row['marches'][0]['gear_problem'], ['armaments'])

    def test_two_gold_or_blue_inscriptions_on_one_armament_are_told(self):
        """v1.56.6 (Gether 3. 11. 2026): one gold or blue per armament – builds saved before are red, whatever the type"""
        before = notices.fingerprint(notices.problems_of(self.nelly, notices.march_checker()))
        # gold + white is fine
        March.objects.filter(player=self.bob).update(inscriptions=['arch-flag-invincible', 'u-flag-assertive'])
        self.assertEqual(notices.problems_of(self.bob, notices.march_checker()), [])
        March.objects.filter(player=self.bob).update(
            inscriptions=['arch-flag-invincible', 'arch-flag-unswerving', 'delta-emblem-flurry', 'delta-ii-emblem-raging-tide']
        )
        bob = notices.problems_of(self.bob, notices.march_checker())
        self.assertEqual([(p['position'], p['inscription_problem']) for p in bob], [(1, ['emblem', 'flag'])])
        text = notices.message(self.bob, bob)['embeds'][0]['description']
        self.assertIn('• Na armamentoch Emblem, Flag je viac zlatých či modrých inscriptions – nechaj na každom len jednu.', text)
        self.bob.lang = 'cs'
        self.assertIn(
            '• Na armamentech Emblem, Flag je víc zlatých či modrých inscriptions – nech na každém jen jednu.',
            notices.lines(self.bob, bob, markdown=False),
        )
        # the rally march the evaluation skips too; Nelly's other marches keep their fingerprint
        March.objects.filter(player=self.nelly, position=4).update(inscriptions=['delta-emblem-flurry', 'delta-ii-emblem-raging-tide'])
        nelly = notices.problems_of(self.nelly, notices.march_checker())
        self.assertEqual([p['inscription_problem'] for p in nelly], [None, None, None, ['emblem']])
        self.assertEqual(notices.fingerprint(nelly[:3]), before)
        self.assertNotEqual(notices.fingerprint(nelly), before)
        # the player and the superadmin see it on the march, other players do not
        self.assertEqual(self.login(self.bob.user).get('/api/me/marches/').json()['marches'][0]['inscription_problem'], ['emblem', 'flag'])
        bob_row = next(p for p in self.admin.get('/api/marches/').json()['players'] if p['id'] == self.bob.pk)
        self.assertEqual(bob_row['marches'][0]['inscription_problem'], ['emblem', 'flag'])
        self.bob.marches_public = True
        self.bob.save()
        bob_row = next(p for p in self.login(self.nelly.user).get('/api/marches/').json()['players'] if p['id'] == self.bob.pk)
        self.assertNotIn('inscription_problem', bob_row['marches'][0])

    def test_the_fingerprint_without_the_new_problem_is_the_one_from_before(self):
        """A player told before v1.56.7 about the same problems is not told again – the literal is what the code before
        inscription_problem made of these problems."""
        problems = [
            {
                'id': 7, 'kind': 'cavalry', 'primary': 'Attila', 'secondary': '', 'formation': 'wedge',
                'pair_problem': 'solo', 'pair_hint': None, 'formation_problem': ['delta', 'arch'],
                'stats_problem': ['damage'], 'gear_problem': ['gear'], 'inscription_problem': None,
            },
            {
                'id': 8, 'kind': 'infantry', 'primary': 'Richard I', 'secondary': 'Charles Martel', 'formation': '',
                'pair_problem': None, 'pair_hint': None, 'formation_problem': None, 'stats_problem': None,
                'gear_problem': None, 'inscription_problem': None,
            },
        ]
        self.assertEqual(notices.fingerprint(problems), '8277c503d7c2846b69e97dcce597a2ac38ac3bbf')
        problems[1]['inscription_problem'] = ['flag']
        self.assertNotEqual(notices.fingerprint(problems), '8277c503d7c2846b69e97dcce597a2ac38ac3bbf')

    def test_superuser_only(self):
        other = self.login(self.bob.user)
        self.assertEqual(other.get('/api/marches/notices/').status_code, 403)
        self.assertEqual(self.post({'players': [self.nelly.pk]}, other).status_code, 403)
        self.assertEqual(Client().get('/api/marches/notices/').status_code, 403)

    def test_the_list_is_in_the_order_of_names_and_costs_no_query_per_player(self):
        self.assertEqual(
            sorted(['Zofka', 'Čert', 'cyril', 'Žofka', 'Łukasz', 'Marek', 'Ľuboš'], key=name_key),
            ['Čert', 'cyril', 'Ľuboš', 'Łukasz', 'Marek', 'Zofka', 'Žofka'],
        )
        with CaptureQueriesContext(connection) as few:
            notices.preview()
        for n, name in enumerate(('Šíp', 'Zora', 'Áron'), start=800):
            player = self.player(str(n), name)
            self.march(player, 1, 'Attila', '')
        with CaptureQueriesContext(connection) as more:
            rows = notices.preview()
        names = [r['ingame_name'] for r in rows]
        self.assertLess(names.index('Áron'), names.index('Šíp'))
        self.assertLess(names.index('Šíp'), names.index('Zora'))
        self.assertEqual(len(more), len(few))

    def test_preview_queue_and_send(self):
        data = self.admin.get('/api/marches/notices/').json()
        self.assertTrue(data['bot'])
        self.assertEqual([p['ingame_name'] for p in data['players']], ['Nelly'])
        row = data['players'][0]
        self.assertEqual((row['marches'], row['muted'], row['told_at'], row['last']), (3, False, None, None))
        self.assertIn('Formácia Wedge', row['text'])
        for bad in ({}, {'players': []}, {'players': ['1']}, {'players': [True]}):
            self.assertEqual(self.post(bad).status_code, 400, bad)
        # Bob has nothing red: not queued; Nelly once, a double click queues nothing more
        self.assertEqual(self.post({'players': [self.nelly.pk, self.bob.pk]}).json(), {'queued': 1})
        self.assertEqual(self.post({'players': [self.nelly.pk]}).json(), {'queued': 0})
        self.assertEqual(self.admin.get('/api/marches/notices/').json()['players'][0]['last']['state'], 'pending')

        with mock.patch.object(discord_bot, 'send_dm') as send:
            self.assertEqual(notices.send_march_notices(), 1)
        target, message = send.call_args.args
        self.assertEqual(target, self.nelly.discord_id)
        self.assertEqual(message['embeds'][0]['title'], 'Skontroluj svoje marche')
        row = self.admin.get('/api/marches/notices/').json()['players'][0]
        self.assertEqual(row['last']['state'], 'sent')
        self.assertIsNotNone(row['told_at'])
        # sent once only
        with mock.patch.object(discord_bot, 'send_dm') as send:
            self.assertEqual(notices.send_march_notices(), 0)
        send.assert_not_called()

    def test_fixed_meanwhile_or_muted_is_not_sent(self):
        self.post({'players': [self.nelly.pk]})
        March.objects.filter(player=self.nelly, kind='cavalry').update(secondary='Takeda Shingen', primary='Attila', formation='')
        with mock.patch.object(discord_bot, 'send_dm') as send:
            notices.send_march_notices()
        send.assert_not_called()
        self.assertEqual(MarchNotice.objects.get().state, 'skipped')
        # the bot's messages switched off: not offered to queue
        self.nelly.remind_discord = False
        self.nelly.save()
        March.objects.filter(player=self.nelly, position=1).update(secondary='')
        self.assertTrue(self.admin.get('/api/marches/notices/').json()['players'][0]['muted'])
        self.assertEqual(self.post({'players': [self.nelly.pk]}).json(), {'queued': 0})

    def test_an_unapproved_or_blocked_player_is_neither_listed_nor_told(self):
        """nobody sees an un-approved player's marches, and /marches would not let them in to fix them"""
        for off, on in (
            (lambda: Player.objects.filter(pk=self.nelly.pk).update(approved=False),
             lambda: Player.objects.filter(pk=self.nelly.pk).update(approved=True)),
            (lambda: User.objects.filter(pk=self.nelly.user_id).update(is_active=False),
             lambda: User.objects.filter(pk=self.nelly.user_id).update(is_active=True)),
        ):  # fmt: skip
            MarchNotice.objects.all().delete()
            self.assertEqual(self.post({'players': [self.nelly.pk]}).json(), {'queued': 1})
            off()
            with mock.patch.object(discord_bot, 'send_dm') as send:
                self.assertEqual(notices.send_march_notices(), 0)
            send.assert_not_called()
            self.assertEqual(MarchNotice.objects.get().state, 'skipped')
            self.assertEqual(self.admin.get('/api/marches/notices/').json()['players'], [])
            self.assertEqual(self.post({'players': [self.nelly.pk]}).json(), {'queued': 0})
            on()

    def test_a_message_too_long_for_discord_ends_with_a_whole_march_and_the_link(self):
        for position in range(5, 11):
            self.march(self.nelly, position, 'Takeda Shingen', 'Attila', formation='wedge')
        problems = notices.problems_of(self.nelly, notices.march_checker())
        whole = notices.message(self.nelly, problems)['embeds'][0]['description']
        with mock.patch.object(notices, 'MAX_BODY', 700):
            short = notices.message(self.nelly, problems)['embeds'][0]['description']
        self.assertLessEqual(len(short), 700)
        self.assertLess(len(short), len(whole))
        link = short.split('\n')[-1]
        self.assertIn('/marches)', link)
        self.assertTrue(whole.startswith(short.removesuffix('\n\n' + link) + '\n\n'))

    def test_blocked_dms_fail_discord_down_waits(self):
        self.post({'players': [self.nelly.pk]})
        down = discord_bot.BotError('429', temporary=True)
        with mock.patch.object(discord_bot, 'send_dm', side_effect=down), self.assertRaises(DiscordPaused):
            notices.send_march_notices()
        notice = MarchNotice.objects.get()
        self.assertEqual((notice.state, notice.claimed_at), ('pending', None))
        # no connection at all: nothing was posted, it waits too
        down = discord_bot.BotError('down', temporary=True, answered=False)
        with mock.patch.object(discord_bot, 'send_dm', side_effect=down), self.assertRaises(DiscordPaused):
            notices.send_march_notices()
        notice.refresh_from_db()
        self.assertEqual((notice.state, notice.claimed_at), ('pending', None))
        blocked = discord_bot.BotError('closed', blocked=True)
        with mock.patch.object(discord_bot, 'send_dm', side_effect=blocked):
            notices.send_march_notices()
        notice.refresh_from_db()
        self.assertEqual(notice.state, 'failed')
        self.assertIn('súkromné správy', notice.error)
        self.assertEqual(self.admin.get('/api/marches/notices/').json()['players'][0]['last']['state'], 'failed')

    def test_a_message_that_maybe_arrived_says_so_in_the_language_of_the_website(self):
        unsure = discord_bot.BotError(discord_bot.UNCERTAIN_MESSAGE)
        for lang, words in (('sk', 'mohla, ale nemusela prísť'), ('en', 'may or may not have arrived')):
            MarchNotice.objects.all().delete()
            self.post({'players': [self.nelly.pk]})
            with (
                mock.patch.object(discord_bot, 'send_dm', side_effect=unsure),
                mock.patch.object(notices.site, 'default_lang', return_value=lang),
            ):
                notices.send_march_notices()
            notice = MarchNotice.objects.get()
            self.assertEqual(notice.state, 'failed')
            self.assertIn(words, notice.error)

    def test_stuck_and_old_rows(self):
        now = timezone.now()
        stuck = MarchNotice.objects.create(player=self.nelly, fingerprint='x', claimed_at=now - timedelta(minutes=11))
        old = MarchNotice.objects.create(player=self.nelly, fingerprint='y', state='sent')
        MarchNotice.objects.filter(pk=old.pk).update(created_at=now - timedelta(days=31))
        with mock.patch.object(discord_bot, 'send_dm'):
            notices.send_march_notices(now)
        stuck.refresh_from_db()
        self.assertEqual(stuck.state, 'failed')
        self.assertFalse(MarchNotice.objects.filter(pk=old.pk).exists())

    @override_settings(DISCORD_BOT_TOKEN='')
    def test_without_the_bot(self):
        self.assertFalse(self.admin.get('/api/marches/notices/').json()['bot'])
        self.assertEqual(self.post({'players': [self.nelly.pk]}).json(), {'detail': 'bot'})

    def test_gone_with_the_account(self):
        self.post({'players': [self.nelly.pk]})
        self.nelly.delete_account()
        self.assertFalse(MarchNotice.objects.exists())


class ReviewerIssuesTests(RedMarches):
    """The Hráči list on /account counts the red marches of each player (`issues`) in the same number of queries for any
    number of players."""

    def rows(self):
        return {p['id']: p for p in self.admin.get('/api/kvk/reviewers/').json()['players']}

    def test_issues_are_the_red_marches(self):
        rows = self.rows()
        # solo, the other order and a wrong formation; the rally march is not evaluated
        self.assertEqual((rows[self.nelly.pk]['issues'], rows[self.nelly.pk]['marches']), (3, 4))
        self.assertEqual((rows[self.bob.pk]['issues'], rows[self.bob.pk]['marches']), (0, 1))
        March.objects.filter(player=self.nelly, position=1).update(secondary='Takeda Shingen')
        self.assertEqual(self.rows()[self.nelly.pk]['issues'], 2)
        # an armament bonus over its cap (Gether 19. 10. 2026) – also on the rally march
        March.objects.filter(player=self.nelly, position=4).update(damage=Decimal('8.1'))
        March.objects.filter(player=self.bob).update(defense=Decimal('15'))
        rows = self.rows()
        self.assertEqual((rows[self.nelly.pk]['issues'], rows[self.bob.pk]['issues']), (3, 1))

    def test_two_gold_or_blue_on_one_armament_count(self):
        March.objects.filter(player=self.bob).update(inscriptions=['delta-emblem-flurry', 'delta-ii-emblem-raging-tide'])
        self.assertEqual(self.rows()[self.bob.pk]['issues'], 1)

    def test_the_queries_do_not_grow_with_the_players(self):
        self.bob.delete_account()
        self.rows()  # the first request of the session writes it
        with CaptureQueriesContext(connection) as one:
            self.assertEqual(self.rows()[self.nelly.pk]['issues'], 3)
        for n in range(4):
            other = self.player(str(900 + n), f'Other {n}')
            self.march(other, 1, 'Attila', '')  # solo
            self.march(other, 2, 'Attila', 'Takeda Shingen', formation='wedge')
        with self.assertNumQueries(len(one.captured_queries)):
            rows = self.rows()
        self.assertEqual(sorted(p['issues'] for p in rows.values()), [0, 2, 2, 2, 2, 3])
