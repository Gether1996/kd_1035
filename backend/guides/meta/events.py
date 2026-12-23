"""Event guides (category Eventy). Kept up to date by the monthly meta update.

Write every text yourself in SK and CZ – facts from the sources listed in each guide, never copied prose.
"""

from .render import t

CATEGORY = 'eventy'
# year-month of the last check against current sources – shown as "Stav k októbru 2026" in every guide
VERIFIED = '2026-10'
NOTE = t('Pravidlá a odmeny eventov sa môžu medzi kolami meniť, presné časy over v hre.',
         'Pravidla a odměny eventů se mohou mezi koly měnit, přesné časy ověř ve hře.',
         'Event rules and rewards can change between rounds, check the exact times in game.')  # fmt: skip

APP_STORE = (t('Lilith: poznámky k verziám (App Store, 2025–2026)', 'Lilith: poznámky k verziám (App Store, 2025–2026)',
               'Lilith: release notes (App Store, 2025–2026)'), 'https://apps.apple.com/us/app/rise-of-kingdoms/id1354260888')
OMNIARCH_ROADMAP = ('Omniarch: roadmap (09/2026, YouTube)', 'https://www.youtube.com/watch?v=OFWCLSpF1nc')
AC_TIERS = ('AllClash: Commander Tier List (09/2026)', 'https://www.allclash.com/best-commanders-tier-list-in-rise-of-kingdoms-with-talents/')
YT = 'https://www.youtube.com/watch?v='
MAFFU_KVK1 = ('Maffu: KvK1 checklist (06/2026, YouTube)', YT + 'vPqcQZSgapM')
MAFFU_KVK2 = ('Maffu: KvK2 guide (09/2026, YouTube)', YT + '35GeDw8OeRo')
MAFFU_KVK3 = ('Maffu: Before Our KvK 3 Migration (09/2026, YouTube)', YT + 'U9NDHz6cf1s')
MAFFU_SWAP = ('Maffu: Preparing for the Commander Swap (07/2026, YouTube)', YT + 'ZaZvLB03UHY')
STTUU_PAIRS = ('Sttuu: KvK 1 and KvK 2 Commanders and Pairings (09/2026, YouTube)', YT + 'gvgvXu6C6WM')
STTUU_MARCHES = ('Sttuu: Don’t Build Another March Until You Watch This (10/2026, YouTube)', YT + 'p-I6t8FtB3E')
STTUU_BASTIONS = ('Sttuu: Bastions Guide, Season of Conquest (04/2026, YouTube)', YT + 'jR7i745XAsM')
STTUU_TYPES = ('Sttuu: One March Focus (04/2026, YouTube)', YT + '26jqIcnC-mA')
STTUU_FIELD = ('Sttuu: Open Field Fighting (08/2026, YouTube)', YT + 'ffPnK-1DiiM')
STTUU_REWARDS = ('Sttuu: KvK Rewards – What You Should Buy (04/2026, YouTube)', YT + 'fNYTYFDGXwY')
STTUU_MARAUDERS = ('Sttuu: Marauders in KvK (03/2026, YouTube)', YT + 'FP-15rk4xJI')
STTUU_LESSONS = ('Sttuu: Lessons Learned the Hard Way (08/2026, YouTube)', YT + 'XBD_j0D-k3Q')
STTUU_FARMS = ('Sttuu: The Free Troop Strategy (04/2026, YouTube)', YT + '3Vh4JpYpFHg')
STTUU_PASS = ('Sttuu: I Saved Everything for This KvK (07/2026, YouTube)', YT + 'Kw49WJ67k6Q')

