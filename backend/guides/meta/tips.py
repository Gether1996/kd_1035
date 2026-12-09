"""Tips and tricks (category Tipy a triky, Gether 10. 10. 2026). Not part of the monthly meta update – each trick is
checked against its dated source when it is added.

Write every text yourself in SK and CZ – facts from the sources listed in each guide, never copied prose. Sources are
named only in the sources list, never in the text (Gether, 10. 10. 2026).
"""

from .render import t

CATEGORY = 'tipy'
# no "Stav k …" and no dates in tips and tricks (Gether, 10. 10. 2026)
VERIFIED = None
NOTE = t('Triky fungujú, kým ich Lilith nezmení – pred väčšou akciou ich over na malom počte jednotiek.',
         'Triky fungují, dokud je Lilith nezmění – před větší akcí je ověř na malém počtu jednotek.')  # fmt: skip

CH_SIEGE = ('WarDaddyChadski: 52 Days of Speed Ups For Free? Use this Old Trick',
            'https://www.youtube.com/watch?v=h1PRC3mPSSI')  # fmt: skip
YT = 'https://www.youtube.com/watch?v='
STTUU_TRASH = ('Sttuu: HUGE Value Strategy for One Man’s Trash', YT + 'Y-6j81pYjug')
STTUU_SPEEDUPS = ('Sttuu: Stop Wasting Speed-ups! The Math Most Players Get Wrong', YT + 'sdQoGspNsoQ')
STTUU_BIRTHDAY = ('Sttuu: Too Many RoK Players Are Sleeping on This', YT + '2GlARLxYI5M')
STTUU_SETTINGS = ('Sttuu: Most Players Are Using the Wrong Combat Settings', YT + 'Py6yVF1qwkM')
STTUU_TIPS = ('Sttuu: 20 Tips and Tricks That Make a HUGE Difference', YT + 'N6yQuWNsWZU')
STTUU_LESSONS = ('Sttuu: Even Experienced Players Learn These Lessons the Hard Way', YT + 'XBD_j0D-k3Q')
CHIS_ARMS = ('Chisgule Gaming: Arms Training Guide to 1st', YT + 'q4jCY9dVCaY')
CHIS_ARMS_ORDER = ('Chisgule Gaming: Copy this exact Arms Training Order', YT + 'VtJaNg2Na0I')
CHIS_HOLY = ('Chisgule Gaming: Shocking Gem Value of Holy Knights Treasure', YT + 'gJfbc44gTSQ')
CHIS_MATERIALS = ('Chisgule Gaming: Get More Materials NOW', YT + '7cvT0K-dUus')
CHIS_TRANSMUTE = ('Chisgule Gaming: Save Transmutation Crystals', YT + 'hO870US6AH8')
CHIS_ARMAMENT = ('Chisgule Gaming: Don’t make this armament mistake', YT + 'NmtyQ9YcWhI')
CHIS_MIGRATION = ('Chisgule Gaming: Top 8 Migration Mistakes', YT + 'yQfN2Vome9E')
CHIS_SLEEPER = ('Chisgule Gaming: Sleeper Accounts in Rise of Kingdoms', YT + 'WzPDjn5Y4uc')
CHIS_SPEEDUPS = ('Chisgule Gaming: All ways to get Speedups in Rise of Kingdoms', YT + '3avRwxToaVU')
CHIS_NEW = ('Chisgule Gaming: 16+ New Player Tips and Tricks', YT + 'UDZOvNAra8s')
# no published source – Gether's own routine, confirmed in game (10. 10. 2026)
GETHER = (t('Gether, R4 KD 1035 – overené v hre', 'Gether, R4 KD 1035 – ověřeno ve hře'), '')

