"""Commander pairing guides (category Commanderi). Kept up to date by the monthly meta update.

Write every text yourself in SK and CZ – facts from the sources listed in each guide, never copied prose.
Field, garrison and rally pairs follow the YouTube creator WarDaddyChadski (Gether, 9. 10. 2026): his dated guides,
read as transcripts (tools/youtube/transcripts.py); Sttuu's and Chisgule Gaming's videos and the meta-rok.com tier
list may back them up (Gether 17. 11. and 19. 12. 2026). Siege (engineering) pairs follow Mr Siege (@MrSiegeOfficial,
Gether 11. 10. 2026). Websites stay the source for PvE, F2P, gathering and talent trees.
"""

from .render import t

CATEGORY = 'commanderi'
# year-month of the last check against current sources – shown as "Stav k októbru 2026" in every guide
VERIFIED = '2026-10'
NOTE = t('Meta sa mení s každou fázou KvK aj s novými commandermi.', 'Meta se mění s každou fází KvK i s novými commandery.',
         'The meta shifts with every KvK phase and with new commanders.')

CAV = t('jazda', 'jízda', 'cavalry')
INF = t('pechota', 'pěchota', 'infantry')
ARCH = t('lukostrelci', 'lučištníci', 'archers')

AC_PAIRS = ('AllClash: Best Commander Pairings (08/2026)', 'https://www.allclash.com/best-commander-pairings-defense-rally-open-field-canyon-barbarians/')
AC_TIERS = ('AllClash: Commander Tier List (09/2026)', 'https://www.allclash.com/best-commanders-tier-list-in-rise-of-kingdoms-with-talents/')
LD_PAIRS = ('LDShop: Best Commander Pairings (08/2026)', 'https://www.ldshop.gg/blog/rise-of-kingdoms/best-commander-pairings.html')
RKG_PAIRS = ('Rise of Kingdoms Guides: Commander Pairings', 'https://riseofkingdomsguides.com/guides/commander-pairings/')


def chadski(title, video):
    return (f'WarDaddyChadski: {title}', f'https://www.youtube.com/watch?v={video}')


# trade %, report counts and tiers he quotes come from RoKBattles and the InfoCat tier list
CH_CAV = chadski('New Cavalry Guide (10/2026)', 'xWsT2Rvah3c')
CH_MARSHAL = chadski('Marshal’s Rage Is Crushing It In The Field (10/2026)', 'y856Fl0wdM0')
CH_IVAN = chadski('Ivan Guide (09/2026)', '17Lliq80gyY')
CH_LINEUPS = chadski('Meta Field March Line Ups (09/2026)', 'ygzfMwMHMbc')
# Huo Qubing (CrazyFox 3. 11. 2026: "Huo Qubing tam chýba" in "Čo môžem postaviť")
CH_HUO = chadski('New Cavalry March Guide (07/2026)', 'YuA9rKiOa44')
CH_CIV = chadski('Best Civilization and Special Units (09/2026)', 'WNavNKTcjNs')
CH_CANYON = chadski('Ultimate Canyon Guide (09/2026)', 'xH9eotRk-oU')
CH_RALLY = chadski('New Cavalry Rally Cooks: Marshal Is A Beast (09/2026)', 'XbjoUTC7gl0')
CH_MARSHAL_RALLY = chadski('William Marshal Will Slay: Cavalry Rally Is Back (08/2026)', 'V162nzgycf0')
CH_INF = chadski('Infantry Smashes: March Guide (07/2026)', 'DhzkpvsGZys')
CH_INF_NEXT = chadski('Next Infantry Commander and The Future Of Infantry (09/2026)', '4oKImx5E1Zk')
CH_LEADERSHIP = chadski('Leadership Commanders and Equipment In 2026 (09/2026)', 'qEbVnm5tKec')
CH_INVEST = chadski('Best Commanders To Invest In (08/2026)', 'aSqsOL2RwN8')
CH_KP = chadski('In-Depth Analysis Of Meta Commanders (07/2026)', 'KsezGgjId_c')
CH_ARCH = chadski('The End Of Zhuge: Archer Guide (07/2026)', 'ycX5S_GcRmw')
CH_ARCH_NEXT = chadski('Next Generation Archers (09/2026)', 'OCxCxzKX_hg')
CH_GARRISON = chadski('Meta Garrison Guide (08/2026)', 'mkh_eDDCY3I')
CH_SWARM = chadski('Swarm Meta Punishes (09/2026)', 'bur8GUukxQc')
CH_FIELD = chadski('Ultimate Field March Guide: Best Line Ups (05/2026)', 'WYAjXB0PjDc')
CH_INVEST_MAY = chadski('Commander Investment Tier List: Field Commanders (05/2026)', '7gihZTP8WsA')
CH_CITY = chadski('City Garrison Guide (01/2026)', 'V9E77itNiPY')
CH_TRAP = chadski('I Got Swarmed! Can The Trap City Hold Up? (09/2026)', 'tpKYvffPZw8')
CH_WEDGE = chadski('God Tier Rally and Garrison: Wedge 2.0 Is Broken (04/2026)', '4uNR257mZS8')
CH_SHAPUR = chadski('Shapur Testing Results (07/2025)', 'mDX9tokh7m4')
# the new infantry commanders Yi To and Selim I (Gether 17. 11. 2026); captions call Yi To "Edo"/"Ido"/"Eto"
CH_YI_TO_TEST = chadski('Yi Do Results: He’s Good, But Worth A Must-Max? (11/2026)', 'F2zaGExDnBQ')
CH_YI_TO = chadski('Yi To is Broken! Best Pairings, Inscriptions (10/2026)', '84ipsXi36zY')
CH_SELIM = chadski('Selim: Is New Infantry Garrison Good? (10/2026)', 'AI1_NoYMBGM')
CH_INF_GARRISON = chadski('Complete Change To How We Run Infantry Garrison (11/2026)', 'j6cGyUv7RcM')
# Sttuu's first look at both (Gether 17. 11. 2026: "kľudne použi video od Sttuu"); captions call Yi To "Yito"
ST_YI_TO_SELIM = ('Sttuu: Yi To and Selim I Revealed – Skills, Pairings, First Impressions (10/2026)', 'https://www.youtube.com/watch?v=tITwvM1GymM')
# Julius Caesar Prime and Cleopatra Prime, released 14. 12. 2026 (Gether 19. 12. 2026: "pridaj ich do všetkých výberov");
# captions call Caesar "JC", Cleopatra "Cleo", Qin Shi Huang "Chin" and Yi To "Aethel"
CH_CLEO_CAESAR = chadski('Testing Results: Cleo and Caesar Break The Meta (12/2026)', 'zHNfYdAN8JI')
CH_CAESAR_KVK = chadski('Is Caesar This Good? Initial KvK Reports (12/2026)', 'NuFfBDD03EM')
CH_CLEO_KVK = chadski('Cleopatra Already Cooks: First-Look KvK Results (12/2026)', 'xKgp2uxZnGY')
CH_INVEST_DEC = chadski('Commander Investment Tier List (12/2026)', 'QdCFECMOlMk')
CG_FIELD = ('Chisgule Gaming: Best Open Field Marches and Talents – Cleo and Caesar Prime (12/2026)', 'https://www.youtube.com/watch?v=o31x3bgfTyw')
MR_FIELD = ('meta-rok: Field Tier List (12/2026)', 'https://meta-rok.com/tierlist/field/')


def mr_siege(title, video):
    return (f'Mr Siege: {title}', f'https://www.youtube.com/watch?v={video}')


# siege (engineering) marches: the YouTube creator Mr Siege (Gether, 11. 10. 2026)
MS_NOOBS = mr_siege('Engineering For Noobs 2026: Build Your First Siege March (09/2026)', 'vXhKxwAWdms')
MS_TIERS = mr_siege('The New 2026 Siege Tier List (07/2026)', 'RI72lN9KqcA')
MS_ELIZABETH = mr_siege('Elizabeth Exceeded Expectations: Best Pairings (06/2026)', 'I6WCc0Tpz8A')


# Commanders the guides name (with a portrait) without a pair in GUIDES below, on purpose – the pair finder on /guides
# and "Čo môžem postaviť" do not list them. A commander a guide names must be in a pair table here (from a dated
# source) or in this set with the reason and the guide (test MentionCoverageTests; a stale entry fails it too).
MENTION_ONLY = frozenset(
    {
        # reset-commandera: whom to reset or keep in the commander reset event, not a field pair (Chisgule 12/2026)
        'Amanitore',
        'Constantine I',
        'Dido',
        'Harald Sigurdsson',
        'Jadwiga',
        'Jan Žižka',
        'Lu Bu',
        'Moctezuma I',
        'Ramesses II',
        'Theodora',
        'Archimedes',  # pary-pre-siege: a tip (worth it only with 4–5 siege marches), the sources give him no pair
        'Cheok Jun-gyeong',  # priprava-na-kvk: KvK report pair with Pyrrhus, who has no portrait and no pair source
        'Trajan',  # sunset-canyon, golden-kingdom: leadership tank of these events only, not a field pair
        'William Wallace',  # ceroli-crisis: single-target boss nuker of that event, named without a partner
    }
)

OPEN_FIELD = ['primary', 'secondary', 'why', 'talents']
WITH_TROOPS = ['primary', 'secondary', 'troops', 'why']