GUIDES = [
    {
        'slug': 'kalendar-eventov',
        'title': t('Kalendár eventov a čo si šetriť', 'Kalendář eventů a co si šetřit', 'Event calendar and what to save'),
        'blocks': [
            ('p', t(
                'Ktoré eventy sa opakujú každý týždeň, mesiac alebo raz za KvK a na čo si šetriť speedupy, gemy a AP, aby si z nich vyťažil najviac.',
                'Které eventy se opakují každý týden, měsíc nebo jednou za KvK a na co si šetřit speedupy, gemy a AP, abys z nich vytěžil nejvíc.',
                'Which events come around every week, every month or once per KvK, and what to save speedups, gems and AP for '
                'to get the most out of them.',
            )),
            ('note',),
            ('table', ['cadence', 'events'], [
                {'cadence': t('Denne a týždenne', 'Denně a týdně', 'Daily and weekly'),
                 'events': t('Sunset Canyon (5 pokusov denne, 7-dňová sezóna), Champions of Olympia (každý týždeň asi 2 dni)',
                             'Sunset Canyon (5 pokusů denně, 7denní sezóna), Champions of Olympia (každý týden asi 2 dny)',
                             'Sunset Canyon (5 attempts a day, 7-day season), Champions of Olympia (about 2 days every week)')},
                {'cadence': t('Každé 2 týždne', 'Každé 2 týdny', 'Every 2 weeks'),
                 'events': t('MGE a Ark of Osiris sa striedajú po týždňoch, Ceroli Crisis v druhej polovici cyklu MGE',
                             'MGE a Ark of Osiris se střídají po týdnech, Ceroli Crisis ve druhé polovině cyklu MGE',
                             'MGE and Ark of Osiris alternate week by week, Ceroli Crisis in the second half of the MGE cycle')},
                {'cadence': t('Každých pár týždňov', 'Každých pár týdnů', 'Every few weeks'),
                 'events': t('Golden Kingdom, Wheel of Fortune (zdroje uvádzajú každé 2 až 6 týždňov)',
                             'Golden Kingdom, Wheel of Fortune (zdroje uvádějí každé 2 až 6 týdnů)',
                             'Golden Kingdom, Wheel of Fortune (sources say every 2 to 6 weeks)')},
                # MTG cadence confirmed in game by Gether (10/2026) – keep it even if older sources say 2–3 months
                {'cadence': t('Raz za mesiac', 'Jednou za měsíc', 'Once a month'),
                 'events': t('Alliance Mobilization (7 dní), More Than Gems (2 dni) a sviatočná séria eventov',
                             'Alliance Mobilization (7 dní), More Than Gems (2 dny) a sváteční série eventů',
                             'Alliance Mobilization (7 days), More Than Gems (2 days) and the holiday event series')},
                {'cadence': t('Každé 3–4 mesiace', 'Každé 3–4 měsíce', 'Every 3–4 months'), 'events': 'Zenith of Power'},
                {'cadence': t('Asi každých 70 dní', 'Asi každých 70 dní', 'About every 70 days'),
                 'events': t('noví commanderi na Wheel of Fortune a v MGE', 'noví commandeři na Wheel of Fortune a v MGE',
                             'new commanders on Wheel of Fortune and in MGE')},
                {'cadence': t('Každé KvK', 'Každé KvK', 'Every KvK'),
                 'events': t('príprava a Marauders pred KvK, Eve of the Crusade, Past Glory, honor body, výmena commanderov po KvK2',
                             'příprava a Marauders před KvK, Eve of the Crusade, Past Glory, honor body, výměna commanderů po KvK2',
                             'prep and Marauders before KvK, Eve of the Crusade, Past Glory, honor points, '
                             'the commander swap after KvK2')},
            ]),
            ('h2', t('Čo si šetriť', 'Co si šetřit', 'What to save')),
            ('ul', [
                t('<strong>Tréningové speedupy:</strong> tréningový deň a Final Sprint v MGE, tréning pred KvK. Rozšírenie tréningu nastav vopred.',
                  '<strong>Tréninkové speedupy:</strong> tréninkový den a Final Sprint v MGE, trénink před KvK. Rozšíření tréninku nastav předem.',
                  '<strong>Training speedups:</strong> training day and Final Sprint in MGE, training before KvK. '
                  'Set up the training expansion in advance.'),
                t('<strong>Liečebné a univerzálne speedupy:</strong> boje v KvK, približne 100 dní na armádu v KvK1 a 200+ v KvK2. Nemíňaj ich na lacnú silu.',
                  '<strong>Léčebné a univerzální speedupy:</strong> boje v KvK, přibližně 100 dní na armádu v KvK1 a 200+ v KvK2. Neutrácej je za levnou sílu.',
                  '<strong>Healing and universal speedups:</strong> KvK fights, roughly 100 days per march in KvK1 and 200+ in KvK2. '
                  "Don't waste them on cheap power."),
                t('<strong>Gemy:</strong> 50 000 na celé More Than Gems (aspoň 7 000 na každý deň, do ktorého ideš) a zľavnené prvé točenia Wheel of Fortune len pre commanderov, ktorých plánuješ stavať.',
                  '<strong>Gemy:</strong> 50 000 na celé More Than Gems (aspoň 7 000 na každý den, do kterého jdeš) a zlevněná první točení Wheel of Fortune jen pro commandery, které plánuješ stavět.',
                  '<strong>Gems:</strong> 50,000 for the whole More Than Gems (at least 7,000 for each day you go for) '
                  'and the discounted first spins of Wheel of Fortune, only for commanders you plan to build.'),
                t('<strong>AP:</strong> barbarský deň v MGE, Marauders pred KvK, barbarské úlohy a Dark Fortress Raid.',
                  '<strong>AP:</strong> barbarský den v MGE, Marauders před KvK, barbarské úkoly a Dark Fortress Raid.',
                  '<strong>AP:</strong> barbarian day in MGE, Marauders before KvK, barbarian quests and Dark Fortress Raid.'),
                t('<strong>Zlaté hlavy:</strong> na jeseň 2026 sa čaká viac nových commanderov, nesyp ich do niekoho, koho nebudeš používať.',
                  '<strong>Zlaté hlavy:</strong> na podzim 2026 se čeká víc nových commanderů, nesyp je do někoho, koho nebudeš používat.',
                  '<strong>Gold heads:</strong> more new commanders are expected in autumn 2026, '
                  "don't pour them into someone you won't use."),
                t('<strong>Formation choice chests a conversion stones:</strong> na november 2026 sa očakáva Delta Formation II.',
                  '<strong>Formation choice chests a conversion stones:</strong> na listopad 2026 se očekává Delta Formation II.',
                  '<strong>Formation choice chests and conversion stones:</strong> Delta Formation II is expected in November 2026.'),
            ]),
            ('sources', [OMNIARCH_ROADMAP, MAFFU_KVK2, ('Commodore Boris: MGE full guide (YouTube)', 'https://www.youtube.com/watch?v=9JlR6sit8-0'), APP_STORE]),
        ],
    },
    {
        'slug': 'mightiest-governor-mge',
        'title': t('Mightiest Governor (MGE)', 'Mightiest Governor (MGE)', 'Mightiest Governor (MGE)'),
        'blocks': [
            ('p', t(
                'Individuálny rebríček v šiestich fázach s novým commanderom ako odmenou. Bodovanie, príprava a ako získať sošky aj bez top miesta.',
                'Individuální žebříček v šesti fázích s novým commanderem jako odměnou. Bodování, příprava a jak získat sošky i bez top místa.',
                'An individual ranking in six stages with a new commander as the reward. Scoring, preparation '
                'and how to get sculptures even without a top spot.',
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Každé 2 týždne, striedavo s Ark of Osiris. Nový commander do MGE príde asi každých 70 dní a býva v ňom zhruba tri kolá.',
                  'Každé 2 týdny, střídavě s Ark of Osiris. Nový commander do MGE přijde asi každých 70 dní a bývá v něm zhruba tři kola.',
                  'Every 2 weeks, alternating with Ark of Osiris. A new commander comes to MGE about every 70 days '
                  'and usually stays for roughly three rounds.'),
                t('Fázy: tréning, barbari, zber, sila, eliminácia nepriateľov a Final Sprint. Či fáza trvá deň alebo 48 hodín, over v hre, zdroje sa nezhodujú.',
                  'Fáze: trénink, barbaři, sběr, síla, eliminace nepřátel a Final Sprint. Zda fáze trvá den nebo 48 hodin, ověř ve hře, zdroje se neshodují.',
                  'Stages: training, barbarians, gathering, power, enemy elimination and Final Sprint. '
                  'Whether a stage lasts a day or 48 hours, check in game – sources disagree.'),
                t('Odmenou sú sošky vybraného commandera, 10 sošiek ho odomkne.',
                  'Odměnou jsou sošky vybraného commandera, 10 sošek ho odemkne.',
                  'The reward is sculptures of the featured commander, 10 sculptures unlock him.'),
            ]),
            ('h2', t('Bodovanie', 'Bodování', 'Scoring')),
            ('table', ['stage', 'points'], [
                {'stage': t('Tréning', 'Trénink', 'Training'),
                 'points': t('T1 5, T2 10, T3 20, T4 40, T5 100 za jednotku. Vylepšenie jednotky dá len rozdiel medzi tiermi.',
                             'T1 5, T2 10, T3 20, T4 40, T5 100 za jednotku. Vylepšení jednotky dá jen rozdíl mezi tiery.',
                             'T1 5, T2 10, T3 20, T4 40, T5,100 per unit. Upgrading a unit only gives the difference between tiers.')},
                {'stage': t('Barbari', 'Barbaři', 'Barbarians'),
                 'points': t('Viac za vyšší level. Ráta sa každý zúčastnený pochod, 5 pochodov na jedného barbara dá asi 5× viac.',
                             'Víc za vyšší level. Počítá se každý zúčastněný pochod, 5 pochodů na jednoho barbara dá asi 5× víc.',
                             'More for a higher level. Every participating march counts, '
                             '5 marches on one barbarian give about 5× more.')},
                {'stage': t('Zber', 'Sběr', 'Gathering'),
                 'points': t('Za 100 surovín: jedlo a drevo 1, kameň 2, zlato 5. Body sa pripíšu až po návrate jednotiek do mesta.',
                             'Za 100 surovin: jídlo a dřevo 1, kámen 2, zlato 5. Body se připíšou až po návratu jednotek do města.',
                             'Per 100 resources: food and wood 1, stone 2, gold 5. '
                             'Points are added only once the troops return to the city.')},
                {'stage': t('Sila', 'Síla', 'Power'), 'points': t('2 body za každý bod sily', '2 body za každý bod síly',
                                                                  '2 points for every point of power')},
                {'stage': t('Eliminácia', 'Eliminace', 'Elimination'),
                 'points': t('Body za zabité a ťažko zranené jednotky, vyšší tier dá viac.', 'Body za zabité a těžce zraněné jednotky, vyšší tier dá víc.',
                             'Points for killed and severely wounded troops, a higher tier gives more.')},
                {'stage': 'Final Sprint',
                 'points': t('Všetky činnosti spolu, približne za 80 % bežnej hodnoty.', 'Všechny činnosti dohromady, přibližně za 80 % běžné hodnoty.',
                             'All activities combined, at roughly 80% of their usual value.')},
            ]),
            ('h2', t('Odmeny za umiestnenie', 'Odměny za umístění', 'Rank rewards')),
            ('table', ['rank', 'reward'], [
                {'rank': t('1.', '1.', '1'), 'reward': t('180 sošiek', '180 sošek', '180 sculptures')},
                {'rank': t('2.', '2.', '2'), 'reward': t('90 sošiek', '90 sošek', '90 sculptures')},
                {'rank': t('3.', '3.', '3'), 'reward': t('60 sošiek', '60 sošek', '60 sculptures')},
                {'rank': t('4.–6.', '4.–6.', '4–6'), 'reward': t('50 / 40 / 30 sošiek', '50 / 40 / 30 sošek', '50 / 40 / 30 sculptures')},
                {'rank': t('7.–10.', '7.–10.', '7–10'), 'reward': t('20 sošiek', '20 sošek', '20 sculptures')},
                {'rank': t('11.–15.', '11.–15.', '11–15'), 'reward': t('10 sošiek', '10 sošek', '10 sculptures')},
                {'rank': t('16.–25.', '16.–25.', '16–25'), 'reward': t('5 sošiek', '5 sošek', '5 sculptures')},
                {'rank': t('26.–35.', '26.–35.', '26–35'), 'reward': t('3 sošky', '3 sošky', '3 sculptures')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Tréning bez speedupov: T5 tréning s rozšírením spusti približne (veľkosť rozšírenia ÷ 1 000 + 2) dní pred tréningovým dňom.',
                  'Trénink bez speedupů: T5 trénink s rozšířením spusť přibližně (velikost rozšíření ÷ 1 000 + 2) dní před tréninkovým dnem.',
                  'Training without speedups: start T5 training with the expansion roughly '
                  '(expansion size ÷ 1,000 + 2) days before training day.'),
                t('Lacnejší trik: trénuj každý deň T2 (asi dvojnásobný výkon) a počas pushu ich vylepši na T5. Vylepšené jednotky však dajú menej bodov ako nové.',
                  'Levnější trik: trénuj každý den T2 (asi dvojnásobný výkon) a během pushe je vylepši na T5. Vylepšené jednotky ale dají méně bodů než nové.',
                  'Cheaper trick: train T2 every day (about twice the output) and upgrade them to T5 during the push. '
                  'Upgraded troops give fewer points than new ones, though.'),
                t('Barbarský deň: útoč na barbarov v reťazi s tankom a plošným commanderom. V KvK dostaneš navyše kryštály.',
                  'Barbarský den: útoč na barbary v řetězu s tankem a plošným commanderem. V KvK dostaneš navíc krystaly.',
                  'Barbarian day: chain-hit barbarians with a tank and an AoE commander. In KvK you get crystals on top.'),
                t('Zber: pochody naložené zlatom nechaj na mape už počas barbarského dňa. Najlepší je aliančný zdroj zlata.',
                  'Sběr: pochody naložené zlatem nech na mapě už během barbarského dne. Nejlepší je alianční zdroj zlata.',
                  'Gathering: leave marches loaded with gold on the map already during barbarian day. '
                  'A gold alliance resource center is best.'),
                t('Deň sily: vyber hotový výskum a budovy, tréning a speedupy si nechaj na Final Sprint.',
                  'Den síly: vyber hotový výzkum a budovy, trénink a speedupy si nech na Final Sprint.',
                  'Power day: collect finished research and buildings, keep training and speedups for the Final Sprint.'),
                t('Eliminácia: všetkých 5 pochodov na jeden cieľ, v KvK lov nepriateľské farmy. Vždy však najprv dodrž pravidlá kráľovstva.',
                  'Eliminace: všech 5 pochodů na jeden cíl, v KvK lov nepřátelské farmy. Vždy ale nejdřív dodrž pravidla království.',
                  'Elimination: all 5 marches on one target, in KvK hunt enemy farms. '
                  'But always follow the kingdom rules first.'),
                t('Bez fixného miesta mier na 16.–35. miesto viac kôl za sebou. Dvakrát 16.–25. alebo raz 16.–25. a dvakrát 26.–35. dá 10–11 sošiek, teda odomknutie.',
                  'Bez fixního místa miř na 16.–35. místo víc kol za sebou. Dvakrát 16.–25. nebo jednou 16.–25. a dvakrát 26.–35. dá 10–11 sošek, tedy odemknutí.',
                  'Without a fixed spot, aim for places 16–35 over several rounds in a row. Twice 16–25, '
                  'or once 16–25 and twice 26–35, gives 10–11 sculptures – an unlock.'),
            ]),
            ('h2', t('Fixné MGE', 'Fixní MGE', 'Fixed MGE')),
            ('p', t(
                'Kráľovstvá často určujú poradie vopred. Ostatní hráči majú strop bodov (napríklad 6 mil.) a fixné miesta sa radia nad ním s odstupom 0,5–2 mil. Prekročenie stropu je najčastejšia chyba.',
                'Království často určují pořadí předem. Ostatní hráči mají strop bodů (například 6 mil.) a fixní místa se řadí nad ním s odstupem 0,5–2 mil. Překročení stropu je nejčastější chyba.',
                'Kingdoms often set the ranking in advance. Everyone else has a points cap (for example 6M) and the fixed '
                'spots rank above it with a gap of 0.5–2M. Going over the cap is the most common mistake.',
            )),
            ('sources', [('Commodore Boris: MGE full guide (YouTube)', 'https://www.youtube.com/watch?v=9JlR6sit8-0'), ('Commodore Boris: MGE planning (02/2025, YouTube)', 'https://www.youtube.com/watch?v=OdNUwldUsrs'), ('Pethris Prime: training (08/2025, YouTube)', 'https://www.youtube.com/watch?v=UaVCTPtG67w'), ('Heaven Guardian: Mightiest Governor (09/2026)', 'https://heaven-guardian.com/rise-of-kingdoms-win-mightiest-governor-event/'), OMNIARCH_ROADMAP]),
        ],
    },
    {
        # KvK 1–3 of a young kingdom; from the 4th KvK on see 'season-of-conquest' (Gether, 10. 10. 2026)
        'slug': 'priprava-na-kvk',
        'title': t('Príprava na KvK 1, 2 a 3', 'Příprava na KvK 1, 2 a 3', 'Preparing for KvK 1, 2 and 3'),
        'blocks': [
            ('p', t(
                'Čo pripraviť na prvé tri KvK: jednotky, speedupy, suroviny, commanderov a výmenu commanderov pred KvK3.',
                'Co připravit na první tři KvK: jednotky, speedupy, suroviny, commandery a výměnu commanderů před KvK3.',
                'What to prepare for the first three KvKs: troops, speedups, resources, commanders '
                'and the commander swap before KvK3.',
            )),
            ('note',),
            ('table', ['what', 'kvk1', 'kvk2'], [
                {'what': t('Jednotky', 'Jednotky', 'Troops'),
                 'kvk1': t('asi 300 tisíc na pochod, jeden typ jednotiek (naplní pochod s 50 % rozšírením)', 'asi 300 tisíc na pochod, jeden typ jednotek (naplní pochod s 50% rozšířením)',
                           'about 300,000 per march, one troop type (fills a march with a 50% army expansion)'),
                 'kvk2': t('netrénuj zbytočne – low spender asi 400 tisíc, s rally a garrisonom o niečo viac', 'netrénuj zbytečně – low spender asi 400 tisíc, s rally a garrisonem o něco víc',
                           "don't over-train – a low spender about 400,000, a bit more with rally and garrison")},
                {'what': t('Speedupy', 'Speedupy', 'Speedups'),
                 'kvk1': t('asi 100 dní liečebných a univerzálnych na pochod (bezpečná rezerva)', 'asi 100 dní léčebných a univerzálních na pochod (bezpečná rezerva)',
                           'about 100 days of healing and universal per march (a safe reserve)'),
                 'kvk2': t('aspoň 200 dní', 'aspoň 200 dní', 'at least 200 days')},
                {'what': t('Suroviny', 'Suroviny', 'Resources'),
                 'kvk1': t('asi 1 mld. na zhruba 100 mil. kill points', 'asi 1 mld. na zhruba 100 mil. kill points',
                           'about 1B for roughly 100M kill points'),
                 'kvk2': t('asi 2 mld. z každej potrebnej suroviny na pochod T4, na T5 hlavne zlato', 'asi 2 mld. z každé potřebné suroviny na pochod T4, na T5 hlavně zlato',
                           'about 2B of each needed resource per T4 march, mainly gold for T5')},
                {'what': t('Budovy', 'Budovy', 'Buildings'),
                 'kvk1': t('City Hall 25 ideálne pred prvým bojom, Academy 24, hospital asi 340 tisíc na pochod', 'City Hall 25 ideálně před prvním bojem, Academy 24, hospital asi 340 tisíc na pochod',
                           'City Hall 25 ideally before the first fight, Academy 24, hospital about 340,000 per march'),
                 'kvk2': '—'},
                {'what': t('Commanderi', 'Commandeři', 'Commanders'),
                 'kvk1': t('primárny na leveli 60, sekundárnemu stačia skilly, epickí s plnou expertízou (5555)', 'primární na levelu 60, sekundárnímu stačí skilly, epičtí s plnou expertízou (5555)',
                           'primary at level 60, the secondary only needs skills, epics fully expertised (5555)'),
                 'kvk2': t('jedna silná armáda, naplánuj výmenu commanderov', 'jedna silná armáda, naplánuj výměnu commanderů',
                           'one strong march, plan the commander swap')},
            ]),
            ('h2', t('KvK1', 'KvK1', 'KvK1')),
            ('ul', [
                t('Postav jeden kompletný set výbavy pre hlavnú armádu.', 'Postav jeden kompletní set výbavy pro hlavní armádu.',
                  'Build one complete equipment set for your main march.'),
                t('Ekonomický výskum stačí po Engineering a Mathematics na leveli 10, potom choď do vojenského. Tam má prednosť Herbal Medicine (zdravie) a Cartography aspoň na 4 kvôli rýchlosti pochodu.',
                  'Ekonomický výzkum stačí po Engineering a Mathematics na levelu 10, pak jdi do vojenského. Tam má přednost Herbal Medicine (zdraví) a Cartography aspoň na 4 kvůli rychlosti pochodu.',
                  'Economy research is enough up to Engineering and Mathematics at level 10, then go military. '
                  'There Herbal Medicine (health) comes first, and Cartography at least to 4 for march speed.'),
                t('Fialové 24h boosty útoku a obrany a fialové rozšírenia si nechaj na veľké boje (prvé ruiny, prvá zóna, Kingsland), modré na menšie.',
                  'Fialové 24h boosty útoku a obrany a fialová rozšíření si nech na velké boje (první ruiny, první zóna, Kingsland), modrá na menší.',
                  'Save purple 24h attack and defense boosts and purple army expansions for big fights '
                  '(first ruins, first zone, Kingsland), blue ones for smaller fights.'),
                t('AP míňaj na Marauders, nie na barbarov v KvK. Výnimka: ideš po top 20 v honore.',
                  'AP utrácej za Marauders, ne za barbary v KvK. Výjimka: jdeš po top 20 v honoru.',
                  'Spend AP on Marauders, not on barbarians in KvK. Exception: you are going for the top 20 in honor.'),
            ]),
            ('h2', t('Najlepšie páry podľa reportov z KvK1 a KvK2', 'Nejlepší páry podle reportů z KvK1 a KvK2',
                     'Best pairs according to KvK1 and KvK2 reports')),
            ('ul', [
                t('<strong>Pechota:</strong> Pyrrhus + Cheok Jun-gyeong. Lacnejšia voľba je Alexander the Great + Sun Tzu – Sun Tzu je epický.',
                  '<strong>Pěchota:</strong> Pyrrhus + Cheok Jun-gyeong. Levnější volba je Alexander the Great + Sun Tzu – Sun Tzu je epický.',
                  '<strong>Infantry:</strong> Pyrrhus + Cheok Jun-gyeong. A cheaper option is Alexander the Great + Sun Tzu – '
                  'Sun Tzu is epic.'),
                t('<strong>Jazda:</strong> Saladin + Yi Seong-gye.', '<strong>Jízda:</strong> Saladin + Yi Seong-gye.',
                  '<strong>Cavalry:</strong> Saladin + Yi Seong-gye.'),
                t('<strong>Lukostrelci:</strong> Thutmose III + Yi Seong-gye.', '<strong>Lučištníci:</strong> Thutmose III + Yi Seong-gye.',
                  '<strong>Archers:</strong> Thutmose III + Yi Seong-gye.'),
                t('Commanderi z KvK2 sa v Season of Conquest už nepoužívajú, okrem Yi Seong-gye. Do nových sa preto netreba hrnúť – stačia aj tí z KvK1.',
                  'Commandeři z KvK2 se v Season of Conquest už nepoužívají, kromě Yi Seong-gye. Do nových se proto netřeba hrnout – stačí i ti z KvK1.',
                  'KvK2 commanders are no longer used in Season of Conquest, except Yi Seong-gye. '
                  "So there's no need to rush into the new ones – the KvK1 ones will do."),
            ]),
            ('h2', t('KvK2', 'KvK2', 'KvK2')),
            ('ul', [
                t('Pridaj sa k hlavnej bojovej aliancii, zbieraj honor, sleduj, či ti nepreteká hospital, a drž sa v hlavnom zoskupení.',
                  'Přidej se k hlavní bojové alianci, sbírej honor, hlídej, jestli ti nepřetéká hospital, a drž se v hlavním uskupení.',
                  "Join the main fighting alliance, collect honor, watch that your hospital doesn't overflow, "
                  'and stay with the main blob.'),
                t('Nekonči KvK2 bez gemov a speedupov – hneď potom príde výmena commanderov.',
                  'Nekonči KvK2 bez gemů a speedupů – hned potom přijde výměna commanderů.',
                  "Don't finish KvK2 without gems and speedups – the commander swap comes right after."),
            ]),
            ('h2', t('Pred KvK3: výmena commanderov', 'Před KvK3: výměna commanderů', 'Before KvK3: the commander swap')),
            ('ul', [
                t('Medzi KvK2 a KvK3 vymeníš dvoch legendárnych commanderov za commanderov pre Season of Conquest. Výmena je na účte iba raz.',
                  'Mezi KvK2 a KvK3 vyměníš dva legendární commandery za commandery pro Season of Conquest. Výměna je na účtu jen jednou.',
                  'Between KvK2 and KvK3 you swap two legendary commanders for Season of Conquest commanders. '
                  'You get the swap only once per account.'),
                t('Zlaté hlavy minuté na ďalších legendárnych commanderov prepadnú. Rozhadzovať ich do mnohých commanderov sa nevyplatí.',
                  'Zlaté hlavy utracené za další legendární commandery propadnou. Rozhazovat je do mnoha commanderů se nevyplatí.',
                  'Gold heads spent on other legendary commanders are lost. Spreading them over many commanders does not pay off.'),
                t('Nového commandera najprv odomkneš za body: prvý stojí 100, každý ďalší 500. Denné úlohy dajú len 18 bodov, preto si nasporaj aspoň 50 000 gemov – ich minutie dá jednorazovo 100 bodov.',
                  'Nového commandera nejdřív odemkneš za body: první stojí 100, každý další 500. Denní úkoly dají jen 18 bodů, proto si našetři aspoň 50 000 gemů – jejich utracení dá jednorázově 100 bodů.',
                  'You first unlock a new commander with points: the first costs 100, each next one 500. Daily quests give '
                  'only 18 points, so save at least 50,000 gems – spending them gives a one-time 100 points.'),
                t('Šetri aj tréningové speedupy: ďalších 100 bodov dostaneš za +600 000 sily jednotiek. Univerzálne si nechaj na liečenie v KvK.',
                  'Šetři i tréninkové speedupy: dalších 100 bodů dostaneš za +600 000 síly jednotek. Univerzální si nech na léčení v KvK.',
                  'Save training speedups too: another 100 points come from +600,000 troop power. '
                  'Keep universal ones for healing in KvK.'),
                t('Vymeniť sa nedajú Minamoto, Æthelflæd, Barca ani zberači.',
                  'Vyměnit se nedají Minamoto, Æthelflæd, Barca ani sběrači.',
                  "Minamoto, Æthelflæd, Barca and gathering commanders can't be swapped."),
                t('KvK3 je King of All Britain s prvými koalíciami. Od ďalšieho KvK sa hrá Season of Conquest – má vlastný návod.',
                  'KvK3 je King of All Britain s prvními koalicemi. Od dalšího KvK se hraje Season of Conquest – má vlastní návod.',
                  'KvK3 is King of All Britain with the first coalitions. From the next KvK on you play Season of Conquest – '
                  'it has its own guide.'),
            ]),
            ('sources', [MAFFU_KVK1, MAFFU_KVK2, STTUU_PAIRS, MAFFU_SWAP, MAFFU_KVK3]),
        ],
    },
    {
        # the KvK format of KD 1035 from now on – most relevant for our players (Gether, 10. 10. 2026)
        'slug': 'season-of-conquest',
        'title': t('Season of Conquest (KvK 4+)', 'Season of Conquest (KvK 4+)', 'Season of Conquest (KvK 4+)'),
        'blocks': [
            ('p', t(
                'Season of Conquest hráme od štvrtého KvK. Ako prebieha, čo pripraviť, ako na bastióny a ako bojovať v poli.',
                'Season of Conquest hrajeme od čtvrtého KvK. Jak probíhá, co připravit, jak na bastiony a jak bojovat v poli.',
                'Season of Conquest is played from the fourth KvK on. How it runs, what to prepare, how to handle bastions '
                'and how to fight in the open field.',
            )),
            ('note',),
            ('h2', t('Ako prebieha', 'Jak probíhá', 'How it runs')),
            ('ul', [
                t('KvK trvá zhruba 50 dní a pre-KvK sa už odohráva priamo na mape Lost Kingdom.',
                  'KvK trvá zhruba 50 dní a pre-KvK se už odehrává přímo na mapě Lost Kingdom.',
                  'KvK lasts roughly 50 days and pre-KvK already takes place right on the Lost Kingdom map.'),
                t('Kráľovstvá sú rozdelené do táborov. Prvý boj je v zóne 4, Pass 4 otvorí zónu 5 a boje postupne pritvrdzujú cez Pass 7 až po Kingsland, kde sú najväčšie odmeny.',
                  'Království jsou rozdělená do táborů. První boj je v zóně 4, Pass 4 otevře zónu 5 a boje postupně přitvrzují přes Pass 7 až po Kingsland, kde jsou největší odměny.',
                  'Kingdoms are split into camps. The first fight is in zone 4, Pass 4 opens zone 5 and the fights get '
                  'harder step by step through Pass 7 all the way to Kingsland, where the biggest rewards are.'),
                t('Mapy a pravidlá sa menia podľa príbehu, napríklad Heroic Anthem, Tides of War alebo Song of Troy.',
                  'Mapy a pravidla se mění podle příběhu, například Heroic Anthem, Tides of War nebo Song of Troy.',
                  'Maps and rules change with the storyline, for example Heroic Anthem, Tides of War or Song of Troy.'),
            ]),
            ('h2', t('Príprava', 'Příprava', 'Preparation')),
            ('ul', [
                t('<strong>Radšej 5 silných pochodov ako slabší šiesty.</strong> F2P má 5, stredný spender 6 (Expanded Formations 1, asi 2,4 mil. kryštálov), veľké účty 7 okolo Kingslandu. Ak 6. pochod nestihneš skoro, daj jeho výbavu do zvyšných piatich.',
                  '<strong>Raději 5 silných pochodů než slabší šestý.</strong> F2P má 5, střední spender 6 (Expanded Formations 1, asi 2,4 mil. krystalů), velké účty 7 kolem Kingslandu. Pokud 6. pochod nestihneš brzy, dej jeho výbavu do zbylých pěti.',
                  '<strong>Better 5 strong marches than a weak sixth.</strong> F2P players have 5, mid spenders 6 (Expanded Formations 1, '
                  'about 2.4M crystals), big accounts 7 around Kingsland. If you can’t get the 6th march early, '
                  'put its equipment into the other five.'),
                t('<strong>Na každý pochod</strong> počítaj so 400–500 tisíc jednotkami v meste.',
                  '<strong>Na každý pochod</strong> počítej se 400–500 tisíci jednotkami ve městě.',
                  '<strong>For each march</strong> count on 400,000–500,000 troops in your city.'),
                t('<strong>Pechota, jazda aj lukostrelci.</strong> Druhý pochod rovnakého typu je vždy slabší a armamenty padajú náhodne pre všetky typy.',
                  '<strong>Pěchota, jízda i lučištníci.</strong> Druhý pochod stejného typu je vždy slabší a armamenty padají náhodně pro všechny typy.',
                  '<strong>Infantry, cavalry and archers.</strong> A second march of the same type is always weaker, '
                  'and armaments drop randomly for all types.'),
                t('<strong>Nový pochod</strong> nezačínaj, kým nemáš asi 1 600 zlatých hláv (na dvoch commanderov). Najprv dokonči doplnky, materiály minaj naraz, napríklad pred Pass 4.',
                  '<strong>Nový pochod</strong> nezačínej, dokud nemáš asi 1 600 zlatých hlav (na dva commandery). Nejdřív dokonči doplňky, materiály utrať najednou, například před Pass 4.',
                  '<strong>Don’t start a new march</strong> until you have about 1,600 gold heads (for two commanders). '
                  'Finish your accessories first and spend materials all at once, for example before Pass 4.'),
                t('<strong>200 sovereign keys</strong> si nasporaj na začiatok KvK. Úloha crystal passu „otvor 200 sovereign keys“ dá najviac, keď ju splníš skoro, a okolo Pass 4 ich využiješ aj v Heart’s Desire.',
                  '<strong>200 sovereign keys</strong> si našetři na začátek KvK. Úkol crystal passu „otevři 200 sovereign keys“ dá nejvíc, když ho splníš brzy, a kolem Pass 4 je využiješ i v Heart’s Desire.',
                  '<strong>Save 200 sovereign keys</strong> for the start of KvK. The crystal pass quest “open 200 sovereign keys” '
                  'pays the most when you complete it early, and around Pass 4 you’ll use them in Heart’s Desire too.'),
                t('<strong>Farma s City Hall 25</strong> sa započíta do párovania KvK. Stavaj ju, len ak na nej budeš bojovať.',
                  '<strong>Farma s City Hall 25</strong> se započítá do párování KvK. Stav ji, jen pokud na ní budeš bojovat.',
                  '<strong>A farm with City Hall 25</strong> counts toward KvK matchmaking. Build it only if you will fight on it.'),
            ]),
            ('h2', t('Bastióny', 'Bastiony', 'Bastions')),
            ('ul', [
                t('V každej štartovej zóne je 6 fialových bastiónov s commandermi, od zóny 5 pribudnú legendárne. Na leveli 6 odomkneš support skill commandera pre svoj pochod a ostane ti, aj keď zónu neskôr stratíte.',
                  'V každé startovní zóně je 6 fialových bastionů s commandery, od zóny 5 přibudou legendární. Na levelu 6 odemkneš support skill commandera pro svůj pochod a zůstane ti, i když zónu později ztratíte.',
                  'Every starting zone has 6 purple bastions with commanders, legendary ones join from zone 5. At level 6 '
                  'you unlock the commander’s support skill for your march and keep it even if your side later loses the zone.'),
                t('Pred úlohami maxni výskum Cultural Exchange – viac priazne (favor) znamená rýchlejší postup. Denne máš 15 úloh a 20 rerollov.',
                  'Před úkoly maxni výzkum Cultural Exchange – víc přízně (favor) znamená rychlejší postup. Denně máš 15 úkolů a 20 rerollů.',
                  'Max the Cultural Exchange research before doing quests – more favor means faster progress. '
                  'You get 15 quests and 20 rerolls a day.'),
                t('Ber úlohy za 200 a viac priazne: barbari, zber rún, výskumné speedupy. Materiály nikdy nedaruj, suroviny len z fariem.',
                  'Ber úkoly za 200 a víc přízně: barbaři, sběr run, výzkumné speedupy. Materiály nikdy nedaruj, suroviny jen z farem.',
                  'Take quests worth 200 favor or more: barbarians, rune gathering, research speedups. '
                  'Never donate materials, and resources only from farms.'),
                t('Každý level bastiónu zrýchli crystal mine, na leveli 10 fialový o 15 %, legendárny o 20 %. Prednosť majú legendárne a bastióny v zóne, o ktorú sa práve bojuje.',
                  'Každý level bastionu zrychlí crystal mine, na levelu 10 fialový o 15 %, legendární o 20 %. Přednost mají legendární a bastiony v zóně, o kterou se právě bojuje.',
                  'Every bastion level speeds up the crystal mine – at level 10 a purple one by 15%, a legendary one by 20%. '
                  'Legendary bastions and those in the zone being fought over come first.'),
            ]),
            ('h2', t('Boj v poli', 'Boj v poli', 'Open field fighting')),
            ('ul', [
                t('Riaď sa markermi vodcu: 1 = choď sem, 2 = ďalej nechoď.', 'Řiď se markery vůdce: 1 = jdi sem, 2 = dál nechoď.',
                  "Follow the leader's markers: 1 = go here, 2 = don't go further."),
                t('Drž pochody tesne pri sebe v hlavnom zoskupení a bojuj na jeho okraji. Sám do stredu nikdy nevbiehaj.',
                  'Drž pochody těsně u sebe v hlavním uskupení a bojuj na jeho okraji. Sám do středu nikdy nevbíhej.',
                  'Keep your marches tight in the main blob and fight on its edge. Never run into the middle alone.'),
                t('Neprenasleduj AFK ciele a „ľahké killy“ – väčšinou je to návnada. Nepriateľa radšej vtiahni k zoskupeniu malým ústupom.',
                  'Nepronásleduj AFK cíle a „snadné killy“ – většinou je to návnada. Nepřítele raději vtáhni k uskupení malým ústupem.',
                  'Don’t chase AFK targets and “easy kills” – it’s usually bait. Pull the enemy into the blob with a small retreat instead.'),
                t('Rage púšťaj a ostaň v boji – keď z boja vypadneš, rage sa vynuluje.',
                  'Rage pouštěj a zůstaň v boji – když z boje vypadneš, rage se vynuluje.',
                  'Fire your rage and stay in combat – once you drop out of combat, your rage resets.'),
                t('KvK vyhrávajú ciele, nie osobné kill points.', 'KvK vyhrávají cíle, ne osobní kill points.',
                  'Objectives win KvK, not personal kill points.'),
            ]),
            ('h2', t('Mince a odmeny', 'Mince a odměny', 'Coins and rewards')),
            ('ul', [
                t('Za conquest mince kúp najprv skin mesta s +8 % obranou jednotiek pre všetky pochody. Oproti základným kusom KvK výbavy dá viac.',
                  'Za conquest mince kup nejdřív skin města s +8 % obranou jednotek pro všechny pochody. Oproti základním kusům KvK výbavy dá víc.',
                  'With conquest coins, first buy the city skin with +8% troop defense for all marches. '
                  'It gives more than the basic KvK equipment pieces.'),
                t('Za season mince kúp KvK blueprinty rohu a prsteňa. Zlaté hlavy, materiály a kozmetiku vynechaj.',
                  'Za season mince kup KvK blueprinty rohu a prstenu. Zlaté hlavy, materiály a kosmetiku vynech.',
                  'With season coins, buy the KvK horn and ring blueprints. Skip gold heads, materials and cosmetics.'),
                t('Marauders v Season of Conquest nedávajú honor a stoja viac AP. AP si nechaj na cieľ v honore.',
                  'Marauders v Season of Conquest nedávají honor a stojí víc AP. AP si nech na cíl v honoru.',
                  'Marauders in Season of Conquest give no honor and cost more AP. Keep your AP for your honor goal.'),
                t('Novinky 2026: honing armamentov, hlasovanie kráľov o Rest Mode, Camp Treaty a individuálne tituly za umiestnenie v sezóne.',
                  'Novinky 2026: honing armamentů, hlasování králů o Rest Mode, Camp Treaty a individuální tituly za umístění v sezóně.',
                  'New in 2026: armament honing, kings voting on Rest Mode, Camp Treaty and individual titles '
                  'for your season ranking.'),
            ]),
            ('sources', [STTUU_MARCHES, STTUU_BASTIONS, STTUU_TYPES, STTUU_FIELD, STTUU_REWARDS, STTUU_MARAUDERS,
                         STTUU_LESSONS, STTUU_FARMS, STTUU_PASS, APP_STORE]),
        ],
    },
    {
        'slug': 'ark-of-osiris',
        'title': t('Ark of Osiris', 'Ark of Osiris', 'Ark of Osiris'),
        'blocks': [
            ('p', t(
                'Aliančné bojisko každé dva týždne. Bodovanie, úvodné ťahy, práca s Arkou a rozdiel medzi Golden a Silver Battlefield.',
                'Alianční bojiště každé dva týdny. Bodování, úvodní tahy, práce s Arkou a rozdíl mezi Golden a Silver Battlefield.',
                'An alliance battlefield every two weeks. Scoring, opening moves, handling the Ark '
                'and the difference between Golden and Silver Battlefield.',
            )),
            ('note',),
            ('h2', t('Formát', 'Formát', 'Format')),
            ('ul', [
                t('<strong>Golden Battlefield:</strong> registruje aliancia, do 30 hráčov na stranu, 1 hodina, 5 koordinátorov, City Hall 16+.',
                  '<strong>Golden Battlefield:</strong> registruje aliance, až 30 hráčů na stranu, 1 hodina, 5 koordinátorů, City Hall 16+.',
                  '<strong>Golden Battlefield:</strong> the alliance registers, up to 30 players per side, 1 hour, '
                  '5 coordinators, City Hall 16+.'),
                t('<strong>Silver Battlefield:</strong> sólo alebo vlastný tím, súperi z iných kráľovstiev, 15 na stranu, 30 minút.',
                  '<strong>Silver Battlefield:</strong> sólo nebo vlastní tým, soupeři z jiných království, 15 na stranu, 30 minut.',
                  '<strong>Silver Battlefield:</strong> solo or your own team, opponents from other kingdoms, '
                  '15 per side, 30 minutes.'),
                t('Povolení sú len commanderi zo sezóny tvojho kráľovstva, role sa dajú meniť do začiatku bitky. Golden Battlefield má od mája 2026 záznamy zápasov.',
                  'Povoleni jsou jen commandeři ze sezóny tvého království, role se dají měnit do začátku bitvy. Golden Battlefield má od května 2026 záznamy zápasů.',
                  'Only commanders from your kingdom’s season are allowed, roles can be changed until the battle starts. '
                  'Golden Battlefield has had match replays since May 2026.'),
            ]),
            ('h2', t('Bodovanie', 'Bodování', 'Scoring')),
            ('table', ['objective', 'points'], [
                {'objective': 'Altar', 'points': t('750 za prvé obsadenie, potom 150 za minútu', '750 za první obsazení, potom 150 za minutu',
                                                   '750 for the first capture, then 150 per minute')},
                {'objective': 'Shrine', 'points': t('400 za prvé obsadenie, potom 80 za minútu', '400 za první obsazení, potom 80 za minutu',
                                                    '400 for the first capture, then 80 per minute')},
                {'objective': 'Outpost', 'points': t('30 za minútu', '30 za minutu', '30 per minute')},
                {'objective': 'Ark', 'points': t('objaví sa v 15. minúte a potom každých 15 minút, jej doručenie je najväčší bodový zvrat',
                                                 'objeví se v 15. minutě a pak každých 15 minut, její doručení je největší bodový zvrat',
                                                 'appears at minute 15 and then every 15 minutes, delivering it is the biggest swing in points')},
                {'objective': 'Obelisk', 'points': t('obsadenie dá 8 teleportov, časom pribúdajú ďalšie', 'obsazení dá 8 teleportů, časem přibývají další',
                                                     'capturing it gives 8 teleports, more are added over time')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Rozdeľte sa do 4 línií (dve dole, dve hore) a každý nech má písomne svoju oblasť a poradie teleportov.',
                  'Rozdělte se do 4 linií (dvě dole, dvě nahoře) a každý ať má písemně svou oblast a pořadí teleportů.',
                  'Split into 4 lanes (two bottom, two top) and give everyone their area and teleport order in writing.'),
                t('Úvod: jazdecké rally na nepriateľské obelisky a outposty, rýchle pochody na vlastné obelisky a preteky o prvý oltár.',
                  'Úvod: jízdní rally na nepřátelské obelisky a outposty, rychlé pochody na vlastní obelisky a závod o první oltář.',
                  'Opening: cavalry rallies on enemy obelisks and outposts, fast marches to your own obelisks '
                  'and a race for the first altar.'),
                t('Poľné pochody vyčistia okolie skôr, ako dorazí rally. Garrisony drž plné a kto vedie rally alebo garrison, nech si nechá jeden pochod v zálohe.',
                  'Polní pochody vyčistí okolí dřív, než dorazí rally. Garrisony drž plné a kdo vede rally nebo garrison, ať si nechá jeden pochod v záloze.',
                  'Field marches clear the area before the rally arrives. Keep garrisons full, and whoever leads a rally '
                  'or garrison should keep one march in reserve.'),
                t('Pri Arke buď 2 minúty vopred, buffy zapni necelú minútu pred jej objavením. Nes ju jazdou do najbližšej vlastnej stavby, nikdy k nepriateľovi.',
                  'U Arky buď 2 minuty předem, buffy zapni necelou minutu před jejím objevením. Nes ji jízdou do nejbližší vlastní stavby, nikdy k nepříteli.',
                  'Be at the Ark 2 minutes early and turn on buffs just under a minute before it appears. '
                  'Carry it with cavalry to your nearest building, never toward the enemy.'),
                t('Ustupujúce nepriateľské pochody nedobíjaj, nech strácajú čas.',
                  'Ustupující nepřátelské pochody nedobíjej, ať ztrácejí čas.',
                  "Don't finish off retreating enemy marches, let them waste time."),
                t('Discord voice, aliančné skilly pripravené vopred a prázdny hospital pred zápasom.',
                  'Discord voice, alianční skilly připravené předem a prázdný hospital před zápasem.',
                  'Discord voice, alliance skills ready in advance and an empty hospital before the match.'),
                t('Commanderi: najsilnejšia poľná armáda tvojej sezóny, na Arku jazda.',
                  'Commandeři: nejsilnější polní armáda tvé sezóny, na Arku jízda.',
                  'Commanders: the strongest field march of your season, cavalry for the Ark.'),
            ]),
            ('h2', t('Osiris League', 'Osiris League', 'Osiris League')),
            ('p', t(
                'Elitný turnaj v Ark of Osiris. Aj diváci si prídu na svoje: stávky (prehraná stávka vráti 50 %), denné a týždenné úlohy a obchod, kde sa oplatí kupovať hlavne legendárne sošky.',
                'Elitní turnaj v Ark of Osiris. I diváci si přijdou na své: sázky (prohraná sázka vrátí 50 %), denní a týdenní úkoly a obchod, kde se vyplatí kupovat hlavně legendární sošky.',
                'The elite Ark of Osiris tournament. Spectators get something too: bets (a lost bet returns 50%), '
                'daily and weekly quests and a shop where legendary sculptures are the main thing worth buying.',
            )),
            ('sources', [('ROK with Cao: Ark of Osiris 2025 (07/2025, YouTube)', 'https://www.youtube.com/watch?v=xUMoX-OlLAg'), ('Rise of Kingdoms Guides: 1.0.90 patch notes', 'https://riseofkingdomsguides.com/rise-of-kingdoms-1-0-90-return-of-the-king-update/'), ('Rise of Kingdoms Guides: Osiris League betting', 'https://riseofkingdomsguides.com/rise-of-kingdoms-osiris-league-betting-guide/'), APP_STORE]),
        ],
    },
    {
        'slug': 'more-than-gems',
        'title': t('More Than Gems', 'More Than Gems', 'More Than Gems'),
        'blocks': [
            ('p', t(
                'Dvojdňový event za míňanie gemov a hlavný zdroj zlatých hláv pre F2P. Koľko si nasporiť a za čo gemy minúť, aby to malo zmysel.',
                'Dvoudenní event za utrácení gemů a hlavní zdroj zlatých hlav pro F2P. Kolik si naspořit a za co gemy utratit, aby to mělo smysl.',
                'A two-day gem-spending event and the main source of gold heads for F2P. How much to save '
                'and what to spend the gems on so it pays off.',
            )),
            ('note',),
            ('h2', t('Základy', 'Základy', 'Basics')),
            ('ul', [
                # cadence confirmed in game by Gether (10/2026) – keep it even if older sources say 2–3 months
                t('Prichádza raz za mesiac, občas s dlhším odstupom, keď sa prekrýva s inými eventmi. Trvá 2 dni a každý deň má vlastné stupne odmien.',
                  'Přichází jednou za měsíc, občas s delším odstupem, když se překrývá s jinými eventy. Trvá 2 dny a každý den má vlastní stupně odměn.',
                  'It comes once a month, sometimes with a longer gap when it overlaps with other events. '
                  'It lasts 2 days and each day has its own reward tiers.'),
                t('Zlaté hlavy sú v stupňoch 7 000 a 25 000 gemov za deň. 25 000 za deň dalo asi 13 zlatých hláv, 50 000 za oba dni približne 26 plus speedupy a suroviny.',
                  'Zlaté hlavy jsou ve stupních 7 000 a 25 000 gemů za den. 25 000 za den dalo asi 13 zlatých hlav, 50 000 za oba dny přibližně 26 plus speedupy a suroviny.',
                  'Gold heads are in the 7,000 and 25,000 gems per day tiers. 25,000 a day gave about 13 gold heads, '
                  '50,000 over both days roughly 26 plus speedups and resources.'),
                t('Rozhodni sa vopred: 25k + 25k, 25k + 7k alebo 7k + 7k. Nikdy neskonči tesne pod stupňom.',
                  'Rozhodni se předem: 25k + 25k, 25k + 7k nebo 7k + 7k. Nikdy neskonči těsně pod stupněm.',
                  'Decide in advance: 25k + 25k, 25k + 7k or 7k + 7k. Never stop just below a tier.'),
            ]),
            ('h2', t('Za čo gemy minúť', 'Za co gemy utratit', 'What to spend gems on')),
            ('ul', [
                t('Books of Covenant, ak máš City Hall pod 25.', 'Books of Covenant, pokud máš City Hall pod 25.',
                  'Books of Covenant, if your City Hall is below 25.'),
                t('VIP na zmysluplný level, napríklad VIP 14 dáva denné legendárne sošky.',
                  'VIP na smysluplný level, například VIP 14 dává denní legendární sošky.',
                  'VIP to a meaningful level, for example VIP 14 gives daily legendary sculptures.'),
                t('Legendárne materiály na výbavu (choice chests).', 'Legendární materiály na výbavu (choice chests).',
                  'Legendary equipment materials (choice chests).'),
                t('Zlaté hlavy, len ak commandera naozaj súrne potrebuješ, napríklad pred KvK.',
                  'Zlaté hlavy, jen pokud commandera opravdu naléhavě potřebuješ, například před KvK.',
                  'Gold heads, only if you really need a commander urgently, for example before KvK.'),
                t('24-hodinové speedupy, len ak ich máš odomknuté cez VIP. Suroviny nekupuj nikdy.',
                  '24hodinové speedupy, jen pokud je máš odemčené přes VIP. Suroviny nekupuj nikdy.',
                  '24-hour speedups, only if you have them unlocked through VIP. Never buy resources.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Ak práve beží Alliance Mobilization, splníš naraz aj jej úlohy na míňanie gemov.',
                  'Pokud právě běží Alliance Mobilization, splníš zároveň i její úkoly na utrácení gemů.',
                  'If Alliance Mobilization is running, you complete its gem-spending quests at the same time.'),
                t('Účty pod VIP 6 by nemali šetriť gemy na MTG, rýchlejšie napredujú bežným míňaním.',
                  'Účty pod VIP 6 by neměly šetřit gemy na MTG, rychleji postupují běžným utrácením.',
                  "Accounts below VIP 6 shouldn't save gems for MTG, they progress faster by spending normally."),
            ]),
            ('sources', [('Pethris Prime: More Than Gems (08/2025, YouTube)', 'https://www.youtube.com/watch?v=XAXhC-R-Pfs'), ('Rise of Kingdoms Guides: More Than Gems', 'https://riseofkingdomsguides.com/more-than-gems-event-guide/'), ('Sttuu: Alliance Mobilization rework (11/2025, YouTube)', 'https://www.youtube.com/watch?v=VV74DlACXl4')]),
        ],
    },
    {
        'slug': 'alliance-mobilization',
        'title': t('Alliance Mobilization', 'Alliance Mobilization', 'Alliance Mobilization'),
        'blocks': [
            ('p', t(
                'Mesačný aliančný event, ktorý od novembra 2025 má aj osobný obchod. Pre F2P jeden z najlepších zdrojov odmien.',
                'Měsíční alianční event, který od listopadu 2025 má i osobní obchod. Pro F2P jeden z nejlepších zdrojů odměn.',
                'A monthly alliance event that has also had a personal shop since November 2025. '
                'For F2P one of the best sources of rewards.',
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Približne raz mesačne na 7 dní. Členovia plnia aliančné úlohy, body odomykajú stupne odmien a aliancie postupujú v ligách od Bronze vyššie.',
                  'Přibližně jednou měsíčně na 7 dní. Členové plní alianční úkoly, body odemykají stupně odměn a aliance postupují v ligách od Bronze výš.',
                  'Roughly once a month for 7 days. Members complete alliance quests, points unlock reward tiers '
                  'and alliances climb the leagues from Bronze up.'),
                t('Lístky na úlohy: na začiatku asi 7, potom 1 zadarmo každý deň. Ten si treba vyzdvihnúť ručne, veľa hráčov naň zabúda. Ďalšie stoja gemy (300, 300, 600, 600, 1 000…).',
                  'Lístky na úkoly: na začátku asi 7, pak 1 zdarma každý den. Ten si musíš vyzvednout ručně, hodně hráčů na něj zapomíná. Další stojí gemy (300, 300, 600, 600, 1 000…).',
                  'Quest tickets: about 7 at the start, then 1 free every day. You have to claim it manually, '
                  'many players forget. More cost gems (300, 300, 600, 600, 1,000…).'),
                t('Každá úloha dáva aj osobné mince do osobného obchodu: transmutation stones, legendárne materiály, zlaté hlavy.',
                  'Každý úkol dává i osobní mince do osobního obchodu: transmutation stones, legendární materiály, zlaté hlavy.',
                  'Every quest also gives personal coins for the personal shop: transmutation stones, legendary materials, '
                  'gold heads.'),
                t('Splnené úlohy sa po 24 hodinách odovzdajú samé.', 'Splněné úkoly se po 24 hodinách odevzdají samy.',
                  'Completed quests turn themselves in after 24 hours.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Aliancia by mala dosiahnuť aspoň stupeň 12: legendárne formation choice chests a rozšírenia jednotiek o 50 tisíc inde F2P nezoženie.',
                  'Aliance by měla dosáhnout aspoň stupně 12: legendární formation choice chests a rozšíření jednotek o 50 tisíc jinde F2P neseženou.',
                  'The alliance should reach at least tier 12: F2P can’t get legendary formation choice chests '
                  'and 50,000-troop expansions anywhere else.'),
                t('Zberové úlohy (asi 180 bodov) sú pre F2P najľahšie body.', 'Sběrové úkoly (asi 180 bodů) jsou pro F2P nejsnazší body.',
                  'Gathering quests (about 180 points) are the easiest points for F2P.'),
                t('Úlohy na gemy spájaj s More Than Gems, tréningové s MGE alebo tréningom pred KvK.',
                  'Úkoly na gemy spojuj s More Than Gems, tréninkové s MGE nebo tréninkem před KvK.',
                  'Combine gem quests with More Than Gems, training quests with MGE or training before KvK.'),
                t('Na všetky osobné odmeny treba aspoň 800 osobných bodov.', 'Na všechny osobní odměny je potřeba aspoň 800 osobních bodů.',
                  'All personal rewards need at least 800 personal points.'),
                t('R4: málo hodnotné modré úlohy rýchlo odstráňte.', 'R4: málo hodnotné modré úkoly rychle odstraňte.',
                  'R4: remove low-value blue quests quickly.'),
                t('Legendárne formation choice chests si šetri, s Delta Formation II sa čaká event na legendárne armamenty.',
                  'Legendární formation choice chests si šetři, s Delta Formation II se čeká event na legendární armamenty.',
                  'Save your legendary formation choice chests, an event for legendary armaments is expected '
                  'with Delta Formation II.'),
            ]),
            ('sources', [('Sttuu: Alliance Mobilization rework (11/2025, YouTube)', 'https://www.youtube.com/watch?v=VV74DlACXl4'), ('Chisgule: Alliance Mobilization (11/2025, YouTube)', 'https://www.youtube.com/watch?v=1U94PtEv44k'), OMNIARCH_ROADMAP, APP_STORE]),
        ],
    },
    {
        'slug': 'wheel-of-fortune',
        'title': t('Wheel of Fortune', 'Wheel of Fortune', 'Wheel of Fortune'),
        'blocks': [
            ('p', t(
                'Trojdňové koleso za gemy s legendárnym commanderom. Kedy sa oplatí točiť, kde zastaviť a koľko to stojí.',
                'Třídenní kolo za gemy s legendárním commanderem. Kdy se vyplatí točit, kde zastavit a kolik to stojí.',
                'A three-day gem wheel with a legendary commander. When spinning pays off, where to stop and how much it costs.',
            )),
            ('note',),
            ('h2', t('Základy', 'Základy', 'Basics')),
            ('ul', [
                t('3 dni, jeden legendárny commander a míľniky na 10, 25, 45, 70 a 100 točení.',
                  '3 dny, jeden legendární commander a milníky na 10, 25, 45, 70 a 100 točení.',
                  '3 days, one legendary commander and milestones at 10, 25, 45, 70 and 100 spins.'),
                t('Prvé točenie je zadarmo, ďalšie za polovičnú cenu (asi 400 gemov). 10 točení stojí podľa zdrojov 4 400 až 5 600 gemov, 100 točení zhruba 69 000–70 400.',
                  'První točení je zdarma, další za poloviční cenu (asi 400 gemů). 10 točení stojí podle zdrojů 4 400 až 5 600 gemů, 100 točení zhruba 69 000–70 400.',
                  'The first spin is free, the next one at half price (about 400 gems). According to sources 10 spins cost '
                  '4,400 to 5,600 gems, 100 spins roughly 69,000–70,400.'),
                t('V septembri 2026 Lilith ohlásila úpravy eventu bez podrobností, ceny preto over v hre.',
                  'V září 2026 Lilith ohlásila úpravy eventu bez podrobností, ceny proto ověř ve hře.',
                  'In September 2026 Lilith announced changes to the event without details, so check the prices in game.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Toč, len ak commander posilní armádu, ktorú naozaj staviaš. Pomôžu návody o pároch commanderov.',
                  'Toč, jen pokud commander posílí armádu, kterou opravdu stavíš. Pomůžou návody o párech commanderů.',
                  'Spin only if the commander strengthens a march you are actually building. The commander pairing guides help.'),
                t('Cieľový míľnik si vyber vopred a nikdy neskonči medzi míľnikmi.',
                  'Cílový milník si vyber předem a nikdy neskonči mezi milníky.',
                  'Pick your target milestone in advance and never stop between milestones.'),
                t('Pre F2P majú najlepší pomer ceny a odmeny zľavnené prvé točenie a míľnik 10 točení s 5 istými soškami.',
                  'Pro F2P mají nejlepší poměr ceny a odměny zlevněné první točení a milník 10 točení s 5 jistými soškami.',
                  'For F2P the best value is the discounted first spin and the 10-spin milestone with 5 guaranteed sculptures.'),
                t('Toč každý deň, aby si využil dennú zľavu.', 'Toč každý den, abys využil denní slevu.',
                  'Spin every day to use the daily discount.'),
            ]),
            ('sources', [('Heaven Guardian: Wheel of Fortune (08/2026)', 'https://heaven-guardian.com/rise-of-kingdoms-wheel-of-fortune-guide/'), ('Rise of Kingdoms Guides: Wheel of Fortune', 'https://riseofkingdomsguides.com/wheel-of-fortune-guide-in-rise-of-kingdoms/'), APP_STORE]),
        ],
    },
    {
        'slug': 'ceroli-crisis',
        'title': t('Ceroli Crisis', 'Ceroli Crisis', 'Ceroli Crisis'),
        'blocks': [
            ('p', t(
                'Kooperatívny boss event pre päť hráčov každé dva týždne. Zloženie tímu, commanderi a čo kúpiť za mince.',
                'Kooperativní boss event pro pět hráčů každé dva týdny. Složení týmu, commandeři a co koupit za mince.',
                'A co-op boss event for five players every two weeks. Team composition, commanders and what to buy with coins.',
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Každé 2 týždne v druhej polovici cyklu MGE. Strieda sa 9 bossov, v jednom behu je ich 5.',
                  'Každé 2 týdny ve druhé polovině cyklu MGE. Střídá se 9 bossů, v jednom běhu je jich 5.',
                  'Every 2 weeks in the second half of the MGE cycle. 9 bosses rotate, 5 of them in one run.'),
                t('Obťažnosť Normal a Legend (Legend asi od 50 mil. sily a od Season 2).',
                  'Obtížnost Normal a Legend (Legend asi od 50 mil. síly a od Season 2).',
                  'Normal and Legend difficulty (Legend from about 50M power and from Season 2).'),
                t('Tímy po 5, sólo rad alebo pozvánky aj naprieč kráľovstvami. Sila bossov aj odmeny sa riadia tvojou silou.',
                  'Týmy po 5, sólo fronta nebo pozvánky i napříč královstvími. Síla bossů i odměny se řídí tvou silou.',
                  'Teams of 5, solo queue or invites, even across kingdoms. Boss strength and rewards scale with your power.'),
                t('Rátajú sa VIP, tituly, runy a téma mesta, vlastné buffy ani rozšírenia armády nie.',
                  'Počítají se VIP, tituly, runy a téma města, vlastní buffy ani rozšíření armády ne.',
                  'VIP, titles, runes and city theme count, your own buffs and army expansions don’t.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Na obťažnosti Legend vždy čítaj modifikátory. Napríklad zabitie pomocníkov pod bossom nechá jedovaté kaluže, ktoré bossa liečia.',
                  'Na obtížnosti Legend vždy čti modifikátory. Například zabití pomocníků pod bossem nechá jedovaté kaluže, které bosse léčí.',
                  'On Legend difficulty always read the modifiers. For example, killing the adds under the boss '
                  'leaves poison pools that heal the boss.'),
                t('V náhodnej skupine 2 tanky, 2 DPS a 1 liečiteľ, zohraté skupiny zvládnu aj 4–5 DPS.',
                  'V náhodné skupině 2 tanky, 2 DPS a 1 léčitel, sehrané skupiny zvládnou i 4–5 DPS.',
                  'In a random group 2 tanks, 2 DPS and 1 healer, coordinated groups can run even 4–5 DPS.'),
                t('Všetci majú v slote 3 núdzové liečenie, tanky berú taunt.', 'Všichni mají ve slotu 3 nouzové léčení, tanky berou taunt.',
                  'Everyone has an emergency heal in slot 3, tanks take taunt.'),
                t('Shajar al-Durr ako sekundárny dá obrovskú výdrž.', 'Shajar al-Durr jako sekundární dá obrovskou výdrž.',
                  'Shajar al-Durr as secondary gives huge sustain.'),
                t('Na jedného bossa jednocieľoví nukeri (Arthur + Hector, Sun Tzu, William Wallace, Aethelflaed, Nevsky), na viac bossov plošné armády v strede.',
                  'Na jednoho bosse jednocíloví nukeři (Arthur + Hector, Sun Tzu, William Wallace, Aethelflaed, Nevsky), na víc bossů plošné armády uprostřed.',
                  'Against one boss single-target nukers (Arthur + Hector, Sun Tzu, William Wallace, Aethelflaed, Nevsky), '
                  'against several bosses AoE marches in the middle.'),
            ]),
            ('h2', t('Obchod', 'Obchod', 'Shop')),
            ('ul', [
                t('Plný Legend beh dá asi 13 300 mincí, nevyužité sa prenášajú do ďalšieho kola.',
                  'Plný Legend běh dá asi 13 300 mincí, nevyužité se přenášejí do dalšího kola.',
                  'A full Legend run gives about 13,300 coins, unused ones carry over to the next round.'),
                t('Poradie nákupu: materiály a lacný teleport, sošky Keiry pre novších hráčov, speedupy a nakoniec tri bojové buffy po 1 000 mincí.',
                  'Pořadí nákupu: materiály a levný teleport, sošky Keiry pro novější hráče, speedupy a nakonec tři bojové buffy po 1 000 mincí.',
                  'Buying order: materials and the cheap teleport, Keira sculptures for newer players, speedups '
                  'and finally three combat buffs at 1,000 coins each.'),
                t('Truhly bossov môžu dať aj fragmenty blueprintov.', 'Truhly bossů mohou dát i fragmenty blueprintů.',
                  'Boss chests can also give blueprint fragments.'),
            ]),
            ('sources', [('Sttuu: Ceroli Crisis complete guide (03/2026, YouTube)', 'https://www.youtube.com/watch?v=J1wba64KXpQ')]),
        ],
    },
    {
        'slug': 'champions-of-olympia',
        'title': t('Champions of Olympia', 'Champions of Olympia', 'Champions of Olympia'),
        'blocks': [
            ('p', t(
                'Týždenný 5v5 event, v ktorom sú všetci commanderi plne vyskillovaní. Rozhoduje zostava a súhra, nie peňaženka.',
                'Týdenní 5v5 event, ve kterém jsou všichni commandeři plně vyskillovaní. Rozhoduje sestava a souhra, ne peněženka.',
                'A weekly 5v5 event where every commander is fully skilled. Lineup and teamwork decide, not your wallet.',
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Každý týždeň asi 2 dni, neranked aj ranked režim. Ranked má tri denné okná, sezóna trvá asi 2 mesiace.',
                  'Každý týden asi 2 dny, neranked i ranked režim. Ranked má tři denní okna, sezóna trvá asi 2 měsíce.',
                  'About 2 days every week, unranked and ranked modes. Ranked has three daily windows, '
                  'a season lasts about 2 months.'),
                t('Balanced mode: commanderi hrajú ako plne vyskillovaní a výbavu, armamenty aj talenty si volíš voľne.',
                  'Balanced mode: commandeři hrají jako plně vyskillovaní a výbavu, armamenty i talenty si volíš volně.',
                  'Balanced mode: commanders play as fully skilled and you pick equipment, armaments and talents freely.'),
                t('Odmeny: asi 2 zlaté hlavy z neranked úloh, hviezdne truhly do 54 hviezd (prvé 3 výhry denne +1 hviezda) a gemy za umiestnenie na konci sezóny.',
                  'Odměny: asi 2 zlaté hlavy z neranked úkolů, hvězdné truhly do 54 hvězd (první 3 výhry denně +1 hvězda) a gemy za umístění na konci sezóny.',
                  'Rewards: about 2 gold heads from unranked quests, star chests up to 54 stars (first 3 wins a day +1 star) '
                  'and gems for your end-of-season rank.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Priprav si presety a každému commanderovi daj talenty, výbavu aj armamenty. Prázdne presety sa v boji rozpadnú.',
                  'Připrav si presety a každému commanderovi dej talenty, výbavu i armamenty. Prázdné presety se v boji rozpadnou.',
                  'Prepare presets and give every commander talents, equipment and armaments. Empty presets fall apart in battle.'),
                t('Sústreď sa na ciele. Na mape s vlajkami vyhráva držanie 3 vlajok, nenaháňaj nepriateľa do jeho spawnu.',
                  'Soustřeď se na cíle. Na mapě s vlajkami vyhrává držení 3 vlajek, nenaháněj nepřítele do jeho spawnu.',
                  "Play the objectives. On the flag map holding 3 flags wins, don't chase the enemy into their spawn."),
                t('Ultimátky typov jednotiek: jazda (Iron Hoofs) na lukostrelcov, pechota (Boots on the Ground) na jazdu, lukostrelci (Range Mastery) na pechotu. Leadership (Shock and Awe) umlčí nepriateľov.',
                  'Ultimátky typů jednotek: jízda (Iron Hoofs) na lučištníky, pěchota (Boots on the Ground) na jízdu, lučištníci (Range Mastery) na pěchotu. Leadership (Shock and Awe) umlčí nepřátele.',
                  'Troop type ultimates: cavalry (Iron Hoofs) against archers, infantry (Boots on the Ground) against cavalry, '
                  'archers (Range Mastery) against infantry. Leadership (Shock and Awe) silences enemies.'),
                t('Nikdy nebuď AFK, inak prídeš o reputáciu.', 'Nikdy nebuď AFK, jinak přijdeš o reputaci.',
                  'Never go AFK, or you lose reputation.'),
            ]),
            ('h2', t('Zostavy (január 2026)', 'Sestavy (leden 2026)', 'Lineups (January 2026)')),
            ('table', ['kind', 'lineup'], [
                {'kind': t('Jazda', 'Jízda', 'Cavalry'), 'lineup': 'Achilles + Gang Gamchan · Arthur + David IV / Hector'},
                {'kind': 'Leadership', 'lineup': 'Qin Shi Huang + Shajar al-Durr · Arthur + Achilles'},
                {'kind': t('Pechota', 'Pěchota', 'Infantry'), 'lineup': 'Ragnar + Philip II · Scipio + Mehmed'},
                {'kind': t('Lukostrelci', 'Lučištníci', 'Archers'), 'lineup': 'Qin Shi Huang + Shajar al-Durr · Zhuge Liang + Hermann · Ashurbanipal + Yi Seong-Gye'},
            ]),
            ('sources', [('Sttuu: Champions of Olympia full guide (01/2026, YouTube)', 'https://www.youtube.com/watch?v=JTJ5_YXZJS4')]),
        ],
    },
    {
        'slug': 'sunset-canyon',
        'title': t('Sunset Canyon', 'Sunset Canyon', 'Sunset Canyon'),
        'blocks': [
            ('p', t(
                'Asynchrónne súboje piatich armád s týždennými sezónami. Aktuálna meta stojí na leadership armáde Philip II + Shajar al-Durr.',
                'Asynchronní souboje pěti armád s týdenními sezónami. Aktuální meta stojí na leadership armádě Philip II + Shajar al-Durr.',
                'Asynchronous battles of five marches with weekly seasons. The current meta is built around '
                'the Philip II + Shajar al-Durr leadership march.',
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Obranu nastavuješ bez znalosti útočníka, útočník tvoju zostavu vidí.',
                  'Obranu nastavuješ bez znalosti útočníka, útočník tvou sestavu vidí.',
                  'You set your defense without knowing the attacker, the attacker sees your lineup.'),
                t('Sezóna trvá 7 dní, 5 pokusov denne je zadarmo, ďalšie za lístky. Výhra pridáva rating, prehra uberá.',
                  'Sezóna trvá 7 dní, 5 pokusů denně je zdarma, další za lístky. Výhra přidává rating, prohra ubírá.',
                  'A season lasts 7 days, 5 attempts a day are free, more cost tickets. A win adds rating, a loss takes it away.'),
                t('Denné odmeny, odmeny za umiestnenie a mince do Canyon Shopu (od augusta 2026 aj fragmenty blueprintu Timeless Amber).',
                  'Denní odměny, odměny za umístění a mince do Canyon Shopu (od srpna 2026 i fragmenty blueprintu Timeless Amber).',
                  'Daily rewards, rank rewards and coins for the Canyon Shop (since August 2026 also Timeless Amber '
                  'blueprint fragments).'),
            ]),
            ('h2', t('Meta 2026', 'Meta 2026', 'Meta 2026')),
            ('ul', [
                t('<strong>Jadro:</strong> leadership armáda Philip II + Shajar al-Durr so silnými buffmi a liečením. AllClash radí Shajar medzi najlepších commanderov pre Canyon.',
                  '<strong>Jádro:</strong> leadership armáda Philip II + Shajar al-Durr se silnými buffy a léčením. AllClash řadí Shajar mezi nejlepší commandery pro Canyon.',
                  '<strong>Core:</strong> the Philip II + Shajar al-Durr leadership march with strong buffs and healing. '
                  'AllClash ranks Shajar among the best commanders for Canyon.'),
                t('<strong>Poškodenie:</strong> lukostrelci Qin Shi Huang + Zhuge Liang a jazda vedená Achillom alebo Gang Gamchanom.',
                  '<strong>Poškození:</strong> lučištníci Qin Shi Huang + Zhuge Liang a jízda vedená Achillem nebo Gang Gamchanem.',
                  '<strong>Damage:</strong> Qin Shi Huang + Zhuge Liang archers and cavalry led by Achilles or Gang Gamchan.'),
                t('<strong>Bočná línia:</strong> Arthur + Hector. V obrane sa osvedčil Huo Qubing + Arthur.',
                  '<strong>Boční linie:</strong> Arthur + Hector. V obraně se osvědčil Huo Qubing + Arthur.',
                  '<strong>Flank:</strong> Arthur + Hector. On defense Huo Qubing + Arthur has proven itself.'),
                t('<strong>Ďalšie možnosti:</strong> Sun Tzu + Constantine alebo dvojitý leadership (Trajan + Mulan, Trajan + Constantine).',
                  '<strong>Další možnosti:</strong> Sun Tzu + Constantine nebo dvojitý leadership (Trajan + Mulan, Trajan + Constantine).',
                  '<strong>Other options:</strong> Sun Tzu + Constantine or double leadership (Trajan + Mulan, Trajan + Constantine).'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Pri 5 armádach 2–3 tanky vpredu a plošné poškodenie v strede.', 'U 5 armád 2–3 tanky vpředu a plošné poškození uprostřed.',
                  'With 5 marches, 2–3 tanks in front and AoE damage in the middle.'),
                t('Otočenie zostavy (hore alebo dole) mení, koho zasiahnu plošné skilly. Proti konkrétnej obrane skús obe.',
                  'Otočení sestavy (nahoru nebo dolů) mění, koho zasáhnou plošné skilly. Proti konkrétní obraně zkus obě.',
                  'Flipping the lineup (up or down) changes who the AoE skills hit. Against a specific defense, try both.'),
                t('Keď vyprší čas, vyhráva strana s viac jednotkami. Odolná bočná armáda vie vyhrať záverečný súboj jeden na jedného.',
                  'Když vyprší čas, vyhrává strana s více jednotkami. Odolná boční armáda umí vyhrát závěrečný souboj jeden na jednoho.',
                  'When time runs out, the side with more troops wins. A tanky flank march can win the final one-on-one.'),
                t('Extra lístky si nechaj na posledný deň sezóny.', 'Extra lístky si nech na poslední den sezóny.',
                  'Save extra tickets for the last day of the season.'),
                t('Staré rady o rovnakých T3 jednotkách a epických commanderoch už neplatia, rozhoduje výbava aj armamenty.',
                  'Staré rady o stejných T3 jednotkách a epických commanderech už neplatí, rozhoduje výbava i armamenty.',
                  'Old advice about identical T3 troops and epic commanders no longer applies, equipment and armaments decide.'),
            ]),
            ('sources', [('Chisgule: Sunset Canyon meta review (06/2026, YouTube)', 'https://www.youtube.com/watch?v=kigArL0ftwQ'), AC_TIERS, APP_STORE]),
        ],
    },
    {
        'slug': 'golden-kingdom',
        'title': t('Golden Kingdom', 'Golden Kingdom', 'Golden Kingdom'),
        'blocks': [
            ('p', t(
                'Sólo PvE dobrodružstvo po poschodiach s materiálmi a speedupmi za odmenu. Nestojí nič, tak ho nevynechávaj.',
                'Sólo PvE dobrodružství po patrech s materiály a speedupy za odměnu. Nestojí nic, tak ho nevynechávej.',
                "A solo floor-by-floor PvE adventure with materials and speedups as rewards. It costs nothing, so don't skip it.",
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Niekoľkokrát mesačne. Beh z roku 2025 mal 16 poschodí a finálneho bossa (staršie návody uvádzajú 20).',
                  'Několikrát měsíčně. Běh z roku 2025 měl 16 pater a finálního bosse (starší návody uvádějí 20).',
                  'Several times a month. The 2025 run had 16 floors and a final boss (older guides say 20).'),
                t('Ak nezískaš všetky truhly (100 %), ďalší pokus máš až v ďalšom behu. Beh trvá 20 až 40 minút.',
                  'Pokud nezískáš všechny truhly (100 %), další pokus máš až v dalším běhu. Běh trvá 20 až 40 minut.',
                  "If you don't get all the chests (100%), your next attempt is only in the next run. "
                  'A run takes 20 to 40 minutes.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Poschodia 1–8 vyčisti celé kvôli požehnaniam a zlatu, potom hľadaj len náčelníka a chatu liečiteľa, ktorá je na každom poschodí.',
                  'Patra 1–8 vyčisti celá kvůli požehnáním a zlatu, pak hledej jen náčelníka a chatu léčitele, která je na každém patře.',
                  'Clear floors 1–8 fully for blessings and gold, then look only for the chieftain and the healer’s hut, '
                  'which is on every floor.'),
                t('Najlepšie požehnania: Conqueror (pochod navyše) a Influential Leader (kapacita jednotiek).',
                  'Nejlepší požehnání: Conqueror (pochod navíc) a Influential Leader (kapacita jednotek).',
                  'Best blessings: Conqueror (an extra march) and Influential Leader (troop capacity).'),
                t('V obchode vždy kúp Bolt, Armor si nechaj na finálneho bossa.', 'V obchodě vždy kup Bolt, Armor si nech na finálního bosse.',
                  'Always buy Bolt in the shop, keep Armor for the final boss.'),
                t('Relikvie nemíňaj na prvých náčelníkov.', 'Relikvie neutrácej za první náčelníky.',
                  "Don't spend relics on the first chieftains."),
                t('Vpredu tanky (Trajan + Mulan, Trajan + Shajar al-Durr, mladšie účty Richard + Charles Martel), za nimi DPS a podporný commander ako 6. pochod.',
                  'Vpředu tanky (Trajan + Mulan, Trajan + Shajar al-Durr, mladší účty Richard + Charles Martel), za nimi DPS a podpůrný commander jako 6. pochod.',
                  'Tanks in front (Trajan + Mulan, Trajan + Shajar al-Durr, younger accounts Richard + Charles Martel), '
                  'DPS behind them and a support commander as the 6th march.'),
            ]),
            ('sources', [('ROK with Cao: Golden Kingdom (12/2025, YouTube)', 'https://www.youtube.com/watch?v=WUtdBXxlTwE'), ('Omniarch: Golden Kingdom (01/2025, YouTube)', 'https://www.youtube.com/watch?v=MEy_VR1lgc4')]),
        ],
    },
    {
        'slug': 'zenith-of-power',
        'title': t('Zenith of Power', 'Zenith of Power', 'Zenith of Power'),
        'blocks': [
            ('p', t(
                'Súťaž v náraste sily medzi zhruba ôsmimi kráľovstvami každé 3–4 mesiace. Hlavne pre veľké účty, ostatní ťažia z aliančných truhiel.',
                'Soutěž v nárůstu síly mezi zhruba osmi královstvími každé 3–4 měsíce. Hlavně pro velké účty, ostatní těží z aliančních truhel.',
                'A power growth contest between roughly eight kingdoms every 3–4 months. Mainly for big accounts, '
                'everyone else profits from the alliance chests.',
            )),
            ('note',),
            ('h2', t('Ako funguje', 'Jak funguje', 'How it works')),
            ('ul', [
                t('Každé 3–4 mesiace, doteraz v decembri 2025, februári až marci 2026, júni 2026 a septembri 2026. Od 27. decembra 2026 je na rade téma s 20 % zdravím jazdy.',
                  'Každé 3–4 měsíce, dosud v prosinci 2025, únoru až březnu 2026, červnu 2026 a září 2026. Od 27. prosince 2026 je na řadě téma s 20 % zdravím jízdy.',
                  'Every 3–4 months, so far in December 2025, February to March 2026, June 2026 and September 2026. '
                  'From 27 December 2026 the theme with 20% cavalry health is up.'),
                t('Za každých 5 mil. sily dostaneš odznak. Za 60 mil. sily (12 odznakov) kúpiš hlavnú tému mesta bez ohľadu na umiestnenie, téma pre jeden typ jednotiek stojí 8 odznakov (40 mil.).',
                  'Za každých 5 mil. síly dostaneš odznak. Za 60 mil. síly (12 odznaků) koupíš hlavní téma města bez ohledu na umístění, téma pro jeden typ jednotek stojí 8 odznaků (40 mil.).',
                  'You get a badge for every 5M power. With 60M power (12 badges) you buy the main city theme '
                  'regardless of rank, a theme for one troop type costs 8 badges (40M).'),
                t('Top 10 získa tému natrvalo, top 3 aj animovaný avatar, nižšie miesta v top 100 dočasné verzie. Nevyužité odznaky sa menia na Faded badges na klasické témy.',
                  'Top 10 získá téma natrvalo, top 3 i animovaný avatar, nižší místa v top 100 dočasné verze. Nevyužité odznaky se mění na Faded badges na klasická témata.',
                  'The top 10 get the theme permanently, the top 3 also an animated avatar, lower places in the top 100 '
                  'temporary versions. Unused badges turn into Faded badges for classic themes.'),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Tlač len ak dosiahneš 60 mil. alebo si istý top 10. Inak ti po veľkom pushi ostane len 30-dňová téma.',
                  'Tlač jen pokud dosáhneš 60 mil. nebo si jsi jistý top 10. Jinak ti po velkém pushi zůstane jen 30denní téma.',
                  "Push only if you'll reach 60M or you're sure of the top 10. Otherwise a big push leaves you "
                  'with just a 30-day theme.'),
                t('Maximalizuj rýchlosť tréningu: výskum, VIP, svätyne, kráľovský titul a buff, prípadne zmena civilizácie. Prvé zabitie guardiana denne dá počas Zenithu istú 15-percentnú runu na tréning.',
                  'Maximalizuj rychlost tréninku: výzkum, VIP, svatyně, královský titul a buff, případně změna civilizace. První zabití guardiana denně dá během Zenithu jistou 15% runu na trénink.',
                  'Max out training speed: research, VIP, shrines, the kingdom title and buff, or a civilization change. '
                  'During Zenith the first guardian kill each day gives a guaranteed 15% training rune.'),
                t('Počítaj vopred: zhruba 2 000 dní speedupov pri 95 % rýchlosti tréningu dá len asi 28 mil. sily.',
                  'Počítej předem: zhruba 2 000 dní speedupů při 95% rychlosti tréninku dá jen asi 28 mil. síly.',
                  'Do the math first: roughly 2,000 days of speedups at 95% training speed give only about 28M power.'),
                t('Ak netlačíš, nezabudni na aliančné zlaté truhly, ktoré generujú tí, čo tlačia.',
                  'Pokud netlačíš, nezapomeň na alianční zlaté truhly, které generují ti, kdo tlačí.',
                  "If you're not pushing, don't forget the alliance gold chests generated by those who are."),
            ]),
            ('sources', [('Sttuu: Should you go for Zenith? (08/2026, YouTube)', 'https://www.youtube.com/watch?v=z17HoiQReTM'), ('Maffu: Zenith changes (09/2025, YouTube)', 'https://www.youtube.com/watch?v=M9xH8CiyO3M'), ('ROK with Cao: Should you push the cavalry Zenith? (12/2026, YouTube)', 'https://www.youtube.com/watch?v=DAKSCQxr7jQ'), APP_STORE]),
        ],
    },
    {
        'slug': 'nove-eventy-2025-2026',
        'title': t('Nové eventy 2025–2026', 'Nové eventy 2025–2026', 'New events 2025–2026'),
        'blocks': [
            ('p', t(
                'Clash of Divine Isles, Radiant Rivalry, Dark Fortress Raid a Supreme Strife: čo sú zač a ako v nich bodovať.',
                'Clash of Divine Isles, Radiant Rivalry, Dark Fortress Raid a Supreme Strife: co jsou zač a jak v nich bodovat.',
                'Clash of Divine Isles, Radiant Rivalry, Dark Fortress Raid and Supreme Strife: what they are '
                'and how to score in them.',
            )),
            ('note',),
            ('h2', 'Clash of Divine Isles'),
            ('ul', [
                t('Zhruba týždeň: príprava (stavba strážcov sôch), invázia so striedaním bojových okien a oddychu, vyhodnotenie. 3–4 kráľovstvá z rovnakej sezóny, City Hall 21+.',
                  'Zhruba týden: příprava (stavba strážců soch), invaze se střídáním bojových oken a odpočinku, vyhodnocení. 3–4 království ze stejné sezóny, City Hall 21+.',
                  'Roughly a week: preparation (building statue guardians), the invasion with alternating battle windows '
                  'and rest, results. 3–4 kingdoms from the same season, City Hall 21+.'),
                t('2 invázie denne po 10 minútach (porážaním nepriateľov sa dajú predĺžiť až na 15). V tíme do 5 hráčov bodujú členovia 120 %, kapitán 130 %, sólo hráč 100 %.',
                  '2 invaze denně po 10 minutách (porážením nepřátel se dají prodloužit až na 15). V týmu do 5 hráčů bodují členové 120 %, kapitán 130 %, sólo hráč 100 %.',
                  '2 invasions a day of 10 minutes each (defeating enemies can extend them up to 15). In a team of up to '
                  '5 players members score 120%, the captain 130%, a solo player 100%.'),
                t('Bránenie je neobmedzené, 15 minút na vstup a 30 minút cooldown. Buff sa riadi výbavou a armamentmi, runy, tituly ani kráľovské buffy neplatia.',
                  'Bránění je neomezené, 15 minut na vstup a 30 minut cooldown. Buff se řídí výbavou a armamenty, runy, tituly ani královské buffy neplatí.',
                  'Defending is unlimited, 15 minutes per entry and a 30-minute cooldown. The buff depends on equipment '
                  'and armaments, runes, titles and kingdom buffs don’t apply.'),
                t('Od júna 2026 sa do bodov kráľovstva ráta len najlepšia denná invázia každého hráča.',
                  'Od června 2026 se do bodů království počítá jen nejlepší denní invaze každého hráče.',
                  'Since June 2026 only each player’s best daily invasion counts toward kingdom points.'),
                t('Tipy: teleportuj namiesto pochodu, najprv zabi strážcov sochy, najviac bodov dajú sochy a elitné jednotky, brániť choď počas bojových okien.',
                  'Tipy: teleportuj místo pochodu, nejdřív zabij strážce sochy, nejvíc bodů dají sochy a elitní jednotky, bránit jdi během bojových oken.',
                  'Tips: teleport instead of marching, kill the statue guardians first, statues and elite units give '
                  'the most points, go defend during battle windows.'),
            ]),
            ('h2', 'Radiant Rivalry'),
            ('p', t(
                'Dve susedné kráľovstvá plnia denné prípravné úlohy a víťaz dňa získa bod. Celkový víťaz sa teleportuje k porazenému a bojuje o jeho Radiant Spire, rozhoduje teda pravidelná denná účasť. Od júla 2026 beží v testovacích kráľovstvách, v septembri bol ohlásený pre ostatné.',
                'Dvě sousední království plní denní přípravné úkoly a vítěz dne získá bod. Celkový vítěz se teleportuje k poraženému a bojuje o jeho Radiant Spire, rozhoduje tedy pravidelná denní účast. Od července 2026 běží v testovacích královstvích, v září byl ohlášen pro ostatní.',
                'Two neighboring kingdoms complete daily preparation quests and the winner of the day gets a point. '
                'The overall winner teleports to the loser and fights for its Radiant Spire, so regular daily participation '
                'decides. It has been running in test kingdoms since July 2026 and was announced for the rest in September.',
            )),
            ('h2', 'Dark Fortress Raid'),
            ('ul', [
                t('Aliančný event od septembra 2025. Členovia zabíjajú barbarov za raid mince a darujú ich na násobič poškodenia, nedarované mince sa menia na osobné body.',
                  'Alianční event od září 2025. Členové zabíjejí barbary za raid mince a darují je na násobič poškození, nedarované mince se mění na osobní body.',
                  'An alliance event since September 2025. Members kill barbarians for raid coins and donate them '
                  'to raise the damage multiplier, coins not donated turn into personal points.'),
                t('Officeri naplánujú pevnosť a vyberú jej slabinu. Slabinu zvoľte podľa typu jednotiek vašich najlepších rally.',
                  'Officeři naplánují pevnost a vyberou její slabinu. Slabinu zvolte podle typu jednotek vašich nejlepších rally.',
                  'Officers schedule the fortress and pick its weakness. Choose the weakness by the troop type '
                  'of your best rallies.'),
                t('Až 8 rally naraz v 15-minútovom okne, každý hráč sa zúčastní len raz. Rally držte plné.',
                  'Až 8 rally najednou v 15minutovém okně, každý hráč se zúčastní jen jednou. Rally držte plné.',
                  'Up to 8 rallies at once in a 15-minute window, each player joins only once. Keep rallies full.'),
            ]),
            ('h2', 'Supreme Strife'),
            ('p', t(
                'Turnaj z leta 2025 pre hráčov v Season of Conquest (City Hall 25), ktorí tvoria dočasné pakty naprieč kráľovstvami: štyri soboty po 4 hodiny. Všetci majú maximálny crystal tech aj Past Glory a väčšina strát sa na konci obnoví. V roku 2026 zatiaľ nepotvrdený.',
                'Turnaj z léta 2025 pro hráče v Season of Conquest (City Hall 25), kteří tvoří dočasné pakty napříč královstvími: čtyři soboty po 4 hodinách. Všichni mají maximální crystal tech i Past Glory a většina ztrát se na konci obnoví. V roce 2026 zatím nepotvrzen.',
                'A summer 2025 tournament for Season of Conquest players (City Hall 25) who form temporary pacts '
                'across kingdoms: four Saturdays of 4 hours each. Everyone has maxed crystal tech and Past Glory, '
                'and most losses are restored at the end. Not confirmed for 2026 yet.',
            )),
            ('sources', [('Chisgule: Clash of Divine Isles (04/2026, YouTube)', 'https://www.youtube.com/watch?v=ONA_DbDN2KA'), ('Shappy: Clash of Divine Isles (05/2026, YouTube)', 'https://www.youtube.com/watch?v=TRg-fGfUQ4o'), ('Pethris Prime: Dark Fortress Raid (08/2025, YouTube)', 'https://www.youtube.com/watch?v=kSgBXdi3F5w'), ('Chisgule: Supreme Strife (07/2025, YouTube)', 'https://www.youtube.com/watch?v=CL8_EeO-uF8'), APP_STORE]),
        ],
    },
]