GUIDES = [
    {
        'slug': 'speedupy-za-nepotrebne-siege',
        'title': t('Speedupy za nepotrebné siege jednotky', 'Speedupy za nepotřebné siege jednotky'),
        'blocks': [
            ('p', t(
                'Siege, ktoré v pochodoch nepoužiješ, premeníš na tréningové speedupy a suroviny a časť jednotiek dostaneš späť. '
                'Stačí plný hospital a kamarát v inej aliancii.',
                'Siege, které v pochodech nepoužiješ, proměníš na tréninkové speedupy a suroviny a část jednotek dostaneš zpět. '
                'Stačí plný hospital a kamarád v jiné alianci.',
            )),
            ('note',),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Naplň hospital</strong> úplne do posledného miesta. Jednotky, ktoré sa doň už nezmestia, zomrú – o to tu ide.',
                  '<strong>Naplň hospital</strong> úplně do posledního místa. Jednotky, které se do něj už nevejdou, zemřou – o to tu jde.'),
                t('<strong>Ty ostaň vo svojej aliancii.</strong> Kamarát z nej odíde a pridá sa do inej, aby mohol útočiť na tvoje pochody.',
                  '<strong>Ty zůstaň ve své alianci.</strong> Kamarád z ní odejde a přidá se do jiné, aby mohl útočit na tvoje pochody.'),
                t('<strong>Pošli siege pochody na surovinový bod</strong> a nechaj kamaráta, nech ich tam porazí.',
                  '<strong>Pošli siege pochody na surovinový bod</strong> a nech kamaráda, ať je tam porazí.'),
                t('<strong>Počkaj na pomoc aliancie.</strong> Po stratách sa v aliancii sama objaví žiadosť o pomoc. Keď ju spojenci odkliknú (zhruba 15-krát), príde ti karavána s balíkom First Aid: tréningové speedupy, suroviny a časť jednotiek.',
                  '<strong>Počkej na pomoc aliance.</strong> Po ztrátách se v alianci sama objeví žádost o pomoc. Když ji spojenci odkliknou (zhruba 15krát), přijde ti karavana s balíčkem First Aid: tréninkové speedupy, suroviny a část jednotek.'),
                t('<strong>Opakuj</strong> asi 5–6-krát za deň. Odmena sa počas dňa zmenšuje, takže pri veľkom počte siege pokračuj po dennom resete.',
                  '<strong>Opakuj</strong> asi 5–6krát za den. Odměna se během dne zmenšuje, takže při velkém počtu siege pokračuj po denním resetu.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Hráčka, ktorá takto prišla zhruba o 300 000 – 400 000 siege, získala spolu asi 52 dní tréningových speedupov.',
                  'Hráčka, která takhle přišla zhruba o 300 000 – 400 000 siege, získala dohromady asi 52 dní tréninkových speedupů.'),
                t('Siege sa oplatí trénovať každý deň kvôli denným úlohám – T4 je lacná. Čo potom v pochodoch nepoužiješ, premeníš týmto spôsobom na speedupy.',
                  'Siege se vyplatí trénovat každý den kvůli denním úkolům – T4 je levná. Co pak v pochodech nepoužiješ, proměníš tímto způsobem na speedupy.'),
                t('Nepotrebné siege dvíhajú silu účtu aj kráľovstva, podľa ktorej sa páruje KvK. T5 siege má rovnakú silu ako T5 jazda.',
                  'Nepotřebné siege zvedají sílu účtu i království, podle které se páruje KvK. T5 siege má stejnou sílu jako T5 jízda.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Mŕtve jednotky sú preč natrvalo. Ak siege pochod používaš, nechaj si toľko jednotiek, koľko naň treba.',
                  'Mrtvé jednotky jsou pryč natrvalo. Pokud siege pochod používáš, nech si tolik jednotek, kolik na něj potřebuješ.'),
                t('Kým je hospital plný, zomierajú aj jednotky zranené v iných bojoch. Rob to, keď je pokoj, a potom jednotky v hospitali vylieč.',
                  'Dokud je hospital plný, umírají i jednotky zraněné v jiných bojích. Dělej to, když je klid, a potom jednotky v hospitalu vyleč.'),
            ]),
            ('sources', [CH_SIEGE]),
        ],
    },
    {
        # confirmed in game by Gether (10. 10. 2026): the account with 90 %+ of the damage gets the full rewards;
        # his split: main 210k + farm 15k, or farm 20k + main 240k; the fort level does not matter
        'slug': 'maximum-speedupov-z-fortov',
        'specialty': 'barbarian-fort',
        'title': t('Maximum speedupov z fortov s vlastnou farmou', 'Maximum speedupů z fortů s vlastní farmou'),
        'blocks': [
            ('p', t(
                'Návod, ako robiť barbarské forty sám s vlastnou farmou a dostať z nich čo najviac speedupov.',
                'Návod, jak dělat barbarské forty sám s vlastní farmou a dostat z nich co nejvíc speedupů.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Rally môže založiť main aj farma</strong>, druhý účet sa doň pridá. Na úrovni fortu nezáleží.',
                  '<strong>Rally může založit main i farma</strong>, druhý účet se do ní přidá. Na úrovni fortu nezáleží.'),
                t('<strong>Main musí spraviť aspoň 90 % damage.</strong> Farma pošle len malú armádu, main skoro všetko. Iba tak má main maximálne odmeny.',
                  '<strong>Main musí udělat aspoň 90 % damage.</strong> Farma pošle jen malou armádu, main skoro všechno. Jen tak má main maximální odměny.'),
                t('<strong>Main zakladá:</strong> main pošle 210 000 jednotiek, farma pridá 15 000.',
                  '<strong>Main zakládá:</strong> main pošle 210 000 jednotek, farma přidá 15 000.'),
                t('<strong>Farma zakladá:</strong> farma pošle 20 000 jednotiek, main pridá 240 000.',
                  '<strong>Farma zakládá:</strong> farma pošle 20 000 jednotek, main přidá 240 000.'),
            ]),
            # Gether's screenshots from the game (10. 10. 2026)
            ('figure', 'fort-rally-main-zaklada.webp', t('Main zakladá: main 216 300 jednotiek, farma 16 000.',
                                                       'Main zakládá: main 216 300 jednotek, farma 16 000.')),
            ('figure', 'fort-rally-farma-zaklada.webp', t('Farma zakladá: farma 20 000 jednotiek, main 246 000.',
                                                        'Farma zakládá: farma 20 000 jednotek, main 246 000.')),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Na fort sa bežne chodí aspoň so 400 000 jednotkami. S menšou armádou sú straty väčšie, zranení idú do hospitalu a ten sa plní rýchlejšie.',
                  'Na fort se běžně chodí nejméně se 400 000 jednotkami. S menší armádou jsou ztráty větší, zranění jdou do hospitalu a ten se plní rychleji.'),
                t('Výmenou za to dostane main z každého fortu maximum speedupov, aké sa dá získať, a väčšinou aj AP flašky alebo gold key.',
                  'Na oplátku dostane main z každého fortu maximum speedupů, jaké se dá získat, a většinou i AP flašky nebo gold key.'),
            ]),
            ('rewards', [
                ('speedup', t('Speedupy – maximum za fort', 'Speedupy – maximum za fort')),
                ('ap-potion', t('AP flašky', 'AP flašky')),
                ('gold-key', t('Gold key', 'Gold key')),
            ]),
            ('figure', 'fort-report-94.webp', t('Report: main spravil 94 % damage a dostal odmeny Tier 10.',
                                              'Report: main udělal 94 % damage a dostal odměny Tier 10.')),
            ('sources', [GETHER]),
        ],
    },
    {
        'slug': 'speedupy-na-one-mans-trash',
        'title': t('Stavebné a výskumné speedupy na tréningové', 'Stavební a výzkumné speedupy na tréninkové'),
        'blocks': [
            ('p', t(
                'Pred každým Zenith of Power príde event One Man’s Trash. Vymeníš v ňom stavebné a výskumné speedupy za tréningové – oplatí sa šetriť si ich medzi eventmi.',
                'Před každým Zenith of Power přijde event One Man’s Trash. Vyměníš v něm stavební a výzkumné speedupy za tréninkové – vyplatí se šetřit si je mezi eventy.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Medzi eventmi šetri veľké speedupy</strong> (3 h, 8 h, 24 h) na stavbu a výskum. Na bežné stavanie minaj tie, ktorých máš najviac, a nič, čoho máš menej ako 800.',
                  '<strong>Mezi eventy šetři velké speedupy</strong> (3 h, 8 h, 24 h) na stavbu a výzkum. Na běžné stavění utrácej ty, kterých máš nejvíc, a nic, čeho máš méně než 800.'),
                t('<strong>Pozor na okamžitý výskum:</strong> pri 10-hodinovom výskume hra sama vyberie 8 h + 2 × 60 min. Radšej použi 10 × 60 min a osemhodinovku si nechaj na výmenu.',
                  '<strong>Pozor na okamžitý výzkum:</strong> u 10hodinového výzkumu hra sama vybere 8 h + 2 × 60 min. Raději použij 10 × 60 min a osmihodinovku si nech na výměnu.'),
                t('<strong>V evente</strong> dostaneš za každú minútu speedupu jeden Caravan Chit. Limit výmeny platí pre každý druh speedupu zvlášť.',
                  '<strong>V eventu</strong> dostaneš za každou minutu speedupu jeden Caravan Chit. Limit výměny platí pro každý druh speedupu zvlášť.'),
                t('<strong>Za chity kúp 8h tréningové speedupy</strong> so zľavou 75 % – minúta za minútu. Keď ich vyčerpáš, pokračuj na ďalšiu najvyššiu zľavu.',
                  '<strong>Za chity kup 8h tréninkové speedupy</strong> se slevou 75 % – minuta za minutu. Až je vyčerpáš, pokračuj na další nejvyšší slevu.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Event je zhruba raz za 3 mesiace (okolo Veľkej noci, v júni, na výročie v septembri a na Vianoce), takže sa nazbiera dosť speedupov.',
                  'Event je zhruba jednou za 3 měsíce (kolem Velikonoc, v červnu, na výročí v září a o Vánocích), takže se nasbírá dost speedupů.'),
                t('Aj sto dní tréningových speedupov navyše je pre bežný účet veľký zisk.',
                  'I sto dní tréninkových speedupů navíc je pro běžný účet velký zisk.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Liečebné speedupy stoja dva chity za minútu, 24h speedupy a suroviny sa neoplatia.',
                  'Léčebné speedupy stojí dva chity za minutu, 24h speedupy a suroviny se nevyplatí.'),
                t('Nevyužité chity ti ostanú do ďalšieho eventu.', 'Nevyužité chity ti zůstanou do dalšího eventu.'),
            ]),
            ('sources', [STTUU_TRASH]),
        ],
    },
    {
        'slug': 't4-na-zasobu',
        'title': t('Trénuj T4 do zásoby, na T5 ich vylepši', 'Trénuj T4 do zásoby, na T5 je vylepši'),
        'blocks': [
            ('p', t(
                'Sila jednotky nerastie s časom tréningu. Kto trénuje T4 do zásoby a vylepší ich na T5 až počas eventu, dostane za rovnaké speedupy oveľa viac sily.',
                'Síla jednotky neroste s časem tréninku. Kdo trénuje T4 do zásoby a vylepší je na T5 až během eventu, dostane za stejné speedupy mnohem víc síly.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Každý deň trénuj T4</strong> a nechaj ich v meste.', '<strong>Každý den trénuj T4</strong> a nech je ve městě.'),
                t('<strong>Na T5 ich vylepši</strong> počas Zenith of Power, Mightiest Governor alebo pri tréningovom bastióne v KvK. Najviac dostaneš, keď sa bastión a Mightiest Governor stretnú v ten istý deň.',
                  '<strong>Na T5 je vylepši</strong> během Zenith of Power, Mightiest Governor nebo u tréninkového bastionu v KvK. Nejvíc dostaneš, když se bastion a Mightiest Governor sejdou ve stejný den.'),
                t('<strong>Na denné úlohy</strong> typu „natrénuj 2 000 – 3 000 jednotiek“ trénuj T3 – T4 do 24 hodín nestihneš. Keď sa ponáhľaš, T2 so speedupmi sa ti vráti v odmene.',
                  '<strong>Na denní úkoly</strong> typu „natrénuj 2 000 – 3 000 jednotek“ trénuj T3 – T4 do 24 hodin nestihneš. Když spěcháš, T2 se speedupy se ti vrátí v odměně.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('T5 má silu 10, T4 silu 4. Vylepšenie T4 na T5 stojí tretinu času nového T5 tréningu, no dá 60 % jeho sily.',
                  'T5 má sílu 10, T4 sílu 4. Vylepšení T4 na T5 stojí třetinu času nového T5 tréninku, ale dá 60 % jeho síly.'),
                t('T3 na T5 stojí polovicu času za 70 % sily, T2 dve tretiny za 80 %.', 'T3 na T5 stojí polovinu času za 70 % síly, T2 dvě třetiny za 80 %.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('T1 do zásoby netrénuj – vylepšenie na T5 stojí viac speedupov ako nový T5.',
                  'T1 do zásoby netrénuj – vylepšení na T5 stojí víc speedupů než nový T5.'),
                t('Počas KvK a eventov T4 do zásoby netrénuj.', 'Během KvK a eventů T4 do zásoby netrénuj.'),
            ]),
            ('sources', [STTUU_SPEEDUPS]),
        ],
    },
    {
        'slug': 'narodeninovy-balik-lilith-pass',
        'title': t('Narodeninový balík zadarmo cez Lilith Pass', 'Narozeninový balíček zdarma přes Lilith Pass'),
        'blocks': [
            ('p', t(
                'Raz za rok si každý hráč môže vyzdvihnúť narodeninový balík zadarmo. Čím vyšší stupeň Lilith Pass, tým lepší balík.',
                'Jednou za rok si každý hráč může vyzvednout narozeninový balíček zdarma. Čím vyšší stupeň Lilith Pass, tím lepší balíček.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>V mobile:</strong> Obchod → ROK Club → „go to ROK Club“ → na webe menu vľavo hore → Lilith Pass.',
                  '<strong>V mobilu:</strong> Obchod → ROK Club → „go to ROK Club“ → na webu menu vlevo nahoře → Lilith Pass.'),
                t('<strong>Na PC:</strong> vyhľadaj Lilith Pass a prihlás sa rovnako ako do hry.',
                  '<strong>Na PC:</strong> vyhledej Lilith Pass a přihlas se stejně jako do hry.'),
                t('<strong>Nastav si dátum narodenín</strong> a vyzdvihni limitovaný narodeninový balík. Vyber účet, na ktorý ho chceš poslať – príde ti do pošty v hre.',
                  '<strong>Nastav si datum narozenin</strong> a vyzvedni limitovaný narozeninový balíček. Vyber účet, na který ho chceš poslat – přijde ti do pošty ve hře.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Body do Lilith Pass dostávaš aj za obyčajné prihlásenie, nielen za nákupy. Balík je zadarmo na každom stupni.',
                  'Body do Lilith Pass dostáváš i za obyčejné přihlášení, nejen za nákupy. Balíček je zdarma na každém stupni.'),
                t('Na stupni Platinum mal balík 3 000 gemov, 24h speedupy a suroviny.',
                  'Na stupni Platinum měl balíček 3 000 gemů, 24h speedupy a suroviny.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Ďalší balík si vyzdvihneš až o rok, okolo nastaveného dátumu.', 'Další balíček si vyzvedneš až za rok, kolem nastaveného data.'),
            ]),
            ('sources', [STTUU_BIRTHDAY]),
        ],
    },
    {
        'slug': 'nastavenia-boja-bez-misklikov',
        'title': t('Nastavenia boja bez omylných klikov', 'Nastavení boje bez omylných kliků'),
        'blocks': [
            ('p', t(
                'Dve nastavenia boja ti v KvK ušetria omylné útoky a sprehľadnia obrazovku: filter mode a quick command.',
                'Dvě nastavení boje ti v KvK ušetří omylné útoky a zpřehlední obrazovku: filter mode a quick command.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>V nastaveniach boja</strong> zapni filter mode, light mode a útok pochodom s polomerom 0.',
                  '<strong>V nastavení boje</strong> zapni filter mode, light mode a útok pochodem s poloměrem 0.'),
                t('<strong>Filter mode</strong> (vpravo dole): zapni light mode a zjednodušené efekty, skry mená, jednotky a portréty spojencov.',
                  '<strong>Filter mode</strong> (vpravo dole): zapni light mode a zjednodušené efekty, skryj jména, jednotky a portréty spojenců.'),
                t('<strong>Quick command</strong> (vľavo dole): odškrtni, na čo sa nemá dať kliknúť – spojenecké jednotky, barbarov, budovy a mestá, surovinové body a runy.',
                  '<strong>Quick command</strong> (vlevo dole): odškrtni, na co se nemá dát kliknout – spojenecké jednotky, barbary, budovy a města, surovinové body a runy.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Mestá mimo vlajky mávajú silný garrison. Jeden omylný klik ťa stojí mŕtve jednotky.',
                  'Města mimo vlajku mívají silný garrison. Jeden omylný klik tě stojí mrtvé jednotky.'),
                t('S útokom pochodom stačí držať ľavé tlačidlo a prechádzať okolo vlajky – pochody samy zaútočia na posily, ktoré z nej vyjdú.',
                  'S útokem pochodem stačí držet levé tlačítko a přejíždět kolem vlajky – pochody samy zaútočí na posily, které z ní vyjdou.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('S quick command ľavý klik posiela jednotky, takže nič neprezrieš. Keď si chceš niečo pozrieť, vypni ho.',
                  'S quick command levý klik posílá jednotky, takže nic neprohlédneš. Když si chceš něco prohlédnout, vypni ho.'),
                t('Proti lagom aspoň raz za hodinu reštartuj hru.', 'Proti lagům aspoň jednou za hodinu restartuj hru.'),
            ]),
            ('sources', [STTUU_SETTINGS, STTUU_TIPS]),
        ],
    },
    {
        'slug': 'skryte-pity-vo-vybave-a-armamentoch',
        'title': t('Skryté pity vo výbave a armamentoch', 'Skryté pity ve výbavě a armamentech'),
        'blocks': [
            ('p', t(
                'Kovanie výbavy aj armamenty majú pity – istú odmenu po určitom počte pokusov. Hra ho ukazuje len pod ikonou informácií.',
                'Kování výbavy i armamenty mají pity – jistou odměnu po určitém počtu pokusů. Hra ho ukazuje jen pod ikonou informací.',
            )),
            ('h2', t('Kde ho nájdeš', 'Kde ho najdeš')),
            ('ul', [
                t('<strong>Kovanie:</strong> ikona informácií vpravo hore pri predmete. Piate kovanie toho istého predmetu má istý špeciálny talent, každé predtým 11 % šancu. Po zásahu sa počítadlo vynuluje.',
                  '<strong>Kování:</strong> ikona informací vpravo nahoře u předmětu. Páté kování stejného předmětu má jistý speciální talent, každé předtím 11% šanci. Po zásahu se počítadlo vynuluje.'),
                t('<strong>Transmutácia armamentov:</strong> každých 10 pokusov dá istý atribút zamknutého typu jednotiek, každých 30 istých 2,5 % a viac pre tento typ.',
                  '<strong>Transmutace armamentů:</strong> každých 10 pokusů dá jistý atribut zamčeného typu jednotek, každých 30 jistých 2,5 % a víc pro tento typ.'),
                t('<strong>Wish list armamentov:</strong> ukáže, do koľkých otvorení dostaneš vzácny alebo špeciálny atribút. Desiaty vzácny sa zmení na špeciálny.',
                  '<strong>Wish list armamentů:</strong> ukáže, do kolika otevření dostaneš vzácný nebo speciální atribut. Desátý vzácný se změní na speciální.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Počítadlo ukazuje, koľko pokusov ti chýba – napríklad pri 8 z 30 transmutácií ešte 22 do istých 2,5 %.',
                  'Počítadlo ukazuje, kolik pokusů ti chybí – například při 8 z 30 transmutací ještě 22 do jistých 2,5 %.'),
                t('Pri treťom alebo štvrtom kovaní bez talentu môže byť výhodné predmet rozobrať a ukovať znova.',
                  'U třetího nebo čtvrtého kování bez talentu může být výhodné předmět rozebrat a ukovat znovu.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Rozobratie legendárneho predmetu bez špeciálneho talentu vráti len polovicu materiálov.',
                  'Rozebrání legendárního předmětu bez speciálního talentu vrátí jen polovinu materiálů.'),
                t('Dobré armamenty hneď zamkni, aby ti ich hromadné rozoberanie nezobralo.',
                  'Dobré armamenty hned zamkni, aby ti je hromadné rozebírání nevzalo.'),
            ]),
            ('sources', [STTUU_TIPS, STTUU_LESSONS]),
        ],
    },
    {
        'slug': 'arms-training-vyssie-skore',
        'title': t('Arms Training: vyššie skóre aj bez veľkého rozšírenia', 'Arms Training: vyšší skóre i bez velkého rozšíření'),
        'blocks': [
            ('p', t(
                'V Arms Training proti Loharovi rozhoduje, koľko jednotiek ti na konci ostane. S dobrou prípravou sa dá dostať vysoko aj s 25 % rozšírením.',
                'V Arms Training proti Loharovi rozhoduje, kolik jednotek ti na konci zůstane. S dobrou přípravou se dá dostat vysoko i s 25% rozšířením.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Bojuj na aliančnom území.</strong> Výskum územia dáva veľký bonus k útoku. Pomôže aj bojová runa (zdravie) a aktívny aliančný buff.',
                  '<strong>Bojuj na aliančním území.</strong> Výzkum území dává velký bonus k útoku. Pomůže i bojová runa (zdraví) a aktivní alianční buff.'),
                t('<strong>Poradie skillov nastav vopred.</strong> Každé kráľovstvo má inú ponuku skillov – tie, ktoré chýbajú, preskoč a ostatné nechaj v poradí.',
                  '<strong>Pořadí skillů nastav předem.</strong> Každé království má jinou nabídku skillů – ty, které chybí, přeskoč a ostatní nech v pořadí.'),
                t('<strong>Daj si horn na rage</strong> a armádu vyšli ručne. Kliknutie na preset by ti mohlo vymeniť výbavu.',
                  '<strong>Dej si horn na rage</strong> a armádu vyšli ručně. Kliknutí na preset by ti mohlo vyměnit výbavu.'),
                t('<strong>Okolie vyčisti od barbarov</strong> druhým pochodom. Barbar, ktorý na teba zaútočí, ti zníži počet jednotiek a tým aj skóre.',
                  '<strong>Okolí vyčisti od barbarů</strong> druhým pochodem. Barbar, který na tebe zaútočí, ti sníží počet jednotek a tím i skóre.'),
                t('<strong>Teleport netreba.</strong> Prvý Lohar sa objaví náhodne, ďalší už pri tvojom pochode. Stačí presunúť pochod späť na územie.',
                  '<strong>Teleport není potřeba.</strong> První Lohar se objeví náhodně, další už u tvého pochodu. Stačí přesunout pochod zpět na území.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('S 25 % rozšírením a bez ďalších buffov sa takto dá dostať do top 4 kráľovstva.',
                  'S 25% rozšířením a bez dalších buffů se takhle dá dostat do top 4 království.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Lohar sa nepočíta ako barbar, takže skilly s bonusom proti barbarom nepomôžu.',
                  'Lohar se nepočítá jako barbar, takže skilly s bonusem proti barbarům nepomůžou.'),
                t('Ikona, ktorá ukazuje, ktorý typ jednotiek je v kole oslabený, môže klamať. Over si to v záznamoch boja.',
                  'Ikona, která ukazuje, který typ jednotek je v kole oslabený, může klamat. Ověř si to v záznamech boje.'),
                t('Najvyššie miesta často berú hráči so skinom mesta, ktorý lieči jednotky.',
                  'Nejvyšší místa často berou hráči se skinem města, který léčí jednotky.'),
            ]),
            ('sources', [CHIS_ARMS, CHIS_ARMS_ORDER]),
        ],
    },
    {
        'slug': 'holy-knights-treasure',
        'title': t('Holy Knight’s Treasure: najviac za gemy', 'Holy Knight’s Treasure: nejvíc za gemy'),
        'blocks': [
            ('p', t(
                'Holy Knight’s Treasure je raz za mesiac a za gemy dá viac ako VIP obchod – blueprinty, materiály aj speedupy.',
                'Holy Knight’s Treasure je jednou za měsíc a za gemy dá víc než VIP obchod – blueprinty, materiály i speedupy.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Dotiahni ho aspoň na 10 točení</strong> – prvý pity stupeň dá kúsky blueprintu, ktorý si vyberieš.',
                  '<strong>Dotáhni ho aspoň na 10 točení</strong> – první pity stupeň dá kousky blueprintu, který si vybereš.'),
                t('<strong>Vzory sa každý mesiac striedajú.</strong> Najviac sa oplatí, keď je v ponuke vzor, ktorý potrebuješ.',
                  '<strong>Vzory se každý měsíc střídají.</strong> Nejvíc se vyplatí, když je v nabídce vzor, který potřebuješ.'),
                t('<strong>Nekuj hneď.</strong> Kovanie si nechaj na Alliance Mobilization.',
                  '<strong>Nekuj hned.</strong> Kování si nech na Alliance Mobilization.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('S odmenami za stupne dá každý gem asi 2,4-násobok hodnoty VIP obchodu, bez nich asi 1,6-násobok.',
                  'S odměnami za stupně dá každý gem asi 2,4násobek hodnoty VIP obchodu, bez nich asi 1,6násobek.'),
                t('Väčšinu hodnoty tvoria legendárne blueprinty, nie materiály.',
                  'Většinu hodnoty tvoří legendární blueprinty, ne materiály.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Dáva len blueprinty, materiály a speedupy. Ak potrebuješ napríklad armamenty, gemy daj inam.',
                  'Dává jen blueprinty, materiály a speedupy. Pokud potřebuješ například armamenty, gemy dej jinam.'),
                t('Celých 100 točení stojí asi 48 000 gemov. Ak chceš už len speedupy a materiály, po 100 točeniach je lepší VIP obchod.',
                  'Celých 100 točení stojí asi 48 000 gemů. Pokud chceš už jen speedupy a materiály, po 100 točeních je lepší VIP obchod.'),
            ]),
            ('sources', [CHIS_HOLY, CHIS_MATERIALS]),
        ],
    },
    {
        'slug': 'armament-skusobne-rerolly',
        'title': t('Lacné rerolly na nepotrebnom armamente', 'Levné rerolly na nepotřebném armamentu'),
        'blocks': [
            ('p', t(
                'Namiesto drahého opravovania slabého armamentu skús šťastie na takom, ktorý nepoužívaš. Keď padne vysoký atribút, pokračuj s ním.',
                'Místo drahého opravování slabého armamentu zkus štěstí na takovém, který nepoužíváš. Když padne vysoký atribut, pokračuj s ním.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Vezmi nepoužívaný armament</strong> rovnakého slotu a transmutuj ho bez zamknutých atribútov.',
                  '<strong>Vezmi nepoužívaný armament</strong> stejného slotu a transmutuj ho bez zamčených atributů.'),
                t('<strong>Keď padne vysoký atribút</strong>, zamkni ho a rerolluj zvyšné.',
                  '<strong>Když padne vysoký atribut</strong>, zamkni ho a rerolluj zbylé.'),
                t('<strong>Hotový armament premeň</strong> na inscription, ktorú potrebuješ. Pri vzácnom armamente to stojí 3 conversion stones.',
                  '<strong>Hotový armament přeměň</strong> na inscription, kterou potřebuješ. U vzácného armamentu to stojí 3 conversion stones.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Reroll bez zámku je najlacnejší, so zamknutým atribútom stojí trojnásobok a s dvoma päťnásobok. Vysoký atribút tak hľadáš za najnižšiu cenu.',
                  'Reroll bez zámku je nejlevnější, se zamčeným atributem stojí trojnásobek a se dvěma pětinásobek. Vysoký atribut tak hledáš za nejnižší cenu.'),
                t('V najhoršom prípade prídeš o armament, ktorý si aj tak nepoužíval.',
                  'V nejhorším případě přijdeš o armament, který jsi stejně nepoužíval.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Bez zámku sa ti nebuduje pity – len skúšaš šťastie na vysoký atribút.', 'Bez zámku se ti nebuduje pity – jen zkoušíš štěstí na vysoký atribut.'),
                t('Legendárna inscription stojí pri premene 10 conversion stones.', 'Legendární inscription stojí při přeměně 10 conversion stones.'),
            ]),
            ('sources', [CHIS_TRANSMUTE, CHIS_ARMAMENT]),
        ],
    },
    {
        'slug': 'pred-migraciou',
        'title': t('Pred migráciou: na čo nezabudnúť', 'Před migrací: na co nezapomenout'),
        'blocks': [
            ('p', t(
                'Pri migrácii sa najčastejšie zbytočne stratia jednotky, gemy alebo suroviny. Trocha plánovania ich ušetrí.',
                'Při migraci se nejčastěji zbytečně ztratí jednotky, gemy nebo suroviny. Trocha plánování je ušetří.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Počkaj na vrátenie jednotiek po KvK.</strong> Pri najvyššom stupni KvK sa vráti až 65 % padlých jednotiek. Kto odíde skôr, dostane menej.',
                  '<strong>Počkej na vrácení jednotek po KvK.</strong> U nejvyššího stupně KvK se vrátí až 65 % padlých jednotek. Kdo odejde dřív, dostane méně.'),
                t('<strong>Miň suroviny, ktoré neprenesieš.</strong> Zlato daj do výbavy na zber, zvyšok do veľkého tréningu – ideálne pred Mightiest Governor alebo iným tréningovým eventom.',
                  '<strong>Utrať suroviny, které nepřeneseš.</strong> Zlato dej do výbavy na sběr, zbytek do velkého tréninku – ideálně před Mightiest Governor nebo jiným tréninkovým eventem.'),
                t('<strong>Po oznámení odchodu si daj štít</strong> (peace shield). Nie každé kráľovstvo sa k odchádzajúcim správa pekne.',
                  '<strong>Po oznámení odchodu si dej štít</strong> (peace shield). Ne každé království se k odcházejícím chová hezky.'),
                t('<strong>Neodchádzaj uprostred eventu.</strong> Najlepšie je prísť do nového kráľovstva počas eventu za gemy, napríklad Holy Knight’s Treasure – zahráš si ho v oboch.',
                  '<strong>Neodcházej uprostřed eventu.</strong> Nejlepší je přijít do nového království během eventu za gemy, například Holy Knight’s Treasure – zahraješ si ho v obou.'),
                t('<strong>Spoznaj hráčov nového kráľovstva</strong> na ich Discorde ešte pred príchodom.',
                  '<strong>Seznam se s hráči nového království</strong> na jejich Discordu ještě před příchodem.'),
            ]),
            ('h2', t('Prečo sa to oplatí', 'Proč se to vyplatí')),
            ('ul', [
                t('Pas vyjde lacnejšie, keď máš nižšiu silu – pomôže napríklad plný hospital.',
                  'Pas vyjde levněji, když máš nižší sílu – pomůže například plný hospital.'),
            ]),
            ('h2', t('Na čo si dať pozor', 'Na co si dát pozor')),
            ('ul', [
                t('Keď odchod oznámiš, aliancia ťa už nemusí prijať späť.', 'Když odchod oznámíš, aliance tě už nemusí přijmout zpět.'),
            ]),
            ('sources', [CHIS_MIGRATION, CHIS_SLEEPER]),
        ],
    },
    {
        'slug': 'speedupy-ktore-hraci-prehliadaju',
        'title': t('Speedupy, ktoré hráči prehliadajú', 'Speedupy, které hráči přehlížejí'),
        'blocks': [
            ('p', t(
                'Pár drobností, ktoré ti každý týždeň pridajú speedupy takmer bez námahy.',
                'Pár drobností, které ti každý týden přidají speedupy téměř bez námahy.',
            )),
            ('h2', t('Ako na to', 'Jak na to')),
            ('ul', [
                t('<strong>Mapy kráľovstva si nechaj.</strong> Keď je hmla vyčistená, každá mapa dá 5-minútový speedup – 200 máp je 200 takýchto speedupov.',
                  '<strong>Mapy království si nech.</strong> Když je mlha vyčištěná, každá mapa dá 5minutový speedup – 200 map je 200 takových speedupů.'),
                t('<strong>Aliančné truhly otváraj denne.</strong> Po 24 hodinách zmiznú a ich otvorenie dá aj aliančné kredity.',
                  '<strong>Alianční truhly otevírej denně.</strong> Po 24 hodinách zmizí a jejich otevření dá i alianční kredity.'),
                t('<strong>Vo VIP obchode</strong> si každý týždeň kúp 55-minútové speedupy za suroviny.',
                  '<strong>Ve VIP obchodě</strong> si každý týden kup 55minutové speedupy za suroviny.'),
                t('<strong>Nenechaj AP plné.</strong> Kým je ukazovateľ plný, AP sa nedopĺňajú a prichádzaš o ne.',
                  '<strong>Nenech AP plné.</strong> Dokud je ukazatel plný, AP se nedoplňují a přicházíš o ně.'),
                t('<strong>Urýchli stavbu kasární a akadémie.</strong> Počas vylepšovania v nich nemôžeš trénovať ani skúmať, takže speedup tam pomôže dvakrát.',
                  '<strong>Urychli stavbu kasáren a akademie.</strong> Během vylepšování v nich nemůžeš trénovat ani zkoumat, takže speedup tam pomůže dvakrát.'),
            ]),
            ('sources', [CHIS_SPEEDUPS, CHIS_NEW]),
        ],
    },
    {
        # Gether 24. 11. 2026: "zdroj Smrťáka a to jeho video môžeš použiť" – his video (02/2025) and his newer advice on
        # the KD 1035 Discord (11/2026); commander names checked on rokstats.online, items in guides/armory.json
        'slug': 'armady-na-zber',
        'specialty': 'gathering',
        'title': t('Ako nastaviť armády na zber', 'Jak nastavit armády na těžbu'),
        'blocks': [
            ('p', t(
                'Veľa hráčov zbiera s náhodnými commandermi. Ktoré páry poslať na ktorú surovinu, akú výbavu, talenty a formáciu – pre hlavný účet aj farmy.',
                'Spousta hráčů těží s náhodnými commandery. Které páry poslat na kterou surovinu, jakou výbavu, talenty a formaci – pro hlavní účet i farmy.',
            )),
            ('h2', t('Páry podľa suroviny', 'Páry podle suroviny')),
            ('table', ['what', 'pair', 'detail'], [
                {'what': t('Jedlo', 'Jídlo'), 'pair': 'Ishida Mitsunari + Wak Chanil Ajaw',
                 'detail': t('Ishida je najlepší na jedlo.', 'Ishida je nejlepší na jídlo.')},
                {'what': t('Drevo', 'Dřevo'), 'pair': 'Queen Tamar of Georgia + Constance',
                 'detail': t('Obe majú veľkú rýchlosť zberu dreva.', 'Obě mají velkou rychlost těžby dřeva.')},
                {'what': t('Kameň', 'Kámen'), 'pair': 'Cleopatra VII + Matilda of Flanders',
                 'detail': t('Cleopatra je najsilnejšia na kameň.', 'Cleopatra je nejsilnější na kámen.')},
                {'what': t('Zlato', 'Zlato'), 'pair': 'Joan of Arc + Seondeok',
                 'detail': t('Seondeok má bonus priamo na zlato, Joan of Arc na všetky suroviny.',
                             'Seondeok má bonus přímo na zlato, Joan of Arc na všechny suroviny.')},
                {'what': t('Aliančný bod', 'Alianční bod'), 'pair': 'Šárka + Centurion',
                 'detail': t('Menšie, ale univerzálne bonusy – zbierajú slušne čokoľvek. Ak nepotrebuješ toľko zlata, Centuriona vymeň za Gaius Marius (väčšie bonusy, ale nič na zlato).',
                             'Menší, ale univerzální bonusy – těží slušně cokoli. Pokud nepotřebuješ tolik zlata, Centuriona vyměň za Gaius Marius (větší bonusy, ale nic na zlato).')},
            ]),
            ('ul', [
                t('<strong>Do aliančného bodu posielaj univerzálny pár.</strong> Silní zberači by tam síce priniesli o trochu viac, ale chýbali by ti v ostatných pochodoch.',
                  '<strong>Do aliančního bodu posílej univerzální pár.</strong> Silní sběrači by tam sice přinesli o trochu víc, ale chyběli by ti v ostatních pochodech.'),
                t('<strong>Poradie pochodov na farmách:</strong> jedlo, zlato, kameň, aliančný bod a znova zlato. Drevo sa oplatí vynechať.',
                  '<strong>Pořadí pochodů na farmách:</strong> jídlo, zlato, kámen, alianční bod a znovu zlato. Dřevo se vyplatí vynechat.'),
                t('<strong>Na hlavnom účte</strong> sa časom oplatí zbierať hlavne gemy.',
                  '<strong>Na hlavním účtu</strong> se časem vyplatí těžit hlavně gemy.'),
            ]),
            ('h2', t('Výbava', 'Výbava')),
            ('p', t(
                'Základ je modrý Harvester Set, potom ho dopĺňaj fialovým Forest Guardian Setom. Cieľ: štyri fialové kusy a dva modré.',
                'Základ je modrý Harvester Set, potom ho doplňuj fialovým Forest Guardian Setem. Cíl: čtyři fialové kusy a dva modré.',
            )),
            ('table', ['slot', 'item', 'effect'], [
                {'slot': 'weapon', 'item': 'Scepter of the Forest Guardian', 'effect': t('rýchlosť zberu +10 %', 'rychlost těžby +10 %')},
                {'slot': 'helmet', 'item': 'Mask of the Forest Guardian', 'effect': t('rýchlosť zberu +8 %', 'rychlost těžby +8 %')},
                {'slot': 'chest', 'item': 'Robe of the Forest Guardian', 'effect': t('rýchlosť zberu +8 %', 'rychlost těžby +8 %')},
                {'slot': 'gloves', 'item': 'Claws of the Forest Guardian', 'effect': t('rýchlosť zberu +6 %', 'rychlost těžby +6 %')},
                {'slot': 'legs', 'item': 'Harvester Breeches', 'effect': t('rýchlosť zberu +5 %', 'rychlost těžby +5 %')},
                {'slot': 'boots', 'item': 'Harvester Boots', 'effect': t('rýchlosť zberu +5 %', 'rychlost těžby +5 %')},
                {'slot': 'accessories', 'item': "The Bard's Pendant",
                 'effect': t('+5 % surovín po zbere – priorita', '+5 % surovin po těžbě – priorita')},
                {'slot': 'accessories', 'item': "Peter's Sickle + Call of the Loyal",
                 'effect': t('kosák (rýchlosť zberu +10 %) len na farmách, na hlavnom účte vlajka (rýchlosť pochodu +5 %)',
                             'srp (rychlost těžby +10 %) jen na farmách, na hlavním účtu vlajka (rychlost pochodu +5 %)')},
            ]),
            ('ul', [
                t('<strong>Setové bonusy:</strong> 4 kusy Forest Guardian dajú +20 % nosnosť a +5 % surovín, 2 kusy Harvester +10 % rýchlosť zberu.',
                  '<strong>Setové bonusy:</strong> 4 kusy Forest Guardian dají +20 % nosnost a +5 % surovin, 2 kusy Harvester +10 % rychlost těžby.'),
                t('<strong>Vylepšuj všetko naraz.</strong> Keď máš 5–7 zberových pochodov a na každom prívesok, vylepši výbavu všetkým naraz – inak prichádzaš o setové bonusy a neoplatí sa.',
                  '<strong>Vylepšuj všechno najednou.</strong> Když máš 5–7 těžebních pochodů a na každém přívěsek, vylepši výbavu všem najednou – jinak přicházíš o setové bonusy a nevyplatí se.'),
                t('<strong>Neponáhľaj sa.</strong> Kosti (Animal Bone) padajú náhodne z bielych truhlíc s materiálmi, blueprinty z truhlíc v krčme a diely modrého setu sú aj vo VIP obchode – každý týždeň 15 truhličiek.',
                  '<strong>Nespěchej.</strong> Kosti (Animal Bone) padají náhodně z bílých truhel s materiály, blueprinty z truhel v hospodě a díly modrého setu jsou i ve VIP obchodě – každý týden 15 truhliček.'),
            ]),
            ('h2', t('Talenty', 'Talenty')),
            ('ul', [
                t('<strong>Žltý strom Gathering</strong> majú všetci zberači. Základ: rad Gathering Mastery (+30 % k zberu jedla, dreva, kameňa aj zlata), The More The Better (viac surovín z každého zberu) a na konci Superior Tools (+25 % rýchlosť zberu).',
                  '<strong>Žlutý strom Gathering</strong> mají všichni sběrači. Základ: řada Gathering Mastery (+30 % k těžbě jídla, dřeva, kamene i zlata), The More The Better (víc surovin z každé těžby) a na konci Superior Tools (+25 % rychlost těžby).'),
                t('<strong>Potom rýchlosť pochodu</strong> (+30 % v tom istom strome) a talent, vďaka ktorému pri útoku na tvoj pochod pôjde do hospitalu menej obliehacích jednotiek.',
                  '<strong>Potom rychlost pochodu</strong> (+30 % ve stejném stromu) a talent, díky kterému při útoku na tvůj pochod půjde do hospitalu méně obléhacích jednotek.'),
                t('<strong>Modrý strom Support</strong>, ak ho commander má: talent na rýchlejší pochod po odchode z mesta alebo zo surovinového bodu a zvyšné body do rýchlosti pochodu.',
                  '<strong>Modrý strom Support</strong>, pokud ho commander má: talent na rychlejší pochod po odchodu z města nebo ze surovinového bodu a zbylé body do rychlosti pochodu.'),
                t('Bojové talenty nedávaj – zberový pochod by sa do boja nemal dostať nikdy.',
                  'Bojové talenty nedávej – těžební pochod by se do boje neměl dostat nikdy.'),
            ]),
            ('h2', t('Formácia a inscriptions', 'Formace a inscriptions')),
            ('ul', [
                t('<strong>Line</strong> zvyšuje rýchlosť zberu jedla, dreva, kameňa a zlata, gemov nie. <strong>Triple Line</strong> zvyšuje rýchlosť pochodu – na gemy je lepšia.',
                  '<strong>Line</strong> zvyšuje rychlost těžby jídla, dřeva, kamene a zlata, gemů ne. <strong>Triple Line</strong> zvyšuje rychlost pochodu – na gemy je lepší.'),
                t('<strong>Zbieraj inscription Harvester</strong> (+2,5 % surovín po zbere). Lepšie je mať ju s akoukoľvek formáciou ako Line bez nej.',
                  '<strong>Sbírej inscription Harvester</strong> (+2,5 % surovin po těžbě). Lepší je mít ji s jakoukoli formací než Line bez ní.'),
            ]),
            ('sources', [
                ('Smrťák: RoK – Jak nastavit armády na těžbu', YT + 'kzv6DXkipiE'),
                (t('Smrťák, KD 1035 – rady na Discorde', 'Smrťák, KD 1035 – rady na Discordu'), ''),
            ]),
        ],
    },
    {
        # Gether 2. 12. 2026: "nový návod na crystal tech, klikací so správnymi obrázkami a postupom, odporúčania pre low
        # spenderov a odkaz na simulátor" – the tree with the order step by step is the Angular widget above the text
        # (frontend/src/app/pages/guides/crystal-tech, data from the simulator), here what it does not show
        'slug': 'crystal-tech',
        'specialty': 'crystal',
        'title': t('Crystal Tech na KvK: postup pre F2P a low spenderov', 'Crystal Tech na KvK: postup pro F2P a low spendery'),
        'blocks': [
            ('p', t(
                'Crystal Tech je výskum, ktorý platí len počas KvK. Kryštálov je málo, preto rozhoduje poradie: najprv to, čo zlacní ďalší výskum a prinesie viac kryštálov, až potom boj.',
                'Crystal Tech je výzkum, který platí jen během KvK. Krystalů je málo, proto rozhoduje pořadí: nejdřív to, co zlevní další výzkum a přinese víc krystalů, až potom boj.',
            )),
            ('h2', t('Odkiaľ sú kryštály', 'Odkud jsou krystaly')),
            ('ul', [
                t('<strong>Crystal Mine</strong> – hlavný zdroj celého KvK. Postav ju hneď na 25, zarába celý čas a vyššie bastióny ju zrýchlia.',
                  '<strong>Crystal Mine</strong> – hlavní zdroj celého KvK. Postav ji hned na 25, vydělává celou dobu a vyšší bastiony ji zrychlí.'),
                t('<strong>Úlohy bastiónov</strong> – Cultural Exchange ich zdvojnásobí.',
                  '<strong>Úkoly bastionů</strong> – Cultural Exchange je zdvojnásobí.'),
                t('<strong>Barbari a Karuak</strong> – Barbarian Bounties a Karuak Reports pridajú až +100 %.',
                  '<strong>Barbaři a Karuak</strong> – Barbarian Bounties a Karuak Reports přidají až +100 %.'),
            ]),
            ('h2', t('Zľavy na výskum', 'Slevy na výzkum')),
            ('p', t(
                'Research Center (až −5 %), Cutting Corners I (−5 %) a Cutting Corners II (−10 %) sa sčítajú – každý výskum potom stojí až o 20 % menej. Preto idú ako prvé: zľava platí na všetko, čo kúpiš po nich.',
                'Research Center (až −5 %), Cutting Corners I (−5 %) a Cutting Corners II (−10 %) se sčítají – každý výzkum pak stojí až o 20 % méně. Proto jdou jako první: sleva platí na všechno, co koupíš po nich.',
            )),
            ('h2', t('Rady pre F2P a low spenderov', 'Rady pro F2P a low spendery')),
            ('ul', [
                t('<strong>Ekonomika pred bojom.</strong> Research Center, Cutting Corners I a II, Cultural Exchange – až potom útok a obrana.',
                  '<strong>Ekonomika před bojem.</strong> Research Center, Cutting Corners I a II, Cultural Exchange – až potom útok a obrana.'),
                t('<strong>Jeden typ jednotiek.</strong> Útok, obranu a rýchlosť pochodu kupuj len svojim hlavným jednotkám – tam, kde podmienka pýta „jeden z“, stačí ten tvoj.',
                  '<strong>Jeden typ jednotek.</strong> Útok, obranu a rychlost pochodu kupuj jen svým hlavním jednotkám – tam, kde podmínka chce „jeden z“, stačí ten tvůj.'),
                t('<strong>Call To Arms I a II naplno.</strong> Väčšie pochody znamenajú viac killov z každého boja.',
                  '<strong>Call To Arms I a II naplno.</strong> Větší pochody znamenají víc killů z každého boje.'),
                t('<strong>Lacnejšie liečenie.</strong> Special Concoctions I a II zlacnia hospital až o 40 % – pre F2P to má väčšiu cenu ako ďalšie percentá útoku.',
                  '<strong>Levnější léčení.</strong> Special Concoctions I a II zlevní hospital až o 40 % – pro F2P to má větší cenu než další procenta útoku.'),
                t('<strong>Neodkladaj kryštály.</strong> Výskum, ktorý kúpiš skôr, pracuje dlhšie – nič nešetri na neskôr.',
                  '<strong>Neodkládej krystaly.</strong> Výzkum, který koupíš dřív, pracuje déle – nic nešetři na později.'),
            ]),
            ('h2', t('Čo vynechať', 'Co vynechat')),
            ('ul', [
                t('<strong>Leadership I a II</strong> – kapacita rally. Ak rally nevedieš, nepotrebuješ ich.',
                  '<strong>Leadership I a II</strong> – kapacita rally. Pokud rally nevedeš, nepotřebuješ je.'),
                t('<strong>Barbarian Bounties a Karuak Reports netreba hneď naplno.</strong> Na začiatok stačí 12. Na 15 ich dotiahni, až keď chceš Larger Camps 5 – ten odomkne posledný level Special Concoctions I, pochod navyše (Expanded Formations I) a Runecraft.',
                  '<strong>Barbarian Bounties a Karuak Reports není třeba hned naplno.</strong> Na začátek stačí 12. Na 15 je dotáhni, až když chceš Larger Camps 5 – ten odemkne poslední level Special Concoctions I, pochod navíc (Expanded Formations I) a Runecraft.'),
                t('<strong>Experti a Surprise Strike</strong> na konci stromu sú pre veľkých spenderov – F2P sa k nim počas jedného KvK zväčša nedostane.',
                  '<strong>Experti a Surprise Strike</strong> na konci stromu jsou pro velké spendery – F2P se k nim během jednoho KvK většinou nedostane.'),
            ]),
            ('h2', t('Vyskúšaj si vlastný postup', 'Vyzkoušej si vlastní postup')),
            ('p', t(
                'Každý účet je iný. V <a href="https://rok-technology-simulator.netlify.app/" target="_blank" rel="noopener noreferrer">simulátore Crystal Tech</a> si naklikáš vlastné poradie a uvidíš, koľko kryštálov a season coins bude stáť – vrátane zliav.',
                'Každý účet je jiný. V <a href="https://rok-technology-simulator.netlify.app/" target="_blank" rel="noopener noreferrer">simulátoru Crystal Tech</a> si naklikáš vlastní pořadí a uvidíš, kolik krystalů a season coins bude stát – včetně slev.',
            )),
            ('sources', [
                ('Sttuu: How to Get the MOST Out of Crystal Tech in KvK', YT + '-q2RV0v9ODo'),
                ('Omniarch: BEST Crystal Tech ORDER for F2P &amp; Low Spend', YT + 'lhifRjHFQdc'),
                ('Rise of Kingdoms Technology Simulator', 'https://rok-technology-simulator.netlify.app/'),
                (t('KD 1035 – fórum', 'KD 1035 – fórum'), ''),
            ]),
        ],
    },
    {
        # Gether 9. 12. 2026: "nový návod na reset commandera, ktorý príde teraz alebo v januári" – from the two videos
        # (Chadski 30. 11. 2026, Chisgule 7. 12. 2026; transcripts in tools/youtube/out) and Lilith's posts on X: the last
        # Rites of Renewal ran 23. 1.–6. 2. 2026 in SoC kingdoms only, the return was announced at the Paris gathering.
        # The rules are last time's (one commander, 100 gems a sculpture) – both videos assume they stay.
        'slug': 'reset-commandera',
        'title': t('Reset commandera: koho resetovať a kam dať zlaté hlavy',
                   'Reset commandera: koho resetovat a kam dát zlaté hlavy'),
        'blocks': [
            ('p', t(
                'Event Rites of Renewal vráti zlaté hlavy, ktoré si dal do jedného commandera. Koho resetovať, koho nechať a komu hlavy dať.',
                'Event Rites of Renewal vrátí zlaté hlavy, které jsi dal do jednoho commandera. Koho resetovat, koho nechat a komu hlavy dát.',
            )),
            ('h2', t('Ako to funguje', 'Jak to funguje')),
            ('ul', [
                t('<strong>Jeden commander na účet.</strong> Tak to bolo minule a počítame, že pravidlá ostanú.',
                  '<strong>Jeden commander na účet.</strong> Tak to bylo minule a počítáme, že pravidla zůstanou.'),
                t('<strong>100 gemov za každú zlatú hlavu.</strong> 600 hláv = 60 000 gemov – šetri gemy už teraz.',
                  '<strong>100 gemů za každou zlatou hlavu.</strong> 600 hlav = 60 000 gemů – šetři gemy už teď.'),
                t('<strong>Platíš len za zlaté hlavy.</strong> Vlastné sochy commandera sa vrátia tiež, ale ako jeho sochy – môžeš ich dať len jemu.',
                  '<strong>Platíš jen za zlaté hlavy.</strong> Vlastní sochy commandera se vrátí také, ale jako jeho sochy – můžeš je dát jen jemu.'),
                t('<strong>Koľko dostaneš späť,</strong> ukáže hra v detaile commandera: Development Cost → Skill Upgrade Cost.',
                  '<strong>Kolik dostaneš zpět,</strong> ukáže hra v detailu commandera: Development Cost → Skill Upgrade Cost.'),
                t('<strong>Oplatí sa.</strong> V eventoch stojí zlatá hlava bežne okolo 1 000 gemov, tu desatinu.',
                  '<strong>Vyplatí se.</strong> V eventech stojí zlatá hlava běžně kolem 1 000 gemů, tady desetinu.'),
                t('<strong>Kedy:</strong> presný termín ešte nie je. Návrat ohlásili na stretnutí hráčov v Paríži, minule trval dva týždne od konca januára a bol len v kráľovstvách Season of Conquest – to je aj KD 1035.',
                  '<strong>Kdy:</strong> přesný termín ještě není. Návrat ohlásili na setkání hráčů v Paříži, minule trval dva týdny od konce ledna a byl jen v královstvích Season of Conquest – to je i KD 1035.'),
            ]),
            # Gether's own screenshot (9. 12. 2026): "v tomto prípade by sa mi vrátilo 84 QSH hláv a 606 univerzálnych"
            ('figure', 'reset-qin-shi-huang.webp', t(
                'Príklad: reset Qin Shi Huanga vráti 84 jeho sôch a 606 zlatých hláv – za tie zaplatíš 606 × 100 = 60 600 gemov.',
                'Příklad: reset Qin Shi Huanga vrátí 84 jeho soch a 606 zlatých hlav – za ty zaplatíš 606 × 100 = 60 600 gemů.',
            )),
            ('h2', t('Koho resetovať', 'Koho resetovat')),
            ('p', t(
                'Najlepší sú commanderi zo zlatých kľúčov (Cao Cao, Charles Martel) – ich sochy získaš znova, takže nestratíš nič. Potom prekonaní, ktorých nepoužiješ v poli ani kvôli auxiliary skillom: Amanitore, Harald Sigurdsson, Jadwiga, Moctezuma I, Theodora, Jan Žižka, Dido a Lu Bu.',
                'Nejlepší jsou commandeři ze zlatých klíčů (Cao Cao, Charles Martel) – jejich sochy získáš znovu, takže nepřijdeš o nic. Potom překonaní, které nepoužiješ v poli ani kvůli auxiliary skillům: Amanitore, Harald Sigurdsson, Jadwiga, Moctezuma I, Theodora, Jan Žižka, Dido a Lu Bu.',
            )),
            ('lineups', [
                (t('Zlaté kľúče', 'Zlaté klíče'), [('Cao Cao',), ('Charles Martel',)]),
                (t('Prekonaní', 'Překonaní'), [
                    ('Amanitore',), ('Harald Sigurdsson',), ('Jadwiga',), ('Moctezuma I',),
                    ('Theodora',), ('Jan Zizka',), ('Dido',), ('Lu Bu',),
                ]),
            ]),
            ('ul', [
                t('<strong>Meta commandera neresetuj,</strong> ani keď v ňom je najviac hláv.',
                  '<strong>Meta commandera neresetuj,</strong> ani když v něm je nejvíc hlav.'),
                t('<strong>Chceš si nechať jeden skill?</strong> Po resete vráť len toľko hláv, koľko treba – ostatné skilly zamkni a dotiahni ten, ktorý použiješ ako auxiliary.',
                  '<strong>Chceš si nechat jeden skill?</strong> Po resetu vrať jen tolik hlav, kolik je potřeba – ostatní skilly zamkni a dotáhni ten, který použiješ jako auxiliary.'),
                t('<strong>Váhaš medzi dvoma?</strong> Spýtaj sa vedenia na Discorde.',
                  '<strong>Váháš mezi dvěma?</strong> Zeptej se vedení na Discordu.'),
            ]),
            ('h2', t('Koho nechať', 'Koho nechat')),
            ('p', t(
                'Commanderov so silnými auxiliary skillmi – Richard I, Alexander the Great, Edward of Woodstock, Saladin, Boudica, Ramesses II a Constantine I. V KvK s auxiliary skillmi (Heroic Anthem, Mighty Assembly, Orleans) sa ti ešte zídu, aj keď ich v poli nevedieš.',
                'Commandery se silnými auxiliary skilly – Richard I, Alexander the Great, Edward of Woodstock, Saladin, Boudica, Ramesses II a Constantine I. V KvK s auxiliary skilly (Heroic Anthem, Mighty Assembly, Orleans) se ti ještě hodí, i když je v poli nevedeš.',
            )),
            ('lineups', [
                (t('Silné auxiliary skilly', 'Silné auxiliary skilly'), [
                    ('Richard',), ('Alexander the Great',), ('Edward of Woodstock',), ('Saladin',),
                    ('Boudica',), ('Ramesses II',), ('Constantine I',),
                ]),
            ]),
            ('h2', t('Kam hlavy dať', 'Kam hlavy dát')),
            ('p', t(
                'Len do commanderov, ktorí vydržia v meta roky a inde ich ľahko nezískaš: Sun Tzu Prime, Ivan IV a Qin Shi Huang, ak ich ešte nemáš na max, a nový pešiak Yi To.',
                'Jen do commanderů, kteří vydrží v meta roky a jinde je snadno nezískáš: Sun Tzu Prime, Ivan IV a Qin Shi Huang, pokud je ještě nemáš na max, a nový pěšák Yi To.',
            )),
            ('lineups', [
                (t('Ak ich nemáš na max', 'Pokud je nemáš na max'), [('Sun Tzu Prime',), ('Ivan IV',), ('Qin Shi Huang',)]),
                (t('Nová pechota', 'Nová pěchota'), [('Yi To',)]),
            ]),
            ('ul', [
                t('<strong>Julius Caesar Prime</strong> – nový commander príbehu March of the Legions (polovica decembra). Hodí sa ku každému typu jednotiek, napríklad do druhej či tretej armády, a dlho ho nebude na kolese ani v dennej ponuke. Skilly sa ešte môžu zmeniť.',
                  '<strong>Julius Caesar Prime</strong> – nový commander příběhu March of the Legions (polovina prosince). Hodí se ke každému typu jednotek, například do druhé či třetí armády, a dlouho nebude na kole ani v denní nabídce. Skilly se ještě mohou změnit.'),
                t('<strong>Cleopatra Prime</strong> – tiež nová. Oplatí sa, ak hráš dve armády lukostrelcov, s jednou ju netreba.',
                  '<strong>Cleopatra Prime</strong> – také nová. Vyplatí se, pokud hraješ dvě armády lučištníků, s jednou ji není třeba.'),
                t('<strong>Nie do starších commanderov,</strong> ktorých dostaneš v dennej ponuke – Liu Che, Bai Qi či Arthur Pendragon. Achilles a Hector sú v nej už tiež.',
                  '<strong>Ne do starších commanderů,</strong> které dostaneš v denní nabídce – Liu Che, Bai Qi či Arthur Pendragon. Achilles a Hector jsou v ní už také.'),
            ]),
            ('sources', [
                ('WarDaddyChadski: Commander Reset Guide: Save Gold Heads', YT + 'DDX28C1xo64'),
                ('Chisgule Gaming: Commander Reset Tier List', YT + 'iVIBL4CXE7s'),
                ('Rise of Kingdoms na X: Update 1.1.03 – Rites of Renewal', 'https://x.com/riseofkingdoms/status/2014307059773141022'),
                ('Rise of Kingdoms na X: Paris Gathering – March of the Legions', 'https://x.com/riseofkingdoms/status/2124193627119525888'),
            ]),
        ],
    },
]