GUIDES = [
    {
        'slug': 'ako-skladat-pary-commanderov',
        'verified': '2026-12',
        'title': t('Ako skladať páry commanderov', 'Jak skládat páry commanderů', 'How to build commander pairs'),
        'blocks': [
            ('p', t(
                'Primárny commander dáva armáde talenty, výbavu aj kapacitu jednotiek, sekundárny prispieva skillmi. '
                'Pravidlá, podľa ktorých sa oplatí páry skladať a investovať do nich.',
                'Primární commander dává armádě talenty, výbavu i kapacitu jednotek, sekundární přispívá skilly. '
                'Pravidla, podle kterých se vyplatí páry skládat a investovat do nich.',
                'The primary commander gives the march its talents, equipment and troop capacity, the secondary adds skills. '
                'The rules for building pairs and investing in them.',
            )),
            ('note',),
            ('h2', t('Rýchly prehľad', 'Rychlý přehled', 'Quick overview')),
            ('pairs', ['troops', 'primary', 'secondary'], [
                {'troops': t('Jazda – pole', 'Jízda – pole', 'Cavalry – field'), 'primary': 'Ivan IV', 'secondary': 'Achilles'},
                {'troops': t('Jazda – pole, alternatíva', 'Jízda – pole, alternativa', 'Cavalry – field, alternative'), 'primary': 'Arthur Pendragon', 'secondary': 'Ivan IV'},
                {'troops': t('Jazda – druhá armáda', 'Jízda – druhá armáda', 'Cavalry – second march'), 'primary': 'Achilles', 'secondary': 'Julius Caesar Prime'},
                {'troops': t('Pechota – pole', 'Pěchota – pole', 'Infantry – field'), 'primary': 'Sun Tzu Prime', 'secondary': 'Yi To'},
                {'troops': t('Lukostrelci – pole', 'Lučištníci – pole', 'Archers – field'), 'primary': 'Qin Shi Huang', 'secondary': 'Cleopatra Prime'},
                {'troops': t('Garrison', 'Garrison', 'Garrison'), 'primary': 'Tokugawa Ieyasu', 'secondary': 'Gorgo'},
                {'troops': t('Rally', 'Rally', 'Rally'), 'primary': 'Subutai', 'secondary': 'William Marshal'},
                {'troops': t('Barbari a pevnosti', 'Barbaři a pevnosti', 'Barbarians and forts'), 'primary': 'Minamoto', 'secondary': 'Cao Cao'},
                {'troops': t('F2P začiatok', 'F2P začátek', 'F2P start'), 'primary': 'Sun Tzu', 'secondary': 'Aethelflaed'},
                {'troops': t('Zber surovín', 'Sběr surovin', 'Gathering'), 'primary': 'Constance', 'secondary': 'Matilda of Flanders'},
            ]),
            ('h2', t('Pravidlá', 'Pravidla', 'Rules')),
            ('ul', [
                t('<strong>Primárny slot</strong> patrí commanderovi, do ktorého máš najviac investované. Rátajú sa len jeho talenty a výbava a jeho level určuje kapacitu jednotiek.',
                  '<strong>Primární slot</strong> patří commanderovi, do kterého máš nejvíc investováno. Počítají se jen jeho talenty a výbava a jeho level určuje kapacitu jednotek.',
                  '<strong>The primary slot</strong> goes to the commander you have invested in most. Only their talents and equipment count, and their level sets the troop capacity.'),
                t('<strong>Sekundárny</strong> prispieva skillmi. Niektorí commanderi sú navrhnutí iba ako sekundárni (napríklad Imhotep) a na primárnom slote sú slabší.',
                  '<strong>Sekundární</strong> přispívá skilly. Někteří commandeři jsou navržení jen jako sekundární (například Imhotep) a na primárním slotu jsou slabší.',
                  '<strong>The secondary</strong> adds skills. Some commanders are designed as secondaries only (for example Imhotep) and are weaker in the primary slot.'),
                t('<strong>Skilly:</strong> najprv 5511, potom 5555, expertíza až nakoniec. Napríklad Sun Tzu Prime má na 5511 len asi 70 % svojej sily. Niektorým sekundárnym 5511 stačí – Ivarovi the Boneless za Sun Tzu Prime či Williamovi Marshalovi v poli.',
                  '<strong>Skilly:</strong> nejdřív 5511, potom 5555, expertíza až nakonec. Například Sun Tzu Prime má na 5511 jen asi 70 % své síly. Některým sekundárním 5511 stačí – Ivarovi the Boneless za Sun Tzu Prime či Williamu Marshalovi v poli.',
                  '<strong>Skills:</strong> 5511 first, then 5555, expertise last. Sun Tzu Prime, for example, has only about 70% of his strength at 5511. Some secondaries are fine at 5511 – Ivar the Boneless behind Sun Tzu Prime or William Marshal in the field.'),
                t('<strong>Zlaté hlavy</strong> daj commanderom, ktorí vydržia roky. Sú to Qin Shi Huang, Sun Tzu Prime, Ivan IV, Achilles, Yi To a Julius Caesar Prime, pri dvoch armádach lukostrelcov aj Cleopatra Prime. Alp Arslan, Heraclius ani Vercingetorix za ne nestoja, Bai Qi a Liu Che už tiež nie.',
                  '<strong>Zlaté hlavy</strong> dej commanderům, kteří vydrží roky. Jsou to Qin Shi Huang, Sun Tzu Prime, Ivan IV, Achilles, Yi To a Julius Caesar Prime, při dvou armádách lučištníků i Cleopatra Prime. Alp Arslan, Heraclius ani Vercingetorix za to nestojí, Bai Qi a Liu Che už také ne.',
                  '<strong>Gold heads</strong> go to commanders who will last for years: Qin Shi Huang, Sun Tzu Prime, Ivan IV, Achilles, Yi To and Julius Caesar Prime, plus Cleopatra Prime if you run two archer marches. Alp Arslan, Heraclius and Vercingetorix are not worth them, and neither are Bai Qi and Liu Che anymore.'),
                t('<strong>Jeden pár naplno</strong> je viac ako tri rozrobené. Hotový starší pár nerozbíjaj kvôli novému, napoly rozrobenému commanderovi.',
                  '<strong>Jeden pár naplno</strong> je víc než tři rozdělané. Hotový starší pár nerozbíjej kvůli novému, napůl rozdělanému commanderovi.',
                  '<strong>One maxed pair</strong> beats three half-built ones. Don’t break up a finished older pair for a new, half-built commander.'),
                t('<strong>Leadership commanderi</strong> (Julius Caesar Prime, Hector, Philip II) patria v poli iba na sekundárny slot, na primárny sa ich talenty nehodia. Hector je nutný kvôli garrisonom.',
                  '<strong>Leadership commandeři</strong> (Julius Caesar Prime, Hector, Philip II) patří v poli jen na sekundární slot, na primární se jejich talenty nehodí. Hector je nutný kvůli garrisonům.',
                  '<strong>Leadership commanders</strong> (Julius Caesar Prime, Hector, Philip II) belong only in the secondary slot in the field, their talents don’t suit the primary. Hector is a must for garrisons.'),
                t('<strong>Typ jednotiek musí sedieť</strong>, miešané armády sa nevyplácajú. Výnimkou sú Hector a Julius Caesar Prime: ich poškodenie sa riadi primárnym commanderom – za pechotou smite, za jazdou combo, za lukostrelcami skill. Caesar má však len jeden, daj ho tam, kde ti chýba partner.',
                  '<strong>Typ jednotek musí sedět</strong>, smíšené armády se nevyplácejí. Výjimkou jsou Hector a Julius Caesar Prime: jejich poškození se řídí primárním commanderem – za pěchotou smite, za jízdou combo, za lučištníky skill. Caesara máš ale jen jednoho, dej ho tam, kde ti chybí partner.',
                  '<strong>Troop types must match</strong>, mixed marches don’t pay off. The exceptions are Hector and Julius Caesar Prime: their damage follows the primary commander – smite behind infantry, combo behind cavalry, skill behind archers. You only have one Caesar though, so put him where you lack a partner.'),
                t('<strong>Tier list nie je investičná rada.</strong> Niektorí starší commanderi sa oplatia len pred Season of Conquest (KvK4) a meta sa mení s každou fázou KvK.',
                  '<strong>Tier list není investiční rada.</strong> Někteří starší commandeři se vyplatí jen před Season of Conquest (KvK4) a meta se mění s každou fází KvK.',
                  '<strong>A tier list is not investment advice.</strong> Some older commanders are only worth it before Season of Conquest (KvK4), and the meta shifts with every KvK phase.'),
                t('<strong>Výbava a technológie</strong> často prevážia tier. Dobre vybavený slabší pár porazí zle vybavený top pár.',
                  '<strong>Výbava a technologie</strong> často převáží tier. Dobře vybavený slabší pár porazí špatně vybavený top pár.',
                  '<strong>Equipment and technology</strong> often outweigh the tier. A well-equipped weaker pair beats a poorly equipped top pair.'),
                t('<strong>Plánuj podľa počtu armád.</strong> Dvaja prémioví commanderi, ktorí vedia viesť vlastnú armádu, by nemali byť v jednej – napríklad Ivan IV a Achilles patria do rôznych armád, keď ich máš dve.',
                  '<strong>Plánuj podle počtu armád.</strong> Dva prémioví commandeři, kteří umí vést vlastní armádu, by neměli být v jedné – například Ivan IV a Achilles patří do různých armád, když jich máš dvě.',
                  '<strong>Plan by the number of marches.</strong> Two premium commanders who can each lead their own march shouldn’t share one – for example, Ivan IV and Achilles belong in different marches when you have two.'),
            ]),
            ('sources', [CH_CLEO_CAESAR, CH_CAESAR_KVK, CH_INVEST_DEC, CH_CAV, CH_LINEUPS, CH_YI_TO_TEST, CH_INF_GARRISON, CH_GARRISON, CH_RALLY, CH_MARSHAL, CH_INVEST, CH_LEADERSHIP, CH_INF, CH_IVAN, AC_TIERS, AC_PAIRS]),
        ],
    },
    {
        'slug': 'pary-pre-jazdu',
        'specialty': 'cavalry',
        'verified': '2026-12',
        'title': t('Páry commanderov pre jazdu', 'Páry commanderů pro jízdu', 'Commander pairs for cavalry'),
        'blocks': [
            ('p', t(
                'Najlepšie jazdecké armády na otvorené pole. S Ivanom IV a Williamom Marshalom je jazda opäť najsilnejšia.',
                'Nejlepší jízdní armády na otevřené pole. S Ivanem IV a Williamem Marshalem je jízda opět nejsilnější.',
                'The best cavalry marches for the open field. With Ivan IV and William Marshal, cavalry is the strongest again.',
            )),
            ('note',),
            ('pairs', OPEN_FIELD, [
                {'primary': 'Ivan IV', 'secondary': 'Achilles', 'talents': 'Cavalry + Combo',
                 'why': t('Najlepšia samostatná jazdecká armáda: asi 138 % trade na takmer pol milióna reportov. Ivan patrí na primárny slot, jeho aktívny skill zasiahne tri ciele a pri rozdelení medzi ciele stráca menej poškodenia ako Achillov.',
                          'Nejlepší samostatná jízdní armáda: asi 138 % trade na téměř půl milionu reportů. Ivan patří na primární slot, jeho aktivní skill zasáhne tři cíle a při rozdělení mezi cíle ztrácí méně poškození než Achillův.',
                          'The best standalone cavalry march: about 138% trade over almost half a million reports. Ivan belongs in the primary slot, his active skill hits three targets and loses less damage when split between them than Achilles’ does.')},
                {'primary': 'Arthur Pendragon', 'secondary': 'Ivan IV', 'talents': 'Combo + Cavalry',
                 'why': t('Druhá najlepšia (asi 120 % trade na zhruba 940 000 reportoch). Ivanova obrana a zdravie držia krehkého Arthura dlhšie v boji. Arthur musí byť primárny.',
                          'Druhá nejlepší (asi 120 % trade na zhruba 940 000 reportech). Ivanova obrana a zdraví drží křehkého Arthura déle v boji. Arthur musí být primární.',
                          'Second best (about 120% trade over roughly 940,000 reports). Ivan’s defense and health keep the fragile Arthur in the fight longer. Arthur must be primary.')},
                {'primary': 'Achilles', 'secondary': 'Julius Caesar Prime', 'talents': 'Cavalry + Combo',
                 'why': t('Najlepšia druhá armáda k Arthurovi s Ivanom (december 2026). V teste 5 na 5 namiesto Achilles + Gang Gamchan vyhrala každý zápas a prežili jej štyri z piatich armád. Caesarovo poškodenie sa za jazdou mení na combo.',
                          'Nejlepší druhá armáda k Arthurovi s Ivanem (prosinec 2026). V testu 5 na 5 místo Achilles + Gang Gamchan vyhrála každý zápas a přežily jí čtyři z pěti armád. Caesarovo poškození se za jízdou mění na combo.',
                          'The best second march next to Arthur + Ivan (December 2026). In a 5 v 5 test in place of Achilles + Gang Gamchan it won every match and four of its five marches survived. Behind cavalry, Caesar’s damage turns into combo.')},
                {'primary': 'Attila', 'secondary': 'Achilles',
                 'why': t('Stále asi 121 % trade. Má dobrý trade aj bez presného ovládania, preto sa hodí aj menej skúseným hráčom.',
                          'Pořád asi 121 % trade. Má dobrý trade i bez přesného ovládání, proto se hodí i méně zkušeným hráčům.',
                          'Still about 121% trade. It trades well even without precise micro, so it also suits less experienced players.')},
                {'primary': 'Achilles', 'secondary': 'Gang Gamchan', 'talents': 'Cavalry + Combo',
                 'why': t('Druhá armáda k Arthurovi s Ivanom, keď nemáš Caesara Prime. Gang potrebuje partnera s plošným combom, ako je Achilles.',
                          'Druhá armáda k Arthurovi s Ivanem, když nemáš Caesara Prime. Gang potřebuje partnera s plošným combem, jako je Achilles.',
                          'Second march next to Arthur + Ivan when you don’t have Caesar Prime. Gang needs a partner with AoE combo, like Achilles.')},
                {'primary': 'Achilles', 'secondary': 'William Marshal',
                 'why': t('Keď nemáš Ganga ani Attilu. Marshalovi stačí 5511: jeho combo zasahuje tri sekundy po sebe, takže stále spúšťa talenty na rage. S armádou Arthur + Ivan IV tvorí rovnako dobrú dvojicu ako ostatné.',
                          'Když nemáš Ganga ani Attilu. Marshalovi stačí 5511: jeho combo zasahuje tři sekundy po sobě, takže pořád spouští talenty na rage. S armádou Arthur + Ivan IV tvoří stejně dobrou dvojici jako ostatní.',
                          'When you have neither Gang nor Attila. Marshal is fine at 5511: his combo hits three seconds in a row, so it keeps triggering the rage talents. Next to an Arthur + Ivan IV march it makes as good a pair as the others.')},
                {'primary': 'Arthur Pendragon', 'secondary': 'Julius Caesar Prime',
                 'why': t('Pri troch jazdeckých armádach namiesto Arthur + Hector, Ivan IV potom ide s Williamom Marshalom. Na meta-rok je nižšie, v testoch s Achilles + Ivan IV si však viedla dobre.',
                          'Při třech jízdních armádách místo Arthur + Hector, Ivan IV pak jde s Williamem Marshalem. Na meta-rok je níž, v testech s Achilles + Ivan IV si ale vedla dobře.',
                          'With three cavalry marches, in place of Arthur + Hector, Ivan IV then goes with William Marshal. It ranks lower on meta-rok, but did well in tests alongside Achilles + Ivan IV.')},
                {'primary': 'Ivan IV', 'secondary': 'Vercingetorix',
                 'why': t('Tretia armáda, keď nemáš Hectora – namiesto Ivan IV + Hector.',
                          'Třetí armáda, když nemáš Hectora – místo Ivan IV + Hector.',
                          'Third march when you don’t have Hector – in place of Ivan IV + Hector.')},
                {'primary': 'Attila / Gang Gamchan', 'secondary': 'William Marshal',
                 'why': t('Tretia jazdecká armáda: Marshal dodá Attilovi rage, ktorý potrebuje. Funguje aj Gang Gamchan + Marshal, Achilles potom ide k Attilovi.',
                          'Třetí jízdní armáda: Marshal dodá Attilovi rage, který potřebuje. Funguje i Gang Gamchan + Marshal, Achilles pak jde k Attilovi.',
                          'Third cavalry march: Marshal gives Attila the rage he needs. Gang Gamchan + Marshal works too, Achilles then goes with Attila.')},
                {'primary': 'Huo Qubing', 'secondary': 'Arthur Pendragon',
                 'why': t('Skill damage armáda s Wedge 2.0 (júl 2026). Od septembra 2026 sa už medzi hlavné jazdecké armády neráta, v Sunset Canyon je Huo stále dobrý.',
                          'Skill damage armáda s Wedge 2.0 (červenec 2026). Od září 2026 se už mezi hlavní jízdní armády nepočítá, v Sunset Canyon je Huo pořád dobrý.',
                          'Skill damage march with Wedge 2.0 (July 2026). Since September 2026 it no longer counts among the main cavalry marches, but Huo is still good in Sunset Canyon.')},
            ]),
            ('h2', t('Zostavy', 'Sestavy', 'Lineups')),
            ('lineups', [
                (t('Dve armády', 'Dvě armády', 'Two marches'), [('Arthur Pendragon', 'Ivan IV'), ('Achilles', 'Julius Caesar Prime')]),
                (t('Bez Caesara', 'Bez Caesara', 'Without Caesar'), [('Arthur Pendragon', 'Ivan IV'), ('Achilles', 'Gang Gamchan')]),
                (t('Bez Caesara a Ganga', 'Bez Caesara a Ganga', 'Without Caesar and Gang'), [('Arthur Pendragon', 'Ivan IV'), ('Attila', 'Achilles')]),
                (t('Ani bez Attilu', 'Ani bez Attily', 'Without Attila too'), [('Arthur Pendragon', 'Ivan IV'), ('Achilles', 'William Marshal')]),
                (t('Tri s Caesarom', 'Tři s Caesarem', 'Three with Caesar'), [('Arthur Pendragon', 'Julius Caesar Prime'), ('Ivan IV', 'William Marshal'), ('Achilles', 'Gang Gamchan')]),
                (t('Tri armády', 'Tři armády', 'Three marches'), [('Arthur Pendragon', 'Ivan IV'), ('Achilles', 'Gang Gamchan'), ('Attila', 'William Marshal')]),
                (t('Tri bez Attilu', 'Tři bez Attily', 'Three without Attila'), [('Arthur Pendragon', 'William Marshal'), ('Achilles', 'Gang Gamchan'), ('Ivan IV', 'Hector')]),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Talenty pre combo jazdu: A Good Day to Die, Undying Fury a No Quarter. Impenetrable má zmysel len v Sunset Canyon.',
                  'Talenty pro combo jízdu: A Good Day to Die, Undying Fury a No Quarter. Impenetrable má smysl jen v Sunset Canyon.',
                  'Talents for combo cavalry: A Good Day to Die, Undying Fury and No Quarter. Impenetrable only makes sense in Sunset Canyon.'),
                t('Ivan IV je len na pole. Na rally ani garrison sa nehodí, jeho skilly fungujú iba v boji v teréne.',
                  'Ivan IV je jen na pole. Na rally ani garrison se nehodí, jeho skilly fungují jen v boji v terénu.',
                  'Ivan IV is for the field only. He doesn’t suit rally or garrison, his skills only work in field battles.'),
                t('Máš Arthura a Achilla v jednej armáde? Oplatí sa získať Ivana IV a rozdeliť ich do dvoch armád.',
                  'Máš Arthura a Achilla v jedné armádě? Vyplatí se získat Ivana IV a rozdělit je do dvou armád.',
                  'Got Arthur and Achilles in one march? It’s worth getting Ivan IV and splitting them into two marches.'),
                t('Do Gang Gamchana už neinvestuj – pri dvoch jazdeckých armádach ho nahradí Julius Caesar Prime.',
                  'Do Gang Gamchana už neinvestuj – při dvou jízdních armádách ho nahradí Julius Caesar Prime.',
                  'Stop investing in Gang Gamchan – with two cavalry marches, Julius Caesar Prime replaces him.'),
            ]),
            ('sources', [CH_CLEO_CAESAR, CH_CAESAR_KVK, CH_INVEST_DEC, CG_FIELD, MR_FIELD, CH_CAV, CH_MARSHAL, CH_IVAN, CH_LINEUPS, CH_HUO, CH_CIV, CH_CANYON, ('AllClash: Ivan IV Builds (08/2026)', 'https://www.allclash.com/best-ivan-iv-builds-talent-tree-skill-order-best-pairing-in-rise-of-kingdoms/')]),
        ],
    },
    {
        'slug': 'pary-pre-pechotu',
        'specialty': 'infantry',
        'verified': '2026-12',
        'title': t('Páry commanderov pre pechotu', 'Páry commanderů pro pěchotu', 'Commander pairs for infantry'),
        'blocks': [
            ('p', t(
                'Pechota na otvorené pole stojí na Sun Tzu Prime. Najlepšie k nemu pasuje Yi To a od decembra 2026 rovnako dobre Julius Caesar Prime, ďalej Liu Che, Bai Qi a Ivar.',
                'Pěchota na otevřené pole stojí na Sun Tzu Prime. Nejlépe k němu pasuje Yi To a od prosince 2026 stejně dobře Julius Caesar Prime, dále Liu Che, Bai Qi a Ivar.',
                'Open-field infantry is built on Sun Tzu Prime. Yi To fits him best, and since December 2026 Julius Caesar Prime just as well, followed by Liu Che, Bai Qi and Ivar.',
            )),
            ('note',),
            ('pairs', OPEN_FIELD, [
                {'primary': 'Sun Tzu Prime', 'secondary': 'Yi To', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Najlepšia samostatná pešia armáda (november 2026): v testoch 5 na 5 aj 10 na 10 vyhrala zostava s Yi To každý zápas. Máš len jednu pešiu armádu? Yi To patrí za Sun Tzu – je to vylepšenie za Ivara aj Williama Wallacea.',
                          'Nejlepší samostatná pěší armáda (listopad 2026): v testech 5 na 5 i 10 na 10 vyhrála sestava s Yi To každý zápas. Máš jen jednu pěší armádu? Yi To patří za Sun Tzu – je to vylepšení za Ivara i Williama Wallace.',
                          'The best standalone infantry march (November 2026): in both 5 v 5 and 10 v 10 tests the lineup with Yi To won every match. Only have one infantry march? Yi To belongs behind Sun Tzu – he is an upgrade over both Ivar and William Wallace.')},
                {'primary': 'Sun Tzu Prime', 'secondary': 'Julius Caesar Prime', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Rovnako silná ako Sun Tzu + Yi To (december 2026): pri výmene jedného za druhého v teste 5 na 5 skončilo 2 : 2. Caesarovo poškodenie sa za pechotou mení na smite.',
                          'Stejně silná jako Sun Tzu + Yi To (prosinec 2026): při výměně jednoho za druhého v testu 5 na 5 skončilo 2 : 2. Caesarovo poškození se za pěchotou mění na smite.',
                          'As strong as Sun Tzu + Yi To (December 2026): swapping one for the other in a 5 v 5 test ended 2–2. Behind infantry, Caesar’s damage turns into smite.')},
                {'primary': 'Sun Tzu Prime', 'secondary': 'Bai Qi', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Prvá armáda k Yi To + Liu Che – spolu najlepšia dvojica peších armád. Poškodenie Bai Qiho stále dobíja Sun Tzuov rage, Sun Tzu Prime potrebuje na aktívny skill len 900 rage.',
                          'První armáda k Yi To + Liu Che – spolu nejlepší dvojice pěších armád. Poškození Bai Qiho pořád dobíjí Sun Tzuův rage, Sun Tzu Prime potřebuje na aktivní skill jen 900 rage.',
                          'First march next to Yi To + Liu Che – together the best pair of infantry marches. Bai Qi’s damage keeps refilling Sun Tzu’s rage, and Sun Tzu Prime needs only 900 rage for his active skill.')},
                {'primary': 'Yi To', 'secondary': 'Liu Che', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Druhá armáda k Sun Tzu + Bai Qi. Liu Che mu dodáva rage a smite, v testoch dáva rovnako veľa poškodenia ako Sun Tzu + Bai Qi.',
                          'Druhá armáda k Sun Tzu + Bai Qi. Liu Che mu dodává rage a smite, v testech dává stejně hodně poškození jako Sun Tzu + Bai Qi.',
                          'Second march next to Sun Tzu + Bai Qi. Liu Che feeds him rage and smite, in tests it deals as much damage as Sun Tzu + Bai Qi.')},
                {'primary': 'Sun Tzu Prime', 'secondary': 'Liu Che', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Stále silný pár. Liu Che spomalí až päť cieľov o 40 %, takže súper neujde – ideálne do bitiek s ústupmi a návratmi.',
                          'Pořád silný pár. Liu Che zpomalí až pět cílů o 40 %, takže soupeř neuteče – ideální do bitev s ústupy a návraty.',
                          'Still a strong pair. Liu Che slows up to five targets by 40%, so the enemy can’t get away – ideal for fights with retreats and re-engages.')},
                {'primary': 'Bai Qi', 'secondary': 'Yi To', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('V testoch rovnako silná ako Sun Tzu + Liu Che – keď Sun Tzu ide s Liu Che.',
                          'V testech stejně silná jako Sun Tzu + Liu Che – když Sun Tzu jde s Liu Che.',
                          'As strong in tests as Sun Tzu + Liu Che – for when Sun Tzu goes with Liu Che.')},
                {'primary': 'Yi To', 'secondary': 'Julius Caesar Prime', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Druhá armáda k Sun Tzu + Liu Che, Bai Qi ostane bokom. Na meta-rok je vyššie ako Yi To + Liu Che.',
                          'Druhá armáda k Sun Tzu + Liu Che, Bai Qi zůstane stranou. Na meta-rok je výš než Yi To + Liu Che.',
                          'Second march next to Sun Tzu + Liu Che, Bai Qi sits out. Ranks higher on meta-rok than Yi To + Liu Che.')},
                {'primary': 'Bai Qi', 'secondary': 'Julius Caesar Prime', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Druhá armáda k Sun Tzu + Yi To. V testoch namiesto Bai Qi + Liu Che jasne vyhrávala.',
                          'Druhá armáda k Sun Tzu + Yi To. V testech místo Bai Qi + Liu Che jasně vyhrávala.',
                          'Second march next to Sun Tzu + Yi To. Used in place of Bai Qi + Liu Che, it clearly won in tests.')},
                {'primary': 'Sun Tzu Prime', 'secondary': 'Ivar the Boneless', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Podľa dát RoKBattles asi 132 % trade na 109 000 bitkách, Ivarovi stačí 5511. Kto ju má postavenú, nemusí hneď nič meniť – keď má Yi To 5551, nahradí za Sun Tzu Ivara.',
                          'Podle dat RoKBattles asi 132 % trade na 109 000 bitvách, Ivarovi stačí 5511. Kdo ji má postavenou, nemusí hned nic měnit – když má Yi To 5551, nahradí za Sun Tzu Ivara.',
                          'According to RoKBattles data about 132% trade over 109,000 battles, Ivar is fine at 5511. If you have it built, you don’t need to change anything right away – once Yi To is 5551, he replaces Ivar behind Sun Tzu.')},
                {'primary': 'Bai Qi', 'secondary': 'Liu Che', 'talents': 'Infantry + Versatility + Smite',
                 'why': t('Druhá armáda k Sun Tzu + Ivar. Kto má obe hotové, nemusí Yi To maxovať hneď.',
                          'Druhá armáda k Sun Tzu + Ivar. Kdo má obě hotové, nemusí Yi To maxovat hned.',
                          'Second march next to Sun Tzu + Ivar. If you have both finished, there’s no rush to max Yi To.')},
                {'primary': 'Bai Qi', 'secondary': 'Hector',
                 'why': t('Pri troch armádach, keď Bai Qi a Liu Che idú každý inam. Hector za pechotou pridáva smite poškodenie.',
                          'Při třech armádách, když Bai Qi a Liu Che jdou každý jinam. Hector za pěchotou přidává smite poškození.',
                          'With three marches, when Bai Qi and Liu Che each go elsewhere. Behind infantry, Hector adds smite damage.')},
                {'primary': 'Scipio Africanus Prime', 'secondary': 'Liu Che',
                 'why': t('Tretia armáda. Úprava stromu Support a bonus z múzea vrátili Scipia do hry, no stále je podceňovaný.',
                          'Třetí armáda. Úprava stromu Support a bonus z muzea vrátily Scipia do hry, ale pořád je podceňovaný.',
                          'Third march. The Support tree rework and the museum bonus brought Scipio back, yet he is still underrated.')},
                {'primary': 'Bai Qi', 'secondary': 'Vercingetorix',
                 'why': t('Namiesto Bai Qi + Liu Che v zostave so Sun Tzu Prime + Ivar a Scipio Prime + Liu Che. Podľa dát RoKBattles má podobný trade, hrajú ho však hlavne hráči s top výbavou.',
                          'Místo Bai Qi + Liu Che v sestavě se Sun Tzu Prime + Ivar a Scipio Prime + Liu Che. Podle dat RoKBattles má podobný trade, hrají ho ale hlavně hráči s top výbavou.',
                          'In place of Bai Qi + Liu Che in a lineup with Sun Tzu Prime + Ivar and Scipio Prime + Liu Che. RoKBattles data shows a similar trade, but it is played mostly by players with top equipment.')},
                {'primary': 'Scipio Africanus Prime', 'secondary': 'Ragnar Lodbrok Prime',
                 'why': t('Armáda na skill poškodenie pri troch alebo štyroch peších armádach. Scipiov strom Support a nápisy formácie Wedge pomáhajú ich plošnému poškodeniu.',
                          'Armáda na skill poškození při třech nebo čtyřech pěších armádách. Scipiův strom Support a nápisy formace Wedge pomáhají jejich plošnému poškození.',
                          'A skill damage march for three or four infantry marches. Scipio’s Support tree and the Wedge formation inscriptions boost their AoE damage.')},
            ]),
            ('h2', t('Zostavy', 'Sestavy', 'Lineups')),
            ('lineups', [
                (t('Dve armády', 'Dvě armády', 'Two marches'), [('Sun Tzu Prime', 'Bai Qi'), ('Yi To', 'Liu Che')]),
                (t('Dve s Caesarom', 'Dvě s Caesarem', 'Two with Caesar'), [('Sun Tzu Prime', 'Yi To'), ('Bai Qi', 'Julius Caesar Prime')]),
                (t('Caesar za Yi To', 'Caesar za Yi To', 'Caesar behind Yi To'), [('Sun Tzu Prime', 'Liu Che'), ('Yi To', 'Julius Caesar Prime')]),
                (t('Dve bez Yi To', 'Dvě bez Yi To', 'Two without Yi To'), [('Sun Tzu Prime', 'Ivar the Boneless'), ('Bai Qi', 'Liu Che')]),
                (t('Tri armády', 'Tři armády', 'Three marches'), [('Sun Tzu Prime', 'Ivar the Boneless'), ('Yi To', 'Liu Che'), ('Bai Qi', 'Vercingetorix')]),
                (t('Tri bez Yi To', 'Tři bez Yi To', 'Three without Yi To'), [('Sun Tzu Prime', 'Ivar the Boneless'), ('Bai Qi', 'Hector'), ('Scipio Africanus Prime', 'Liu Che')]),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Sun Tzu Prime chce expertízu. Na 5511 má len asi 70 % sily.',
                  'Sun Tzu Prime chce expertízu. Na 5511 má jen asi 70 % síly.',
                  'Sun Tzu Prime wants expertise. At 5511 he has only about 70% of his strength.'),
                t('Yi To: s menším rozpočtom stačí 5551, štvrtý skill je po úprave slabší. Je to dobrá investícia na roky, no nie povinná – s hotovými Sun Tzu + Ivar a Bai Qi + Liu Che sa nemusíš ponáhľať.',
                  'Yi To: s menším rozpočtem stačí 5551, čtvrtý skill je po úpravě slabší. Je to dobrá investice na roky, ale ne povinná – s hotovými Sun Tzu + Ivar a Bai Qi + Liu Che nemusíš spěchat.',
                  'Yi To: on a smaller budget 5551 is enough, the fourth skill is weaker after the rework. He is a good long-term investment, but not a must – with Sun Tzu + Ivar and Bai Qi + Liu Che finished, you don’t need to rush.'),
                t('Yi To ide s formáciou Pincer 2.0 a celým stromom Smite. Armáde Yi To + Liu Che sa oplatí dať nápis Charge – jeho plošný smite ho spúšťa veľmi často.',
                  'Yi To jde s formací Pincer 2.0 a celým stromem Smite. Armádě Yi To + Liu Che se vyplatí dát nápis Charge – jeho plošný smite ho spouští velmi často.',
                  'Yi To runs with the Pincer 2.0 formation and the full Smite tree. A Yi To + Liu Che march is worth giving the Charge inscription – his AoE smite triggers it very often.'),
                t('Do Williama Wallacea ani Vercingetorixa už neinvestuj. Wallace poslúži namiesto Ivara, ak ho už máš.',
                  'Do Williama Wallace ani Vercingetorixe už neinvestuj. Wallace poslouží místo Ivara, pokud ho už máš.',
                  'Stop investing in William Wallace and Vercingetorix. Wallace can stand in for Ivar if you already have him.'),
                t('Bai Qi a Liu Che už nepotrebujú zlaté hlavy – v jednej z dvoch peších armád ich nahradí Julius Caesar Prime.',
                  'Bai Qi a Liu Che už nepotřebují zlaté hlavy – v jedné ze dvou pěších armád je nahradí Julius Caesar Prime.',
                  'Bai Qi and Liu Che no longer need gold heads – Julius Caesar Prime replaces them in one of two infantry marches.'),
                t('Ani Ragnar Lodbrok Prime sa už neoplatí kupovať – pechota na skill poškodenie zaostáva za smite pechotou.',
                  'Ani Ragnar Lodbrok Prime se už nevyplatí kupovat – pěchota na skill poškození zaostává za smite pěchotou.',
                  'Ragnar Lodbrok Prime isn’t worth buying anymore either – skill damage infantry lags behind smite infantry.'),
            ]),
            ('sources', [CH_CAESAR_KVK, CH_CLEO_CAESAR, CH_INVEST_DEC, CG_FIELD, MR_FIELD, CH_YI_TO_TEST, CH_YI_TO, ST_YI_TO_SELIM, CH_INF, CH_LINEUPS, CH_FIELD, CH_KP, CH_INF_NEXT, CH_INVEST, CH_INVEST_MAY, ('AllClash: Sun Tzu Prime Builds', 'https://www.allclash.com/best-sun-tzu-prime-builds-talents-skill-order-pairing-equipment-in-rise-of-kingdoms/')]),
        ],
    },
    {
        'slug': 'pary-pre-lukostrelcov',
        'specialty': 'archer',
        'verified': '2026-12',
        'title': t('Páry commanderov pre lukostrelcov', 'Páry commanderů pro lučištníky', 'Commander pairs for archers'),
        'blocks': [
            ('p', t(
                'Lukostrelci na otvorené pole: od decembra 2026 je Qin Shi Huang s Cleopatrou Prime najlepšia armáda v hre. Cleopatra vie viesť aj druhú lukostreleckú armádu.',
                'Lučištníci na otevřené pole: od prosince 2026 je Qin Shi Huang s Cleopatrou Prime nejlepší armáda ve hře. Cleopatra umí vést i druhou lučištnickou armádu.',
                'Open-field archers: since December 2026, Qin Shi Huang with Cleopatra Prime is the best march in the game. Cleopatra can also lead a second archer march.',
            )),
            ('note',),
            ('pairs', OPEN_FIELD, [
                {'primary': 'Qin Shi Huang', 'secondary': 'Cleopatra Prime', 'talents': 'Archer + Versatility + Skill',
                 'why': t('Najlepšia armáda v hre (december 2026). V teste 5 na 5 porazila Qina s Yi Seong-Gyem a ostali jej štyri armády. Cleopatrin skill zasiahne prepojené armády bez zvyčajného zníženia plošného poškodenia.',
                          'Nejlepší armáda ve hře (prosinec 2026). V testu 5 na 5 porazila Qina s Yi Seong-Gyem a zůstaly jí čtyři armády. Skill Cleopatry zasáhne propojené armády bez obvyklého snížení plošného poškození.',
                          'The best march in the game (December 2026). In a 5 v 5 test it beat Qin with Yi Seong-Gye and kept four marches. Cleopatra’s skill hits linked marches without the usual AoE damage reduction.')},
                {'primary': 'Qin Shi Huang', 'secondary': 'Yi Seong-Gye', 'talents': 'Archer + Versatility + Skill',
                 'why': t('Najlepšia, kým nemáš Cleopatru, a prvá armáda, keď Cleopatra vedie druhú. Podľa dát komunity má asi o 35 % lepší trade ako Qin so Zhuge Liangom.',
                          'Nejlepší, dokud nemáš Cleopatru, a první armáda, když Cleopatra vede druhou. Podle dat komunity má asi o 35 % lepší trade než Qin se Zhuge Liangem.',
                          'The best until you have Cleopatra, and the first march when Cleopatra leads the second. Community data puts its trade about 35% above Qin with Zhuge Liang.')},
                {'primary': 'Qin Shi Huang', 'secondary': 'Zhuge Liang', 'talents': 'Archer + Versatility + Skill',
                 'why': t('Solídna druhá voľba namiesto Yi Seong-Gyeho – za Qina patrí jeden alebo druhý. Ciele zasiahnuté Zhugeovým skillom spôsobujú 3 sekundy o 15 % menej poškodenia.',
                          'Solidní druhá volba místo Yi Seong-Gyeho – za Qina patří jeden nebo druhý. Cíle zasažené Zhugeovým skillem způsobují 3 sekundy o 15 % méně poškození.',
                          'A solid second choice instead of Yi Seong-Gye – Qin takes one or the other. Targets hit by Zhuge’s skill deal 15% less damage for 3 seconds.')},
                {'primary': 'Cleopatra Prime', 'secondary': 'Zhuge Liang', 'talents': 'Archer + Skill',
                 'why': t('Druhá lukostrelecká armáda k Qin + Yi Seong-Gye.',
                          'Druhá lučištnická armáda ke Qin + Yi Seong-Gye.',
                          'Second archer march next to Qin + Yi Seong-Gye.')},
                {'primary': 'Cleopatra Prime', 'secondary': 'Yi Seong-Gye', 'talents': 'Archer + Skill',
                 'why': t('Druhá armáda k Qin + Zhuge Liang. V teste Chisgula Gaming vyšlo toto rozdelenie lepšie ako opačné, v hlásení z KvK zabíjala takmer ako Sun Tzu + Bai Qi.',
                          'Druhá armáda ke Qin + Zhuge Liang. V testu Chisgula Gaming vyšlo toto rozdělení lépe než opačné, v hlášení z KvK zabíjela skoro jako Sun Tzu + Bai Qi.',
                          'Second march next to Qin + Zhuge Liang. In Chisgule Gaming’s test this split came out better than the reverse, and in a KvK report it killed almost as much as Sun Tzu + Bai Qi.')},
                {'primary': 'Cleopatra Prime', 'secondary': 'Alp Arslan', 'talents': 'Archer + Skill',
                 'why': t('V teste 5 na 5 najlepšia druhá armáda – Cleopatrin skill s Alpovým oslabením zasiahol 6 z 10 armád. V otvorenom poli sa ešte musí ukázať, Alpa kvôli nej nemaxuj.',
                          'V testu 5 na 5 nejlepší druhá armáda – skill Cleopatry s Alpovým oslabením zasáhl 6 z 10 armád. V otevřeném poli se ještě musí ukázat, Alpa kvůli ní nemaxuj.',
                          'The best second march in a 5 v 5 test – Cleopatra’s skill with Alp’s debuff hit 6 of 10 marches. It still has to prove itself in the open field, so don’t max Alp for it.')},
                {'primary': 'Cleopatra Prime', 'secondary': 'Julius Caesar Prime', 'talents': 'Archer + Skill',
                 'why': t('Dobré výsledky aj so slabšou výbavou. Caesar je však užitočnejší za Achillom či Sun Tzu, sem ho daj, keď ho inde nepotrebuješ.',
                          'Dobré výsledky i se slabší výbavou. Caesar je ale užitečnější za Achillem či Sun Tzu, sem ho dej, když ho jinde nepotřebuješ.',
                          'Good results even with weaker equipment. Caesar is more useful behind Achilles or Sun Tzu though, put him here when you don’t need him elsewhere.')},
                {'primary': 'Hermann Prime', 'secondary': 'Alp Arslan', 'talents': 'Archer + Versatility + Support',
                 'why': t('Druhá lukostrelecká armáda bez Cleopatry, hoci má negatívny trade (pod 90 %). Hermannove jedy s Alpom zvyšujú skill poškodenie, ktoré cieľ dostáva od Qina. Uvádza sa aj ako Alp Arslan + Hermann Prime.',
                          'Druhá lučištnická armáda bez Cleopatry, i když má negativní trade (pod 90 %). Hermannovy jedy s Alpem zvyšují skill poškození, které cíl dostává od Qina. Uvádí se i jako Alp Arslan + Hermann Prime.',
                          'Second archer march without Cleopatra, even though its trade is negative (below 90%). Hermann’s poisons with Alp raise the skill damage the target takes from Qin. Also listed as Alp Arslan + Hermann Prime.')},
                {'primary': 'Qin Shi Huang', 'secondary': 'Shajar al-Durr',
                 'why': t('Veľmi výdržná armáda, silná hlavne v bojoch o oltáre. Shajar lieči a uzdraveným jednotkám pridá poškodenie bežného útoku.',
                          'Velmi výdržná armáda, silná hlavně v bojích o oltáře. Shajar léčí a uzdraveným jednotkám přidá poškození běžného útoku.',
                          'A very tanky march, strong mainly in altar fights. Shajar heals and gives healed troops extra normal attack damage.')},
                {'primary': 'Zhuge Liang', 'secondary': 'Philip II',
                 'why': t('Len ako tretia lukostrelecká armáda. Philip pridá buffy a debuffy, armáda však má slabý trade (asi 64 %).',
                          'Jen jako třetí lučištnická armáda. Philip přidá buffy a debuffy, armáda ale má slabý trade (asi 64 %).',
                          'Only as a third archer march. Philip adds buffs and debuffs, but the march trades poorly (about 64%).')},
                {'primary': 'Zhuge Liang', 'secondary': 'Ashurbanipal',
                 'why': t('Tretia lukostrelecká armáda čisto na skill poškodenie – namiesto Philipa II.',
                          'Třetí lučištnická armáda čistě na skill poškození – místo Philipa II.',
                          'A third archer march purely for skill damage – instead of Philip II.')},
            ]),
            ('h2', t('Zostavy', 'Sestavy', 'Lineups')),
            ('lineups', [
                (t('Dve armády', 'Dvě armády', 'Two marches'), [('Qin Shi Huang', 'Yi Seong-Gye'), ('Cleopatra Prime', 'Zhuge Liang')]),
                (t('Dve so Zhuge Liangom za Qinom', 'Dvě se Zhuge Liangem za Qinem', 'Two with Zhuge Liang behind Qin'), [('Qin Shi Huang', 'Zhuge Liang'), ('Cleopatra Prime', 'Yi Seong-Gye')]),
                (t('Dve s Alpom', 'Dvě s Alpem', 'Two with Alp'), [('Qin Shi Huang', 'Zhuge Liang'), ('Cleopatra Prime', 'Alp Arslan')]),
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('S Cleopatrou Prime majú zmysel dve lukostrelecké armády už pri piatich. S jednou lukostreleckou armádou patrí Cleopatra za Qina.',
                  'S Cleopatrou Prime mají smysl dvě lučištnické armády už při pěti. S jednou lučištnickou armádou patří Cleopatra za Qina.',
                  'With Cleopatra Prime, two archer marches make sense already at five marches. With one archer march, Cleopatra belongs behind Qin.'),
                t('Cleopatra Prime chce všetky skilly na max, jej expertíza položí skill hneď na začiatku boja. Zlaté hlavy do nej má zmysel dať hlavne pri dvoch lukostreleckých armádach.',
                  'Cleopatra Prime chce všechny skilly na max, její expertíza položí skill hned na začátku boje. Zlaté hlavy do ní má smysl dát hlavně při dvou lučištnických armádách.',
                  'Cleopatra Prime wants all skills maxed, her expertise lands her skill right at the start of the fight. Gold heads in her make sense mainly with two archer marches.'),
                t('Do Alp Arslana nedávaj zlaté hlavy. Začiatkom roka 2027 sa čaká nový lukostrelecký commander s plošným útokom – šetri na neho.',
                  'Do Alp Arslana nedávej zlaté hlavy. Začátkem roku 2027 se čeká nový lučištnický commander s plošným útokem – šetři na něj.',
                  'No gold heads for Alp Arslan. A new archer commander with an AoE attack is expected in early 2027 – save for him.'),
            ]),
            ('sources', [CH_CLEO_CAESAR, CH_CLEO_KVK, CH_INVEST_DEC, CG_FIELD, MR_FIELD, CH_ARCH, CH_ARCH_NEXT, CH_LINEUPS, CH_FIELD, CH_INVEST, CH_KP]),
        ],
    },
    {
        'slug': 'pary-pre-siege',
        'specialty': 'engineering',
        'title': t('Páry commanderov pre siege', 'Páry commanderů pro siege', 'Commander pairs for siege'),
        'blocks': [
            ('p', t(
                'Siege (obliehacie jednotky) na otvorené pole: útočia na diaľku a väčšine hráčov stačí jedna siege armáda.',
                'Siege (obléhací jednotky) na otevřené pole: útočí na dálku a většině hráčů stačí jedna siege armáda.',
                'Open-field siege: siege units attack from range, and most players need only one siege march.',
            )),
            ('note',),
            ('pairs', OPEN_FIELD, [
                {'primary': 'Gonzalo de Cordoba', 'secondary': 'Gajah Mada',
                 'why': t('Najlepšia siege armáda. Legendárne nápisy formácie V zvyšujú poškodenie bežného útoku na diaľku, ktoré obom sedí. Na krátke bitky Gonzalo primárny, na dlhé (oltáre) Gajah Mada – viac lieči. Rage získava pomaly, potrebuje doplnky na rage.',
                          'Nejlepší siege armáda. Legendární nápisy formace V zvyšují poškození běžného útoku na dálku, které oběma sedí. Na krátké bitvy Gonzalo primární, na dlouhé (oltáře) Gajah Mada – víc léčí. Rage získává pomalu, potřebuje doplňky na rage.',
                          'The best siege march. Legendary V formation inscriptions raise ranged normal attack damage, which suits both. For short fights Gonzalo primary, for long ones (altars) Gajah Mada – he heals more. It gains rage slowly and needs rage accessories.')},
                {'primary': 'Afonso de Albuquerque', 'secondary': 'Elizabeth I', 'talents': 'Engineering',
                 'why': t('Najlepšia voľba bez legendárnych nápisov. Afonsov plošný útok na tri ciele drží armádu v boji a Elizabeth pridá toľko rage, že doplnky na rage netreba. Je aj výdržná.',
                          'Nejlepší volba bez legendárních nápisů. Afonsův plošný útok na tři cíle drží armádu v boji a Elizabeth přidá tolik rage, že doplňky na rage nejsou potřeba. Je i výdržná.',
                          'The best choice without legendary inscriptions. Afonso’s AoE attack on three targets keeps the march in the fight, and Elizabeth adds so much rage that rage accessories aren’t needed. It is tanky too.')},
                {'primary': 'Elizabeth I', 'secondary': 'John Hunyadi / Babur',
                 'why': t('Keď nemáš Afonsa – v testoch skoro rovnako dobré ako Afonso + Elizabeth. Elizabeth patrí na primárny slot.',
                          'Když nemáš Afonsa – v testech skoro stejně dobré jako Afonso + Elizabeth. Elizabeth patří na primární slot.',
                          'When you don’t have Afonso – almost as good as Afonso + Elizabeth in tests. Elizabeth belongs in the primary slot.')},
                {'primary': 'John Hunyadi', 'secondary': 'Stephen III', 'talents': 'Engineering',
                 'why': t('Silná proti slabším armádam s nízkym zdravím, pri swarme však rýchlo padne. Stephen nepatrí na primárny slot.',
                          'Silná proti slabším armádám s nízkým zdravím, při swarmu ale rychle padne. Stephen nepatří na primární slot.',
                          'Strong against weaker, low-health marches, but falls quickly to a swarm. Stephen doesn’t belong in the primary slot.')},
                {'primary': 'Margaret I', 'secondary': 'Babur', 'talents': 'Engineering',
                 'why': t('O niečo výdržnejšia ako John + Stephen, v poradí hneď za ňou.',
                          'O něco výdržnější než John + Stephen, v pořadí hned za ní.',
                          'Slightly tankier than John + Stephen, ranked right after it.')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Afonso, Margaret I a John Hunyadi dostávajú naplno strom Engineering, Gonzalo a Gajah Mada naplno talent Forbearance.',
                  'Afonso, Margaret I a John Hunyadi dostávají naplno strom Engineering, Gonzalo a Gajah Mada naplno talent Forbearance.',
                  'Afonso, Margaret I and John Hunyadi get the full Engineering tree, Gonzalo and Gajah Mada the Forbearance talent maxed.'),
                t('Archimedes má zmysel až pri štyroch či piatich siege armádach – zvyšuje poškodenie bežného útoku na diaľku o 50 %.',
                  'Archimedes má smysl až při čtyřech či pěti siege armádách – zvyšuje poškození běžného útoku na dálku o 50 %.',
                  'Archimedes only makes sense with four or five siege marches – he raises ranged normal attack damage by 50%.'),
                t('Epickí siege commanderi (Catherine de’ Medici, Narses) a staršie siege páry sa neoplatia.',
                  'Epičtí siege commandeři (Catherine de’ Medici, Narses) a starší siege páry se nevyplatí.',
                  'Epic siege commanders (Catherine de’ Medici, Narses) and older siege pairs aren’t worth it.'),
            ]),
            ('sources', [MS_NOOBS, MS_TIERS, MS_ELIZABETH,
                         ('AllClash: Elizabeth I Builds (08/2026)', 'https://www.allclash.com/best-elizabeth-i-builds-talent-tree-skill-order-best-pairing-in-rise-of-kingdoms/'),
                         ('Rise of Kingdoms Guides: Gajah Mada', 'https://riseofkingdomsguides.com/gajah-mada-talent-tree-build-and-guide/')]),
        ],
    },
    {
        'slug': 'pary-pre-garrison',
        'specialty': 'garrison',
        'verified': '2026-11',
        'title': t('Páry commanderov pre garrison', 'Páry commanderů pro garrison', 'Commander pairs for garrison'),
        'blocks': [
            ('p', t(
                'Obrana mesta, vlajok a budov. Univerzálny garrison neexistuje – pár vyber podľa toho, či na teba chodia rally alebo swarm.',
                'Obrana města, vlajek a budov. Univerzální garrison neexistuje – pár vyber podle toho, jestli na tebe chodí rally nebo swarm.',
                'Defending your city, flags and buildings. There is no universal garrison – pick the pair by whether you face rallies or swarms.',
            )),
            ('note',),
            ('pairs', WITH_TROOPS, [
                {'primary': 'Tokugawa Ieyasu', 'secondary': 'Gorgo', 'troops': INF,
                 'why': t('Nová najlepšia obrana proti rally (november 2026): Gorgo na sekundárnom slote a formácia Pincer 2.0 s nápismi Cleaver a Dominate. Skilly oboch sa tak spúšťajú oveľa častejšie.',
                          'Nová nejlepší obrana proti rally (listopad 2026): Gorgo na sekundárním slotu a formace Pincer 2.0 s nápisy Cleaver a Dominate. Skilly obou se tak spouštějí mnohem častěji.',
                          'The new best defense against rallies (November 2026): Gorgo in the secondary slot and the Pincer 2.0 formation with the Cleaver and Dominate inscriptions. Both commanders’ skills trigger far more often this way.')},
                {'primary': 'Selim I', 'secondary': 'Gorgo', 'troops': INF,
                 'why': t('Nový pešiak na garrison (november 2026), zostava ako Tokugawa + Gorgo s Pincer 2.0. Pridáva protiútok, preto lepšie obstojí aj proti swarmu. Do poľa sa nehodí – v poli sú jeho skilly hlavne štíty. Zatiaľ bez veľkých testov.',
                          'Nový pěšák na garrison (listopad 2026), sestava jako Tokugawa + Gorgo s Pincer 2.0. Přidává protiútok, proto lépe obstojí i proti swarmu. Do pole se nehodí – v poli jsou jeho skilly hlavně štíty. Zatím bez velkých testů.',
                          'A new infantry garrison commander (November 2026), set up like Tokugawa + Gorgo with Pincer 2.0. He adds counterattack, so he also holds up better against swarms. Not for the field – there his skills are mostly shields. No extensive tests yet.')},
                {'primary': 'Selim I', 'secondary': 'Tokugawa Ieyasu', 'troops': INF,
                 'why': t('Selim proti rally – pár, ktorý odporúča aj samotná hra. Zatiaľ len prvé odhady bez testov; proti swarmu je lepší Selim s Gorgo.',
                          'Selim proti rally – pár, který doporučuje i samotná hra. Zatím jen první odhady bez testů; proti swarmu je lepší Selim s Gorgo.',
                          'Selim against rallies – the pair the game itself recommends. Only first estimates without tests so far, against swarms Selim with Gorgo is better.')},
                {'primary': 'Gorgo', 'secondary': 'Tokugawa Ieyasu', 'troops': INF,
                 'why': t('Doterajšia klasika proti rally. Od novembra 2026 je silnejšie opačné poradie – Tokugawa primárny, Gorgo sekundárna. Proti swarmu slabá.',
                          'Dosavadní klasika proti rally. Od listopadu 2026 je silnější opačné pořadí – Tokugawa primární, Gorgo sekundární. Proti swarmu slabá.',
                          'The classic anti-rally pair so far. Since November 2026 the reverse order is stronger – Tokugawa primary, Gorgo secondary. Weak against swarms.')},
                {'primary': 'Gorgo', 'secondary': 'Hector', 'troops': INF,
                 'why': t('Proti rally rovnako dobrá ako s Tokugawom a znesie aj trochu miešané posily, keď treba udržať vlajku.',
                          'Proti rally stejně dobrá jako s Tokugawou a snese i trochu smíšené posily, když je potřeba udržet vlajku.',
                          'As good against rallies as with Tokugawa, and it tolerates somewhat mixed reinforcements when you need to hold a flag.')},
                {'primary': 'Attila', 'secondary': 'David IV', 'troops': CAV,
                 'why': t('Najlepšia obrana proti swarmu a najuniverzálnejšia. Attilu sa nedá umlčať. Proti novým jazdeckým rally a pechote s Pincer 2.0 slabne.',
                          'Nejlepší obrana proti swarmu a nejuniverzálnější. Attilu nelze umlčet. Proti novým jízdním rally a pěchotě s Pincer 2.0 slábne.',
                          'The best defense against swarms and the most versatile. Attila can’t be silenced. Weakens against the new cavalry rallies and infantry with Pincer 2.0.')},
                {'primary': 'Hayam Wuruk', 'secondary': 'Hector', 'troops': ARCH,
                 'why': t('Meta lukostrelecký garrison proti rally jeden na jedného, hlavne proti pechote. Proti swarmu a jazdeckým rally slabý.',
                          'Meta lučištnický garrison proti rally jeden na jednoho, hlavně proti pěchotě. Proti swarmu a jízdním rally slabý.',
                          'The meta archer garrison against one-on-one rallies, mainly against infantry. Weak against swarms and cavalry rallies.')},
                {'primary': 'David IV', 'secondary': 'Hector', 'troops': CAV,
                 'why': t('Proti rally jeden na jedného, keď ti nehrozí swarm. David potrebuje sekundárneho s combo útokom.',
                          'Proti rally jeden na jednoho, když ti nehrozí swarm. David potřebuje sekundárního s combo útokem.',
                          'Against one-on-one rallies when you’re not at risk of a swarm. David needs a secondary with a combo attack.')},
                {'primary': 'Hayam Wuruk', 'secondary': 'Choe Yeong', 'troops': ARCH,
                 'why': t('Choe Yeong lieči a pridá protiútok, takže armáda obstojí aj proti swarmu. S Hayam + Hector najlepší lukostrelecký garrison proti rally, jazdecký rally Subutai + William Marshal ho však rozbije.',
                          'Choe Yeong léčí a přidá protiútok, takže armáda obstojí i proti swarmu. S Hayam + Hector nejlepší lučištnický garrison proti rally, jízdní rally Subutai + William Marshal ho ale rozbije.',
                          'Choe Yeong heals and adds counterattack, so the march holds up against swarms too. Along with Hayam + Hector the best archer garrison against rallies, but the Subutai + William Marshal cavalry rally breaks it.')},
                {'primary': 'Heraclius', 'secondary': 'Matthias I', 'troops': t('zmiešané, iba mesto', 'smíšené, jen město', 'mixed, city only'),
                 'why': t('Najlepšia obrana mesta proti swarmu – v meste leadership skilly fungujú so zmiešanými jednotkami. Matthias patrí len do mesta, na vlajky, pevnosti ani priesmyky nie.',
                          'Nejlepší obrana města proti swarmu – ve městě leadership skilly fungují se smíšenými jednotkami. Matthias patří jen do města, na vlajky, pevnosti ani průsmyky ne.',
                          'The best city defense against swarms – in the city, leadership skills work with mixed troops. Matthias belongs only in the city, not on flags, fortresses or passes.')},
                {'primary': 'Gorgo', 'secondary': 'Charles Martel', 'troops': INF,
                 'why': t('Trestá swarm silným protiútokom, proti rally však prehráva.',
                          'Trestá swarm silným protiútokem, proti rally ale prohrává.',
                          'Punishes swarms with a strong counterattack, but loses to rallies.')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Swarm = veľa samostatných armád naraz na jeden cieľ. Dnes ho používajú kráľovstvá vo všetkých seedoch, preto maj v zálohe aj pár proti swarmu.',
                  'Swarm = hodně samostatných armád najednou na jeden cíl. Dnes ho používají království ve všech seedech, proto měj v záloze i pár proti swarmu.',
                  'Swarm = many separate marches hitting one target at once. Kingdoms in every seed use it today, so keep an anti-swarm pair in reserve too.'),
                t('Miešané garrisony na vlajkách a budovách (napríklad s Heracliom) dnes rýchlo padajú. Výnimkou je mesto s Matthiasom I.',
                  'Smíšené garrisony na vlajkách a budovách (například s Heracliem) dnes rychle padají. Výjimkou je město s Matthiasem I.',
                  'Mixed garrisons on flags and buildings (for example with Heraclius) fall quickly these days. The exception is the city with Matthias I.'),
                t('V KvK s artefaktmi je najlepšia Gorgo + David IV s formáciou Arch.',
                  'V KvK s artefakty je nejlepší Gorgo + David IV s formací Arch.',
                  'In KvKs with artifacts, Gorgo + David IV with the Arch formation is the best.'),
            ]),
            ('sources', [CH_INF_GARRISON, CH_SELIM, ST_YI_TO_SELIM, CH_SWARM, CH_GARRISON, CH_LEADERSHIP, CH_RALLY, CH_TRAP, CH_CITY]),
        ],
    },
    {
        'slug': 'pary-pre-rally',
        'specialty': 'conquering',
        'title': t('Páry commanderov pre rally', 'Páry commanderů pro rally', 'Commander pairs for rally'),
        'blocks': [
            ('p', t(
                'Útoky na pevnosti, vlajky a mestá. Rally páry stoja na talentoch Conquering a s Williamom Marshalom je opäť silný aj jazdecký rally.',
                'Útoky na pevnosti, vlajky a města. Rally páry stojí na talentech Conquering a s Williamem Marshalem je opět silný i jízdní rally.',
                'Attacks on fortresses, flags and cities. Rally pairs are built on Conquering talents, and with William Marshal the cavalry rally is strong again too.',
            )),
            ('note',),
            ('pairs', WITH_TROOPS, [
                {'primary': 'Subutai', 'secondary': 'William Marshal', 'troops': CAV,
                 'why': t('Prvý skutočný combo pár na jazdecký rally. V testoch porazil lukostrelecké garrisony aj David IV + Hector, proti Gorgo + Tokugawa skončil zhruba nerozhodne.',
                          'První skutečný combo pár na jízdní rally. V testech porazil lučištnické garrisony i David IV + Hector, proti Gorgo + Tokugawa skončil zhruba nastejno.',
                          'The first true combo pair for cavalry rallies. In tests it beat archer garrisons and David IV + Hector, and ended roughly even against Gorgo + Tokugawa.')},
                {'primary': 'Attila', 'secondary': 'William Marshal', 'troops': CAV,
                 'why': t('Na protiútoky a ciele, na ktoré ide swarm. Silný proti lukostreleckým garrisonom (Hayam Wuruk), proti Gorgovi a David IV + Hector slabší.',
                          'Na protiútoky a cíle, na které jde swarm. Silný proti lučištnickým garrisonům (Hayam Wuruk), proti Gorgovi a David IV + Hector slabší.',
                          'For counterattacks and targets a swarm is heading for. Strong against archer garrisons (Hayam Wuruk), weaker against Gorgo and David IV + Hector.')},
                {'primary': 'Attila', 'secondary': 'Subutai', 'troops': CAV,
                 'why': t('Staršia osvedčená voľba na jazdecký rally.',
                          'Starší osvědčená volba pro jízdní rally.',
                          'An older, proven choice for cavalry rallies.')},
                {'primary': 'Ivar the Boneless', 'secondary': 'Bai Qi', 'troops': INF,
                 'why': t('Ivar má efekty proti combu a proti jazde, Bai Qi pridá plošné poškodenie. Funguje aj Sun Tzu Prime + Ivar.',
                          'Ivar má efekty proti combu a proti jízdě, Bai Qi přidá plošné poškození. Funguje i Sun Tzu Prime + Ivar.',
                          'Ivar has anti-combo and anti-cavalry effects, Bai Qi adds AoE damage. Sun Tzu Prime + Ivar works too.')},
                {'primary': 'Shapur I', 'secondary': 'Ashurbanipal', 'troops': ARCH,
                 'why': t('Meta lukostrelecký rally. Ashurbanipalova expertíza pri každom aktívnom skille spúšťa Shapurov rage a skill poškodenie. Proti garrisonom Gorgo s formáciou Pincer 2.0 už končí zhruba nerozhodne.',
                          'Meta lučištnický rally. Ashurbanipalova expertíza při každém aktivním skillu spouští Shapurův rage a skill poškození. Proti garrisonům Gorgo s formací Pincer 2.0 už končí zhruba nastejno.',
                          'The meta archer rally. Ashurbanipal’s expertise triggers Shapur’s rage and skill damage with every active skill. Against Gorgo garrisons with the Pincer 2.0 formation it now ends roughly even.')},
                {'primary': 'Nebuchadnezzar II', 'secondary': 'Gilgamesh', 'troops': ARCH,
                 'why': t('Gilgamesh znižuje liečenie a obranu cieľa, takže rozbije garrison postavený na liečení.',
                          'Gilgamesh snižuje léčení a obranu cíle, takže rozbije garrison postavený na léčení.',
                          'Gilgamesh lowers the target’s healing and defense, so he breaks a garrison built on healing.')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Rally commander dostáva talenty Conquering, pri jazde Cavalry + Conquering + Combo.',
                  'Rally commander dostává talenty Conquering, u jízdy Cavalry + Conquering + Combo.',
                  'A rally commander gets Conquering talents, for cavalry Cavalry + Conquering + Combo.'),
                t('William Marshal pri útoku na mesto alebo pevnosť spôsobí lukostrelcom o 25 % viac poškodenia a sám dostáva o 10 % menej.',
                  'William Marshal při útoku na město nebo pevnost způsobí lučištníkům o 25 % víc poškození a sám dostává o 10 % méně.',
                  'When attacking a city or fortress, William Marshal deals 25% more damage to archers and takes 10% less himself.'),
                t('Ivan IV sa na rally nehodí, všetky jeho skilly fungujú len v poli.',
                  'Ivan IV se na rally nehodí, všechny jeho skilly fungují jen v poli.',
                  'Ivan IV isn’t suited to rallies, all his skills only work in the field.'),
            ]),
            ('sources', [CH_RALLY, CH_MARSHAL_RALLY, CH_WEDGE, CH_SWARM, CH_SHAPUR, CH_IVAN, AC_TIERS, ('AllClash: William Marshal Builds (08/2026)', 'https://www.allclash.com/best-william-marshal-builds-talent-tree-skill-order-best-pairing-in-rise-of-kingdoms/')]),
        ],
    },
    {
        'slug': 'pary-na-barbarov-a-pevnosti',
        'specialty': 'peacekeeping',
        'title': t('Páry commanderov na barbarov a pevnosti', 'Páry commanderů na barbary a pevnosti',
                   'Commander pairs for barbarians and forts'),
        'blocks': [
            ('p', t(
                'PvE páry na barbarov, barbarské pevnosti a levelovanie commanderov. Väčšina je dostupná aj bez míňania peňazí.',
                'PvE páry na barbary, barbarské pevnosti a levelování commanderů. Většina je dostupná i bez utrácení peněz.',
                'PvE pairs for barbarians, barbarian forts and leveling commanders. Most are available without spending money.',
            )),
            ('note',),
            ('pairs', WITH_TROOPS, [
                {'primary': 'Minamoto', 'secondary': 'Cao Cao', 'troops': t('pevnosti', 'pevnosti', 'forts'),
                 'why': t('Peacekeeping talenty a silný úder na jeden cieľ. Najlacnejší legendárny commander, investuj však len pred Season of Conquest.',
                          'Peacekeeping talenty a silný úder na jeden cíl. Nejlevnější legendární commander, investuj ale jen před Season of Conquest.',
                          'The Peacekeeping talents and a strong single-target hit. The cheapest legendary commander, but invest only before Season of Conquest.')},
                {'primary': 'Boudica', 'secondary': 'Aethelflaed', 'troops': t('pevnosti aj barbari', 'pevnosti i barbaři', 'forts and barbarians'),
                 'why': t('Silné skilly a bonusy proti barbarom. Aethelflaed kúpiš v obchode Expedície.',
                          'Silné skilly a bonusy proti barbarům. Aethelflaed koupíš v obchodě Expedice.',
                          'Strong skills and bonuses against barbarians. You can buy Aethelflaed in the Expedition shop.')},
                {'primary': 'Belisarius', 'secondary': 'Cao Cao', 'troops': t('pevnosti aj barbari', 'pevnosti i barbaři', 'forts and barbarians'),
                 'why': t('Lacná a rýchla jazdecká voľba.',
                          'Levná a rychlá jízdní volba.',
                          'A cheap and fast cavalry option.')},
                {'primary': 'Aethelflaed', 'secondary': 'Lohar', 'troops': t('barbari, levelovanie', 'barbaři, levelování', 'barbarians, leveling'),
                 'why': t('Lohar dáva +35 % poškodenia barbarom a +70 % EXP. Nechaj ho na sekundárnom slote, Aethelflaed má lepší talentový strom.',
                          'Lohar dává +35 % poškození barbarům a +70 % EXP. Nech ho na sekundárním slotu, Aethelflaed má lepší talentový strom.',
                          'Lohar gives +35% damage to barbarians and +70% EXP. Keep him in the secondary slot, Aethelflaed has the better talent tree.')},
                {'primary': 'Boudica', 'secondary': 'Lohar', 'troops': t('barbari', 'barbaři', 'barbarians'),
                 'why': t('Boudica obnovuje rage a lieči, vydrží dlhé série útokov.',
                          'Boudica obnovuje rage a léčí, vydrží dlouhé série útoků.',
                          'Boudica restores rage and heals, so she lasts through long chains of attacks.')},
                {'primary': 'Yi Seong-Gye', 'secondary': t('ktokoľvek', 'kdokoli', 'anyone'), 'troops': t('barbari', 'barbaři', 'barbarians'),
                 'why': t('Kruhový plošný útok zasiahne viac barbarov za cenu jedného útoku.',
                          'Kruhový plošný útok zasáhne víc barbarů za cenu jednoho útoku.',
                          'The circular AoE attack hits more barbarians for the cost of one attack.')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Talenty Peacekeeping znižujú cenu AP za útok na barbarov.',
                  'Talenty Peacekeeping snižují cenu AP za útok na barbary.',
                  'Peacekeeping talents lower the AP cost of attacking barbarians.'),
                t('Commandera, ktorého práve levelíš, daj na sekundárny slot.',
                  'Commandera, kterého právě levelíš, dej na sekundární slot.',
                  'Put the commander you’re leveling in the secondary slot.'),
                t('Lohara získaš z eventu Lohar’s Trial.',
                  'Lohara získáš z eventu Lohar’s Trial.',
                  'You get Lohar from the Lohar’s Trial event.'),
                t('Zlaté hlavy nemíňaj na commanderov, ktorí slúžia len na pevnosti.',
                  'Zlaté hlavy neutrácej za commandery, kteří slouží jen na pevnosti.',
                  'Don’t spend gold heads on commanders that are only for forts.'),
            ]),
            ('sources', [AC_TIERS, ('Heaven Guardian: Barbarians and Forts Guide (10/2026)', 'https://heaven-guardian.com/rise-of-kingdoms-dominate-barbarians-forts-guide/'), ('Rise of Kingdoms Guides: Lohar', 'https://riseofkingdomsguides.com/talent-tree/lohar/')]),
        ],
    },
    {
        'slug': 'pary-pre-f2p-a-zaciatok',
        'title': t('Páry commanderov pre F2P a začiatok hry', 'Páry commanderů pro F2P a začátek hry', 'Commander pairs for F2P and early game'),
        'blocks': [
            ('p', t(
                'Páry bez zlatých hláv a veľkých nákupov, s ktorými prežiješ prvé KvK. Neskôr ich nahradia legendárni commanderi.',
                'Páry bez zlatých hlav a velkých nákupů, se kterými přežiješ první KvK. Později je nahradí legendární commandeři.',
                'Pairs without gold heads or big purchases that get you through your first KvK. Legendary commanders replace them later.',
            )),
            ('note',),
            ('pairs', ['primary', 'secondary', 'troops', 'why'], [
                {'primary': 'Sun Tzu', 'secondary': 'Aethelflaed', 'troops': INF,
                 'why': t('Plošné debuffy a Sun Tzuove plošné skilly. Aethelflaed z obchodu Expedície, Sun Tzu je epický.',
                          'Plošné debuffy a Sun Tzuovy plošné skilly. Aethelflaed z obchodu Expedice, Sun Tzu je epický.',
                          'AoE debuffs and Sun Tzu’s AoE skills. Aethelflaed comes from the Expedition shop, Sun Tzu is epic.')},
                {'primary': 'Bjorn Ironside', 'secondary': 'Sun Tzu', 'troops': INF,
                 'why': t('Najdostupnejší PvP pár na začiatok, dvaja epickí commanderi. Bjorn spraví cieľ zraniteľnejším a Sun Tzu udrie silnejšie.',
                          'Nejdostupnější PvP pár na začátek, dva epičtí commandeři. Bjorn udělá cíl zranitelnějším a Sun Tzu udeří silněji.',
                          'The most accessible PvP pair to start with, two epic commanders. Bjorn makes the target more vulnerable and Sun Tzu hits harder.')},
                {'primary': 'Charles Martel', 'secondary': 'Sun Tzu', 'troops': INF,
                 'why': t('Odolný Martel a plošné poškodenie Sun Tzua. Silné v KvK1–2, investuj len pred Season of Conquest.',
                          'Odolný Martel a plošné poškození Sun Tzua. Silné v KvK1–2, investuj jen před Season of Conquest.',
                          'Tanky Martel and Sun Tzu’s AoE damage. Strong in KvK1–2, invest only before Season of Conquest.')},
                {'primary': 'Richard', 'secondary': 'Joan of Arc', 'troops': INF,
                 'why': t('Odolná armáda na pole. Epická Joan of Arc pridá krátke buffy a rage.',
                          'Odolná armáda na pole. Epická Joan of Arc přidá krátké buffy a rage.',
                          'A tanky field march. The epic Joan of Arc adds short buffs and rage.')},
                {'primary': 'Pelagius', 'secondary': 'Baibars', 'troops': CAV,
                 'why': t('Lacná jazda na začiatok z epických commanderov.',
                          'Levná jízda na začátek z epických commanderů.',
                          'Cheap starter cavalry from epic commanders.')},
                {'primary': 'Yi Seong-Gye', 'secondary': 'Imhotep / El Cid', 'troops': ARCH,
                 'why': t('Yi Seong-Gye je dlhodobá investícia použiteľná v každej fáze KvK a neskôr sekunduje Qin Shi Huangovi.',
                          'Yi Seong-Gye je dlouhodobá investice použitelná v každé fázi KvK a později sekunduje Qin Shi Huangovi.',
                          'Yi Seong-Gye is a long-term investment usable in every KvK phase, and later he plays secondary to Qin Shi Huang.')},
            ]),
            ('h2', t('Na koho sa sústrediť podľa fázy KvK', 'Na koho se soustředit podle fáze KvK', 'Who to focus on by KvK phase')),
            ('lineups', [
                ('KvK1', [('Sun Tzu',), ('Yi Seong-Gye',), ('Richard',), ('Charles Martel',)]),
                ('KvK2', [('Alexander the Great',), ('Saladin',), ('Yi Seong-Gye',), ('Charles Martel',)]),
                ('KvK3', [('Alexander the Great',), ('Yi Seong-Gye',), ('Saladin',), ('Edward of Woodstock',)]),
            ]),
            ('sources', [LD_PAIRS, ('LootBar: KvK Tier List 2026', 'https://www.lootbar.com/blog/en/rise-of-kingdoms-2026-kvk-tier-list.html'), RKG_PAIRS]),
        ],
    },
    {
        'slug': 'pary-na-zber-surovin',
        'specialty': 'gathering',
        'title': t('Páry commanderov na zber surovín', 'Páry commanderů na sběr surovin', 'Commander pairs for gathering'),
        'blocks': [
            ('p', t(
                'Zberači pre hlavný účet aj farmy. Najviac prinesú tí, ktorí po dokončení zberu pridajú suroviny navyše. Na zber posielaj obliehacie jednotky.',
                'Sběrači pro hlavní účet i farmy. Nejvíc přinesou ti, kteří po dokončení sběru přidají suroviny navíc. Na sběr posílej obléhací jednotky.',
                'Gatherers for your main account and farms. The best are the ones that add extra resources when gathering finishes. Send siege units to gather.',
            )),
            ('note',),
            ('pairs', ['primary', 'secondary', 'why'], [
                # Gether: highlight commanders with extra resources after gathering (skills checked on rokstats, 10/2026)
                {'primary': 'Constance', 'secondary': 'Matilda of Flanders',
                 'why': t('Obe pridajú suroviny navyše po dokončení zberu: Constance až 10 % (skill Queen of Sicily na 5. leveli), Matilda 10 % z expertízy. Constance kúpiš v obchode Expedície.',
                          'Obě přidají suroviny navíc po dokončení sběru: Constance až 10 % (skill Queen of Sicily na 5. levelu), Matilda 10 % z expertízy. Constance koupíš v obchodě Expedice.',
                          'Both add extra resources when gathering finishes: Constance up to 10% (Queen of Sicily skill at level 5), Matilda 10% from her expertise. You can buy Constance in the Expedition shop.')},
                {'primary': 'Pepin III', 'secondary': 'Seondeok',
                 'why': t('Legendárni zberači, obaja s expertízou dávajú +10 % surovín po dokončení zberu. Seondeok pridá obliehacím jednotkám +30 % nosnosť.',
                          'Legendární sběrači, oba s expertízou dávají +10 % surovin po dokončení sběru. Seondeok přidá obléhacím jednotkám +30 % nosnost.',
                          'Legendary gatherers, with expertise both give +10% resources when gathering finishes. Seondeok adds +30% load to siege units.')},
                {'primary': 'Casimir III', 'secondary': t('ktokoľvek', 'kdokoli', 'anyone'),
                 'why': t('+20 % rýchlosť zberu, navyše na zlate, a +15 % kapacita.',
                          '+20 % rychlost sběru, navíc na zlatě, a +15 % kapacita.',
                          '+20% gathering speed, even more on gold, and +15% capacity.')},
                {'primary': 'Yahya ibn Khalid', 'secondary': t('ktokoľvek', 'kdokoli', 'anyone'),
                 'why': t('Najnovší zberač (júl 2026) zameraný na zlato.',
                          'Nejnovější sběrač (červenec 2026) zaměřený na zlato.',
                          'The newest gatherer (July 2026), focused on gold.')},
            ]),
            ('h2', t('Tipy', 'Tipy', 'Tips')),
            ('ul', [
                t('Zberača dostaň aspoň na level 37 – odomkne sa talent Superior Tools (približne +25 % rýchlosť zberu).',
                  'Sběrače dostaň aspoň na level 37 – odemkne se talent Superior Tools (přibližně +25 % rychlost sběru).',
                  'Get a gatherer to at least level 37 – that unlocks the Superior Tools talent (about +25% gathering speed).'),
                t('Skill na suroviny navyše po zbere majú len Constance, Matilda of Flanders, Pepin III a Seondeok. Cleopatra, Ishida, Yahya ani Casimir tento skill nemajú.',
                  'Skill na suroviny navíc po sběru mají jen Constance, Matilda of Flanders, Pepin III a Seondeok. Cleopatra, Ishida, Yahya ani Casimir tento skill nemají.',
                  'Only Constance, Matilda of Flanders, Pepin III and Seondeok have a skill for extra resources after gathering. Cleopatra, Ishida, Yahya and Casimir don’t have it.'),
                t('Talent The More The Better v strome Gathering pridáva suroviny po zbere každému zberačovi.',
                  'Talent The More The Better ve stromu Gathering přidává suroviny po sběru každému sběrači.',
                  'The Gathering tree talent The More The Better adds resources after gathering for every gatherer.'),
            ]),
            ('sources', [AC_TIERS, (t('ROK Stats: Commanders (skilly z herného klienta, 10/2026)', 'ROK Stats: Commanders (skilly z herného klienta, 10/2026)',
                            'ROK Stats: Commanders (skills from the game client, 10/2026)'), 'https://app.rokstats.online/commanders'),
                         ('Rise of Kingdoms Guides: Farming and Gathering', 'https://riseofkingdomsguides.com/farminggathering-guide/'), ('AllClash: Yahya ibn Khalid Builds (07/2026)', 'https://www.allclash.com/best-yahya-ibn-khalid-builds-talent-tree-skill-order-best-pairing-in-rise-of-kingdoms/')]),
        ],
    },
]
