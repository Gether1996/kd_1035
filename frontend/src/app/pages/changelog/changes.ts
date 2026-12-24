/**
 * What is new on the website, for players (Slim 30. 10. 2026: "pridaj changelog do footra"): one block per day with
 * the version the site had at its end, a few short lines in Slovak and Czech side by side – like the glossary, kept
 * out of sk.ts/cs.ts so the initial bundle does not carry it. Newest first; a test keeps the first version equal to
 * SITE_VERSION, so every release adds its line (skill kd-release). Only what players notice – no admin internals.
 */
export interface Change {
  /** the day, YYYY-MM-DD */
  date: string;
  /** the version at the end of that day */
  version: string;
  sk: string[];
  cs: string[];
  /** English – websites of other kingdoms; days before the first one started have none */
  en?: string[];
}

/**
 * The blocks one website shows in a language: KD 1035 all of them (`launched` ''), another kingdom only what came after
 * the day it started – older news are the history of KD 1035. A day without lines in the language is left out.
 */
export function changesFor(lang: 'sk' | 'cs' | 'en', launched: string, changes: readonly Change[] = CHANGES): Change[] {
  return changes.filter((change) => change.date > launched && change[lang]?.length);
}

export const CHANGES: Change[] = [
  {
    date: '2026-12-24',
    version: '1.84.4',
    sk: [
      'V Nástrojoch pribudol prepočet AP na barbarské forty: na koľko ti vystačia AP, flašky a dopĺňanie do konca týždňa.',
      'Materiály na výbavu poznajú 68 legendárnych kusov a počítajú aj Iconic stupne II až V s blueprintmi, aj pri KvK zbraniach a prilbách.',
      'Nový nástroj Ktorý armament je lepší: zadaj bonusy dvoch armamentov a pár commanderov a uvidíš, ktorý mu pomôže viac.',
      'Nový nástroj Materiály na výbavu: opíš počty z batohu a uvidíš, koľko zlatých materiálov z nich spravíš a čo ti chýba na kus, ktorý chceš.',
      'Nový nástroj Hlavy na skilly: zadaj skilly commandera a cieľ (napr. 5511) a uvidíš, koľko hláv to bude stáť, keď budeš mať šťastie aj keď nie.',
      'Porovnanie skinov povie, koľko tvojich marchov skin posilní a koľko oslabí.',
      'Oprava: Hlavy na skilly, Porovnanie skinov a kalkulačka migrácie si nechajú aj to, čo zadáš ešte počas načítavania stránky.',
      'Oprava: keď v nástroji prepneš jazyk hneď po napísaní čísla, číslo ostane. Ostane aj vtedy, keď ťukneš rovno na odkaz a vrátiš sa.',
      'Oprava: keď medzitým vyšla nová verzia webu, prepnutie jazyka už nezahodí neuložený profil na Môj účet bez otázky.',
      'Ochrana údajov presnejšie píše, čo si pamätá tvoj prehliadač.',
    ],
    cs: [
      'V Nástrojích přibyl přepočet AP na barbarské forty: na kolik ti vystačí AP, flašky a doplňování do konce týdne.',
      'Materiály na výbavu znají 68 legendárních kusů a počítají i Iconic stupně II až V s blueprinty, i u KvK zbraní a helem.',
      'Nový nástroj Který armament je lepší: zadej bonusy dvou armamentů a pár commanderů a uvidíš, který mu pomůže víc.',
      'Nový nástroj Materiály na výbavu: opiš počty z batohu a uvidíš, kolik zlatých materiálů z nich uděláš a co ti chybí na kus, který chceš.',
      'Nový nástroj Hlavy na skilly: zadej skilly commandera a cíl (např. 5511) a uvidíš, kolik hlav to bude stát, když budeš mít štěstí i když ne.',
      'Porovnání skinů řekne, kolik tvých marchů skin posílí a kolik oslabí.',
      'Oprava: Hlavy na skilly, Porovnání skinů a kalkulačka migrace si nechají i to, co zadáš ještě během načítání stránky.',
      'Oprava: když v nástroji přepneš jazyk hned po napsání čísla, číslo zůstane. Zůstane i tehdy, když ťukneš rovnou na odkaz a vrátíš se.',
      'Oprava: když mezitím vyšla nová verze webu, přepnutí jazyka už nezahodí neuložený profil na Můj účet bez otázky.',
      'Ochrana údajů přesněji píše, co si pamatuje tvůj prohlížeč.',
    ],
    en: [
      'Tools now turn your action points into barbarian forts: how many your AP, potions and the refill until the week ends cover.',
      'Equipment materials now knows 68 legendary pieces and counts Iconic tiers II to V with their blueprints, KvK weapons and helmets included.',
      'New tool Which armament is better: enter the bonuses of two armaments and a commander pair to see which one helps it more.',
      'New tool Equipment materials: copy the counts from your bag to see how many gold materials they make and what a piece you want still needs.',
      'New tool Heads for skills: enter a commander’s skills and your target (such as 5511) to see how many heads it takes, with good luck and with bad.',
      'The skin comparison says how many of your marches a skin makes stronger and how many weaker.',
      'Fixed: Heads for skills, the skin comparison and the migration calculator keep what you enter while the page is still loading.',
      'Fixed: a number typed into a tool stays when you tap a link right after it and come back.',
      'The privacy page says more precisely what your browser remembers.',
    ],
  },
  {
    date: '2026-12-23',
    version: '1.79.0',
    sk: [
      'Nová sekcia Nástroje v menu: všetky kalkulačky a pomôcky na jednom mieste.',
      'Nový nástroj Porovnanie skinov mesta: vyber skin, ktorý máš, a skin zo Zenithu a uvidíš, o koľko budú tvoje marche silnejšie.',
      'Mobil: v menu vidíš stránky svojho účtu hneď, bez dlhého posúvania.',
      'Marche hráčov: „Porovnať s mojím“ ukáže march iného hráča vedľa tvojho – commanderov, výbavu, inscriptions aj bonusy, zhodné riadky sú stlmené.',
      'Prehľad účtu: tlačidlo „Obrázok na pochválenie“ spraví z celého účtu obrázok, ktorý rovno vložíš do chatu na Discorde alebo stiahneš.',
      'Prehľad účtu a Prehľad marchov: menej prázdneho miesta hore, marche v rovnomerných radoch, zlaté rámy commanderov a na širšej obrazovke bonusy armamentov hneď vidno.',
      'Môj účet: keď odchádzaš s neuloženým profilom, web sa najprv opýta, a zamknutá power už nezastaví uloženie ostatných údajov.',
      'Prihláška na KvK: prihláška odoslaná z iného zariadenia sa neprepíše a pri výpadku signálu ostane na obrazovke.',
      'Mobil: „späť“ pri otvorenom menu alebo hľadaní ho zavrie a dvojklik na „Zmazať“ už nič nezmaže.',
      'Po výpadku signálu sa fórum načíta samo a návody pri ďalšej stránke. Rozpísané nové vlákno na fóre ostane a odpovede už neukazujú text zmazanej správy.',
      'Kalkulačka pasov berie jednotky aj ako „300K“ a pri prepnutí jazyka ostanú vyplnené čísla, filter Slovníka aj krok v Crystal Tech.',
      'Pripomienky: dva časy, ktoré vyjdú na tú istú minútu, pošle bot ako jednu správu a budík „o 1 minútu“ už funguje.',
      'Mobil: na najužších displejoch sa dlhé názvy eventov nelámu uprostred slova.',
      'Stránky pri načítavaní neposkakujú a pri ovládaní klávesnicou vždy vidíš, kde si.',
      'Marche: „späť“ sa pred zahodením rozklikanej výbavy opýta, otvorená výbava si načíta zmeny z iného zariadenia a rovnaký commander nemôže byť v marchi dvakrát – vybratím sa vymenia.',
      'Marche hráčov: „Rozbaliť všetky“ a výber commandera už na mobile nezaseknú stránku.',
      'Dve zmeny naraz (napríklad mobil a počítač) si už neprekážajú – zmazaný march sa nevráti a poradie marchov ostane.',
      'Môj účet hovorí presne, kto vidí tvoju power: vedenie a po zverejnení požadovaného acclaimu všetci schválení hráči.',
      'Priestupky, Vyhodnocovanie a Sieň slávy ponúknu neprihlásenému hráčovi prihlásenie a vrátia ho späť na stránku.',
      'Kalendár a eventy v návodoch sa v otvorenej karte samy posunú na nový deň aj mesiac a pri starších marchoch, prihláškach a správach na fóre vidíš aj rok.',
      'Hľadanie na webe nájde aj migráciu, vedenie a Discord – stačí napísať „pasy“ alebo „vedenie“.',
      'Keď ti bot nemôže napísať, lebo nie si na našom Discorde, web to povie – a pri výpadku Discordu sa správy nestratia.',
      'Keď web práve dostáva novú verziu, otvorená stránka chvíľu počká a načíta sa sama. Rozpísaný formulár na iPhone ostane, keď odchod zrušíš.',
    ],
    cs: [
      'Nová sekce Nástroje v menu: všechny kalkulačky a pomůcky na jednom místě.',
      'Nový nástroj Porovnání skinů města: vyber skin, který máš, a skin ze Zenithu a uvidíš, o kolik budou tvé marche silnější.',
      'Mobil: v menu vidíš stránky svého účtu hned, bez dlouhého posouvání.',
      'Marche hráčů: „Porovnat s mým“ ukáže march jiného hráče vedle tvého – commandery, výbavu, inscriptions i bonusy, shodné řádky jsou ztlumené.',
      'Přehled účtu: tlačítko „Obrázek na pochlubení“ udělá z celého účtu obrázek, který rovnou vložíš do chatu na Discordu nebo stáhneš.',
      'Přehled účtu a Přehled marchů: méně prázdného místa nahoře, marche v rovnoměrných řadách, zlaté rámy commanderů a na širší obrazovce jsou bonusy armamentů hned vidět.',
      'Můj účet: když odcházíš s neuloženým profilem, web se nejdřív zeptá, a zamčená power už nezastaví uložení ostatních údajů.',
      'Přihláška na KvK: přihláška odeslaná z jiného zařízení se nepřepíše a při výpadku signálu zůstane na obrazovce.',
      'Mobil: „zpět“ při otevřeném menu nebo hledání ho zavře a dvojklik na „Smazat“ už nic nesmaže.',
      'Po výpadku signálu se fórum načte samo a návody při další stránce. Rozepsané nové vlákno na fóru zůstane a odpovědi už neukazují text smazané zprávy.',
      'Kalkulačka pasů bere jednotky i jako „300K“ a při přepnutí jazyka zůstanou vyplněná čísla, filtr Slovníku i krok v Crystal Tech.',
      'Připomínky: dva časy, které vyjdou na stejnou minutu, pošle bot jako jednu zprávu a budík „za 1 minutu“ už funguje.',
      'Mobil: na nejužších displejích se dlouhé názvy eventů nelámou uprostřed slova.',
      'Stránky při načítání neposkakují a při ovládání klávesnicí vždy vidíš, kde jsi.',
      'Marche: „zpět“ se před zahozením rozklikané výbavy zeptá, otevřená výbava si načte změny z jiného zařízení a stejný commander nemůže být v marchi dvakrát – výběrem se prohodí.',
      'Marche hráčů: „Rozbalit všechny“ a výběr commandera už na mobilu nezaseknou stránku.',
      'Dvě změny najednou (třeba mobil a počítač) si už nepřekážejí – smazaný march se nevrátí a pořadí marchů zůstane.',
      'Můj účet říká přesně, kdo vidí tvou power: vedení a po zveřejnění požadovaného acclaimu všichni schválení hráči.',
      'Přestupky, Vyhodnocování a Síň slávy nabídnou nepřihlášenému hráči přihlášení a vrátí ho zpět na stránku.',
      'Kalendář a eventy v návodech se v otevřené kartě samy posunou na nový den i měsíc a u starších marchů, přihlášek a zpráv na fóru vidíš i rok.',
      'Hledání na webu najde i migraci, vedení a Discord – stačí napsat „pasy“ nebo „vedení“.',
      'Když ti bot nemůže napsat, protože nejsi na našem Discordu, web to řekne – a při výpadku Discordu se zprávy neztratí.',
      'Když web právě dostává novou verzi, otevřená stránka chvíli počká a načte se sama. Rozepsaný formulář na iPhonu zůstane, když odchod zrušíš.',
    ],
    en: [
      'A new Tools section in the menu: every calculator and helper in one place.',
      'A new tool, the city skin comparison: pick the skin you have and a Zenith skin to see how much stronger your marches get.',
      'Mobile: the menu shows your account pages right away, without long scrolling.',
      'Players’ marches: “Compare with mine” shows another player’s march next to yours – commanders, equipment, inscriptions and bonuses, with equal rows dimmed.',
      'Account overview: the button “Picture to show off” turns your whole account into a picture to paste into a Discord chat or download.',
      'Account overview and March overview: less empty space on top, marches in even rows, gold frames for the commanders, and on a wider screen the armament bonuses are visible right away.',
      'My account: the site asks before you leave with an unsaved profile, and a locked power no longer blocks saving the rest.',
      'KvK sign-up: a sign-up sent from another device is not overwritten, and it stays on screen when you lose the signal.',
      'Phone: going back with the menu or the search open closes it, and a double click on “Delete” no longer deletes anything.',
      'After a loss of signal the forum loads again on its own and the guides on the next page you open. A new forum thread you were writing stays, and replies no longer show the text of a deleted message.',
      'The passport calculator also takes troops as “300K”, and the glossary filter keeps its place in the address.',
      'Reminders: two times that fall on the same minute now come as one message, and an alarm “in 1 minute” works.',
      'Times on the website now show their time zone, and the KvK sign-up asks when you are online in UTC.',
      'Pages no longer jump while they load, and with a keyboard you always see where you are.',
      'Marches: Back asks before dropping unsaved equipment, open equipment picks up changes from another device, and a commander cannot be in a march twice – picking them swaps the two.',
      'Players’ marches: “Expand all” and picking a commander no longer freeze the page on a phone.',
      'Two changes at once (say, on a phone and a computer) no longer clash – a deleted march stays deleted and the order of marches is kept.',
      'My account says exactly who sees your power: the leadership and, once the required acclaim is published, all approved players.',
      'Violations, Evaluation and the Hall of Fame let a signed-out player sign in and bring them back to the page.',
      'The calendar and the events in guides move on to the new day and month by themselves in an open tab, and older marches, sign-ups and forum messages show their year.',
      'The site search also finds migration, the leadership and Discord – just type “passport” or “leader”.',
      'When the bot cannot write to you because you are not on our Discord, the website says so – and messages are not lost when Discord is down.',
      'While the website is getting a new version, an open page waits a moment and loads by itself. A half-filled form on an iPhone stays when you cancel leaving.',
    ],
  },
  {
    date: '2026-12-22',
    version: '1.76.9',
    sk: [
      'Na výbavu sa dá kliknúť aj myšou v strede každého kúska, nielen pri okraji.',
      'Keď odídeš z rozpísaného marchu alebo sa ti skončí prihlásenie, web sa opýta alebo to povie – nič sa nestratí potichu.',
      'Keď ti nepríde budík, dozvieš sa to na stránke Pripomienky, rovnako ako pri evente.',
      'Na najmenších mobiloch sa dlhé tlačidlá a prihláška na KvK zmestia na obrazovku a v širokej tabuľke návodu sa dá posúvať aj klávesnicou.',
      'Ovládanie klávesnicou a čítačkou: pri formulároch a otázkach „Naozaj zmazať?“ sa už nestratí miesto na stránke a „Preskočiť na obsah“ ostane na tej istej stránke.',
      'Podmienky používania už správne uvádzajú aj prihlásenie menom v hre a heslom – prihlásený hráč ich raz potvrdí znova.',
      'Prihláška na KvK: rozpísané formuláre sa už nestrácajú po uložení alebo zrušení inej prihlášky a dvojklik na zrušenie nezmaže aj druhú prihlášku.',
      'Marche: pri pomalom internete sa už nezavrie výbava iného marchu a po návrate na stránku vidíš zmeny z iného zariadenia.',
      'Fórum: srdiečka ťuknuté rýchlo za sebou sa nestratia a text, ktorý píšeš počas odosielania, ostane v políčku.',
      'Priestupky: odpočet trestu končí o polnoci v čase kráľovstva, nech si kdekoľvek.',
      'Prihlásenie: keď sa cez Discord nepodarí, web ti to povie a ponúkne ďalší pokus; po schválení sa stránka KvK otvorí sama.',
      'Pripomienky: ak sa zmena neuloží, web ju už neukazuje ako nastavenú.',
      'Web sa slovenskému prehliadaču otvorí po slovensky – pri prvej návšteve ho niekedy prepol do češtiny.',
      'Hľadanie na webe: presná zhoda je prvá, na poradí slov nezáleží a commander ťa zavedie rovno k svojim párom.',
      'Fórum: po odoslaní správy hneď uvidíš aj správy, ktoré medzitým napísali ostatní.',
      'Hľadanie otvorí najbližší termín eventu, aj keď je až o dva mesiace, nie ten, čo už skončil, a desiatky ďalších drobných opráv.',
      'HP a All DMG sa delia o 4 armamenty (každý dá buď 3,5 % HP, alebo 2 % All DMG) – počíta s tým vyhodnocovanie aj červené upozornenie pri marchi.',
      'Prehľad účtu má nový vzhľad: tvoje čísla na zástave dizajnu a priesvitné karty marchov s bonusmi armamentov k maximu.',
      'Hľadanie v návodoch reaguje hneď a text napísaný počas načítania stránky sa už nestratí.',
      'Názov aliancie na úvode je opäť čitateľný – medzi značkou a menom chýbala medzera.',
    ],
    cs: [
      'Na výbavu jde kliknout i myší uprostřed každého kousku, nejen u okraje.',
      'Když odejdeš od rozepsaného marche nebo ti skončí přihlášení, web se zeptá nebo to řekne – nic se neztratí potichu.',
      'Když ti nepřijde budík, dozvíš se to na stránce Připomínky, stejně jako u eventu.',
      'Na nejmenších mobilech se dlouhá tlačítka a přihláška na KvK vejdou na obrazovku a v široké tabulce návodu se dá posouvat i klávesnicí.',
      'Ovládání klávesnicí a čtečkou: u formulářů a otázek „Opravdu smazat?“ se už neztratí místo na stránce a „Přeskočit na obsah“ zůstane na stejné stránce.',
      'Podmínky používání už správně uvádějí i přihlášení jménem ve hře a heslem – přihlášený hráč je jednou potvrdí znovu.',
      'Přihláška na KvK: rozepsané formuláře se už neztrácejí po uložení nebo zrušení jiné přihlášky a dvojklik na zrušení nesmaže i druhou přihlášku.',
      'Marche: při pomalém internetu se už nezavře výbava jiného marche a po návratu na stránku vidíš změny z jiného zařízení.',
      'Fórum: srdíčka ťuknutá rychle za sebou se neztratí a text, který píšeš během odesílání, zůstane v políčku.',
      'Přestupky: odpočet trestu končí o půlnoci v čase království, ať jsi kdekoli.',
      'Přihlášení: když se přes Discord nepodaří, web ti to řekne a nabídne další pokus; po schválení se stránka KvK otevře sama.',
      'Připomínky: pokud se změna neuloží, web ji už neukazuje jako nastavenou.',
      'Web se slovenskému prohlížeči otevře slovensky – při první návštěvě ho někdy přepnul do češtiny.',
      'Hledání na webu: přesná shoda je první, na pořadí slov nezáleží a commander tě zavede rovnou ke svým párům.',
      'Fórum: po odeslání zprávy hned uvidíš i zprávy, které mezitím napsali ostatní.',
      'Hledání otevře nejbližší termín eventu, i když je až za dva měsíce, ne ten, co už skončil, a desítky dalších drobných oprav.',
      'HP a All DMG se dělí o 4 armamenty (každý dá buď 3,5 % HP, nebo 2 % All DMG) – počítá s tím vyhodnocování i červené upozornění u marche.',
      'Přehled účtu má nový vzhled: tvoje čísla na zástavě vzhledu a průsvitné karty marchů s bonusy armamentů k maximu.',
      'Hledání v návodech reaguje hned a text napsaný během načítání stránky se už neztratí.',
      'Název aliance na úvodu je opět čitelný – mezi značkou a jménem chyběla mezera.',
    ],
    en: [
      'A click in the middle of an item opens its slot, not only one near the edge.',
      'Leaving a half-filled march asks first, and the site says when you have been signed out – nothing is lost silently.',
      'When an alarm does not reach you, the Reminders page tells you, the same as for an event.',
      'On the smallest phones long buttons and the KvK sign-up fit the screen, and a wide table in a guide can be scrolled with the keyboard too.',
      'Keyboard and screen readers: forms and “Really delete?” questions no longer lose your place on the page, and “Skip to content” stays on the same page.',
      'KvK sign-up: a form you are filling in is no longer lost when you save or withdraw another sign-up, and a double click on withdraw never takes the second one too.',
      'Marches: on a slow connection the equipment of another march no longer closes, and coming back to the page shows changes made on another device.',
      'Forum: hearts tapped quickly one after another are no longer lost, and text you type while a message is being sent stays in the box.',
      'Violations: the penalty countdown ends at midnight kingdom time, wherever you are.',
      'Signing in: when Discord fails, the website tells you and offers another try; once you are approved, the KvK page opens by itself.',
      'Reminders: a change that could not be saved is no longer shown as set.',
      'The site search puts exact matches first, takes words in any order and leads from a commander straight to the pairs.',
      'Forum: after sending a message you see right away what others wrote in the meantime.',
      'The search opens the next run of an event, even one two months away, instead of one that is over, plus dozens of other small fixes.',
      'HP and All DMG share the 4 armaments (each gives either 3.5% HP or 2% All DMG) – the evaluation and the red warning on a march count with it.',
      'The account overview has a new look: your numbers on a banner of the design and see-through march cards, with armament bonuses shown against their cap.',
      'The guide search answers at once and keeps what you type while the page is still loading.',
      'Dates and numbers are written the English way everywhere, and the bot’s messages say which time zone they use.',
    ],
  },
  {
    date: '2026-12-19',
    version: '1.72.0',
    sk: [
      'Noví commanderi Julius Caesar Prime a Cleopatra Prime: dajú sa vybrať pri marchoch aj prihláškach na KvK a vyhodnocovanie pozná ich páry.',
      'Páry pre lukostrelcov, jazdu a pechotu sú aktualizované: Qin Shi Huang s Cleopatrou Prime je najlepšia armáda v hre, Caesar sa hodí za Achilla, Sun Tzu aj Yi To.',
      'Web sa načíta rýchlejšie – stiahne texty len v jazyku, v ktorom ho čítaš.',
    ],
    cs: [
      'Noví commandeři Julius Caesar Prime a Cleopatra Prime: dají se vybrat u marchů i přihlášek na KvK a vyhodnocování zná jejich páry.',
      'Páry pro lučištníky, jízdu a pěchotu jsou aktualizované: Qin Shi Huang s Cleopatrou Prime je nejlepší armáda ve hře, Caesar se hodí za Achilla, Sun Tzu i Yi To.',
      'Web se načte rychleji – stáhne texty jen v jazyce, ve kterém ho čteš.',
    ],
    en: ['The website is now in English: calendar, guides, KvK sign-ups and Discord reminders.'],
  },
  {
    date: '2026-12-09',
    version: '1.71.1',
    sk: [
      'Nový návod Reset commandera: koho pred eventom Rites of Renewal resetovať, koho nechať a komu dať zlaté hlavy – aj s príkladom, koľko gemov treba.',
      'Na úvode a navrchu Návodov sú teraz zvýraznené dva nové návody: Crystal Tech a Reset commandera.',
    ],
    cs: [
      'Nový návod Reset commandera: koho před eventem Rites of Renewal resetovat, koho nechat a komu dát zlaté hlavy – i s příkladem, kolik gemů je potřeba.',
      'Na úvodu a nahoře v Návodech jsou teď zvýrazněné dva nové návody: Crystal Tech a Reset commandera.',
    ],
  },
  {
    date: '2026-12-02',
    version: '1.71.0',
    sk: [
      'Nový návod Crystal Tech na KvK: klikací strom výskumu s postupom krok za krokom pre tvoje jednotky, cenou v kryštáloch a radami pre F2P a low spenderov.',
      'Nové návody sú zvýraznené na úvodnej stránke aj navrchu Návodov.',
    ],
    cs: [
      'Nový návod Crystal Tech na KvK: klikací strom výzkumu s postupem krok za krokem pro tvoje jednotky, cenou v krystalech a radami pro F2P a low spendery.',
      'Nové návody jsou zvýrazněné na úvodní stránce i nahoře v Návodech.',
    ],
  },
  {
    date: '2026-11-30',
    version: '1.70.1',
    sk: [
      'Vyhodnocovanie KvK: vedenie si zapisuje aktuálny acclaim hráčov a vidí, koľko percent požadovaného majú splnených.',
      'Požadovaný acclaim: pri každom hráčovi aj dosiahnutý acclaim a koľko percent má splnených, kto má nulu, dostane palec dole.',
    ],
    cs: [
      'Vyhodnocování KvK: vedení si zapisuje aktuální acclaim hráčů a vidí, kolik procent požadovaného mají splněno.',
      'Požadovaný acclaim: u každého hráče i dosažený acclaim a kolik procent má splněno, kdo má nulu, dostane palec dolů.',
    ],
  },
  {
    date: '2026-11-27',
    version: '1.69.0',
    sk: ['Kalendár: 20 GH má štvrtý typ Game of Power – na max. odmenu treba 910 000 power.'],
    cs: ['Kalendář: 20 GH má čtvrtý typ Game of Power – na max. odměnu je potřeba 910 000 power.'],
  },
  {
    date: '2026-11-24',
    version: '1.69.0',
    sk: ['Nový návod Ako nastaviť armády na zber od Smrťáka: páry podľa suroviny, výbava, talenty a formácia pre hlavný účet aj farmy.'],
    cs: ['Nový návod Jak nastavit armády na těžbu od Smrťáka: páry podle suroviny, výbava, talenty a formace pro hlavní účet i farmy.'],
  },
  {
    date: '2026-11-18',
    version: '1.69.0',
    sk: [
      'Môj účet: kill points stačí napísať v miliardách (8,8) a najvyšší acclaim v miliónoch (79,5).',
      'Priestupky: nová stránka v menu účtu – pravidlá kráľovstva a kto má práve strike a dokedy mu trvá trest.',
    ],
    cs: [
      'Můj účet: kill points stačí napsat v miliardách (8,8) a nejvyšší acclaim v milionech (79,5).',
      'Přestupky: nová stránka v menu účtu – pravidla království a kdo má právě strike a dokdy mu trvá trest.',
    ],
  },
  {
    date: '2026-11-17',
    version: '1.68.1',
    sk: [
      'Noví pešiaci Yi To a Selim I: dajú sa vybrať pri marchoch aj prihláškach na KvK a návody na páry pre pechotu a garrison s nimi už rátajú.',
      'Môj účet: keď vedenie zamkne power (napríklad počas vyhodnocovania KvK), pole power sa nedá meniť a pripomienka chýbajúcej power sa neukazuje.',
    ],
    cs: [
      'Noví pěšáci Yi To a Selim I: dají se vybrat u marchů i přihlášek na KvK a návody na páry pro pěchotu a garrison s nimi už počítají.',
      'Můj účet: když vedení zamkne power (například během vyhodnocování KvK), pole power nejde měnit a připomínka chybějící power se neukazuje.',
    ],
  },
  {
    date: '2026-11-16',
    version: '1.67.4',
    sk: ['Sieň legiend: archív s jedným Ničiteľom pevností má správny týždeň 26. 10. – 1. 11. 2026.'],
    cs: ['Síň legend: archiv s jedním Ničitelem pevností má správný týden 26. 10. – 1. 11. 2026.'],
  },
  {
    date: '2026-11-13',
    version: '1.67.3',
    sk: [
      'Discord: čas v pripomienkach a budíkoch je po slovensky alebo po česky podľa tvojho jazyka – už nie podľa jazyka Discord aplikácie.',
      'Discord: upozornenia na eventy v kanáli sú jeden krátky riadok, kanál je prehľadnejší.',
    ],
    cs: [
      'Discord: čas v připomínkách a budících je slovensky nebo česky podle tvého jazyka – už ne podle jazyka Discord aplikace.',
      'Discord: upozornění na eventy v kanálu jsou jeden krátký řádek, kanál je přehlednější.',
    ],
  },
  {
    date: '2026-11-12',
    version: '1.67.0',
    sk: [
      'Kalendár: 20 GH má nový typ Lord of War – na max. odmenu treba 420 000 power.',
      'Môj účet: prehľadnejší profil – meno, jazyk a údaje z hry v paneloch a jedno tlačidlo Uložiť, ktoré sa rozsvieti, keď niečo zmeníš.',
      'Môj účet: VIP level 1 až 19, najvyšší SVIP zapneš prepínačom.',
      'Fórum: správy sú stále predvolene anonymné, ale prihlásený hráč môže prepínačom „Pod menom“ napísať so svojím menom a avatarom.',
    ],
    cs: [
      'Kalendář: 20 GH má nový typ Lord of War – na max. odměnu je potřeba 420 000 power.',
      'Můj účet: přehlednější profil – jméno, jazyk a údaje ze hry v panelech a jedno tlačítko Uložit, které se rozsvítí, když něco změníš.',
      'Můj účet: VIP level 1 až 19, nejvyšší SVIP zapneš přepínačem.',
      'Fórum: zprávy jsou dál ve výchozím nastavení anonymní, ale přihlášený hráč může přepínačem „Pod jménem“ napsat se svým jménem a avatarem.',
    ],
  },
  {
    date: '2026-11-11',
    version: '1.65.2',
    sk: [
      'Ikony jednotiek majú farby ako v hre: pechota modrá, jazda zelená, lukostrelci červení – v návodoch, pri marchoch aj v Sieni slávy. Krit na výbave ostáva červený.',
      'Prehľad účtu: All DMG má oranžovú hviezdu ako v hre.',
      'Prehľad účtu: z neho sa už dá prepnúť späť na ostatné záložky Marche.',
      'Prehľad účtu: marche sú v stĺpcoch zarovnané – formácia a bonusy sú vždy na rovnakej výške, All DMG s 0 % sa neukazuje.',
      'Môj účet: namiesto deads si zapíš svoj najvyšší acclaim, uvidíš ho v Prehľade účtu.',
    ],
    cs: [
      'Ikony jednotek mají barvy jako ve hře: pěchota modrá, jízda zelená, lučištníci červení – v návodech, u marchů i v Síni slávy. Krit na výbavě zůstává červený.',
      'Přehled účtu: All DMG má oranžovou hvězdu jako ve hře.',
      'Přehled účtu: z něj se už dá přepnout zpět na ostatní záložky Marche.',
      'Přehled účtu: marche jsou ve sloupcích zarovnané – formace a bonusy jsou vždy ve stejné výšce, All DMG s 0 % se neukazuje.',
      'Můj účet: místo deads si zapiš svůj nejvyšší acclaim, uvidíš ho v Přehledu účtu.',
    ],
  },
  {
    date: '2026-11-10',
    version: '1.65.0',
    sk: [
      'Marche: nová záložka Prehľad účtu – tvoj účet a všetky marche vedľa seba ako v hre, na širokom monitore až 7 v rade.',
      'Môj účet: zapíš si VIP level, kill points a deads (stačí 8.8B alebo 24M), uvidíš ich v Prehľade účtu.',
    ],
    cs: [
      'Marche: nová záložka Přehled účtu – tvůj účet a všechny marche vedle sebe jako ve hře, na širokém monitoru až 7 v řadě.',
      'Můj účet: zapiš si VIP level, kill points a deads (stačí 8.8B nebo 24M), uvidíš je v Přehledu účtu.',
    ],
  },
  {
    date: '2026-11-08',
    version: '1.64.3',
    sk: [
      'Sieň slávy: pri Ničiteľoch pevností je už len číslo, bez slova „pevností“ – na webe aj na Discorde.',
      'Sieň legiend: archivovaní Ničitelia pevností majú ako nadpis týždeň, za ktorý boli.',
    ],
    cs: [
      'Síň slávy: u Ničitelů pevností je už jen číslo, bez slova „pevností“ – na webu i na Discordu.',
      'Síň legend: archivovaní Ničitelé pevností mají jako nadpis týden, za který byli.',
    ],
  },
  {
    date: '2026-11-07',
    version: '1.64.0',
    sk: [
      'Sieň slávy: Ničitelia pevností až s piatimi menami a dátumom týždňa; nové poradie príde aj do Discord kanála sieň-slávy – prví traja vedľa seba, víťaz s avatarom.',
      'Sieň slávy: odchádzajúci týždeň sa uloží do Siene legiend aj s dátumom, nič sa nestratí.',
    ],
    cs: [
      'Síň slávy: Ničitelé pevností až s pěti jmény a datem týdne; nové pořadí přijde i do Discord kanálu sieň-slávy – první tři vedle sebe, vítěz s avatarem.',
      'Síň slávy: odcházející týden se uloží do Síně legend i s datem, nic se neztratí.',
    ],
  },
  {
    date: '2026-11-04',
    version: '1.62.0',
    sk: [
      'Úvod: pod O kráľovstve pribudla Múdrosť kráľovstva – screenshot z mapy, ktorý pozná každý z nás.',
      'Múdrosti kráľovstva môžeš dať like alebo srdiečko – stačí byť prihlásený.',
      'Požadovaný acclaim: kto má viac power, než unesú jeho marche, dostane prirážku – rovnakú za každý milión navyše, aj nad 105 M pri piatich marchoch.',
      'Vyhodnocovanie KvK pre vedenie: ručná úprava acclaimu je vidieť priamo v tabuľke vedľa požadovaného acclaimu.',
      'Vyhodnocovanie KvK pre vedenie: stĺpec a filter Minulé KvK nesplnil – takému hráčovi sa prirážka za power násobí.',
    ],
    cs: [
      'Úvod: pod O království přibyla Moudrost království – screenshot z mapy, který zná každý z nás.',
      'Moudrosti království můžeš dát like nebo srdíčko – stačí být přihlášený.',
      'Požadovaný acclaim: kdo má víc power, než unesou jeho marche, dostane přirážku – stejnou za každý milion navíc, i nad 105 M u pěti marchů.',
      'Vyhodnocování KvK pro vedení: ruční úprava acclaimu je vidět přímo v tabulce vedle požadovaného acclaimu.',
      'Vyhodnocování KvK pro vedení: sloupec a filtr Minulé KvK nesplnil – takovému hráči se přirážka za power násobí.',
    ],
  },
  {
    date: '2026-11-03',
    version: '1.60.0',
    sk: [
      'Hľadanie po celom webe: lupa v hlavičke (alebo kláves /) nájde stránky, návody, pojmy zo Slovníka, commanderov aj eventy.',
      'Prihláška na KvK: rozpísaná a neuložená sa už nestratí omylom – odkaz na inú stránku aj zatvorenie karty sa najprv opýtajú.',
      'Nové inscriptions Delty 2 majú rovnaké body ako Wedge 2 a Pincer 2 – zlaté 50, modré 30 a 20.',
      'Kalendár: hráč bez Discordu sa po prepojení s Discordom vráti rovno k eventu a nastaví si pripomienku.',
      'Nájdi pár pre commandera: presnejšia hláška, keď pár pre takého commandera v návodoch nemáme.',
      'Inscriptions sa počítajú po armamentoch: plné body sú 4 zlaté najvyššieho tieru, biela zlatú len doplní, nenahradí.',
      'Prihláška na KvK sa volá KvK rally / garrison – je len pre tých, čo chcú viesť rally alebo držať garrison.',
      'Pri výbave a armamentoch rally či garrisonu pribudlo Načítať z marchu – stačí upraviť, čo sa líši.',
      'Skóre výbavy a armamentov: 100 bodov je až všetko na maxime, armamenty už nevychádzajú vyššie, než majú.',
      'Sieň slávy: pod kútmi pribudla Sieň legiend – víťazi minulých KvK a týždňov, ktorých vedenie uložilo do archívu.',
      'Sieň slávy: nová zástava Najlepšia výbava – najlepší hráč na pechotu, jazdu a lukostrelcov podľa výbavy a armamentov naklikaných na webe.',
      'Marche a prihlášky na KvK: pod commandermi odkaz Návod k páru, alebo Páry pre commandera, ak tento pár v našich návodoch nie je.',
      'Výbava a armamenty: neuložené zmeny sa už nestratia omylom – Esc, krížik, Zrušiť aj zatvorenie karty sa najprv opýtajú.',
      'Požadovaný acclaim: Ivar so skillmi 5511 sa už počíta takmer ako plný pár.',
      'Armamenty: na jednom armamente je najviac jedna zlatá alebo modrá inscription, ďalšia len biela – ako v hre.',
      'March a prihláška na KvK uložené skôr s dvoma zlatými či modrými na jednom armamente sú červené a odkaz Oprav armamenty otvorí ten armament.',
    ],
    cs: [
      'Hledání po celém webu: lupa v hlavičce (nebo klávesa /) najde stránky, návody, pojmy ze Slovníku, commandery i eventy.',
      'Přihláška na KvK: rozepsaná a neuložená se už neztratí omylem – odkaz na jinou stránku i zavření karty se nejdřív zeptají.',
      'Nové inscriptions Delty 2 mají stejné body jako Wedge 2 a Pincer 2 – zlaté 50, modré 30 a 20.',
      'Kalendář: hráč bez Discordu se po propojení s Discordem vrátí rovnou k eventu a nastaví si připomínku.',
      'Najdi pár pro commandera: přesnější hláška, když pár pro takového commandera v návodech nemáme.',
      'Inscriptions se počítají po armamentech: plné body jsou 4 zlaté nejvyššího tieru, bílá zlatou jen doplní, nenahradí.',
      'Přihláška na KvK se jmenuje KvK rally / garrison – je jen pro ty, kdo chtějí vést rally nebo držet garrison.',
      'U výbavy a armamentů rally či garrisonu přibylo Načíst z marche – stačí upravit, co se liší.',
      'Skóre výbavy a armamentů: 100 bodů je až všechno na maximu, armamenty už nevycházejí výš, než mají.',
      'Síň slávy: pod koutky přibyla Síň legend – vítězové minulých KvK a týdnů, které vedení uložilo do archivu.',
      'Síň slávy: nový prapor Nejlepší výbava – nejlepší hráč na pěchotu, jízdu a lukostřelce podle výbavy a armamentů naklikaných na webu.',
      'Marche a přihlášky na KvK: pod commandery odkaz Návod k páru, nebo Páry pro commandera, pokud tento pár v našich návodech není.',
      'Výbava a armamenty: neuložené změny se už neztratí omylem – Esc, křížek, Zrušit i zavření karty se nejdřív zeptají.',
      'Požadovaný acclaim: Ivar se skilly 5511 se už počítá skoro jako plný pár.',
      'Armamenty: na jednom armamentu je nejvýš jedna zlatá nebo modrá inscription, další jen bílá – jako ve hře.',
      'March a přihláška na KvK uložené dřív se dvěma zlatými či modrými na jednom armamentu jsou červené a odkaz Oprav armamenty otevře ten armament.',
    ],
  },
  {
    date: '2026-11-02',
    version: '1.56.4',
    sk: [
      'Opravené: hráč prihlásený menom v hre a heslom (bez Discordu) už pošle prihlášku na KvK.',
      'Opravené: neschválený hráč už nemení prihlášky na KvK.',
    ],
    cs: [
      'Opraveno: hráč přihlášený jménem ve hře a heslem (bez Discordu) už odešle přihlášku na KvK.',
      'Opraveno: neschválený hráč už nemění přihlášky na KvK.',
    ],
  },
  {
    date: '2026-11-01',
    version: '1.56.1',
    sk: [
      'Armamenty sa naklikávajú ako v hre: formácia v strede, Scroll a Instrument hore, Emblem a Flag dole – ťukni na armament a vyber jeho inscriptions.',
      'Pri každej inscription na marchi je ikona jej armamentu, zoradené ako v hre.',
    ],
    cs: [
      'Armamenty se naklikávají jako ve hře: formace uprostřed, Scroll a Instrument nahoře, Emblem a Flag dole – ťukni na armament a vyber jeho inscriptions.',
      'U každé inscription na marchi je ikona jejího armamentu, seřazené jako ve hře.',
    ],
  },
  {
    date: '2026-10-30',
    version: '1.55.0',
    sk: [
      'March bez naklikanej výbavy alebo armamentov je červený ako march so zlým párom – hneď vidíš, čo doplniť.',
      'Pribudla táto stránka s novinkami.',
    ],
    cs: [
      'March bez naklikané výbavy nebo armamentů je červený jako march se špatným párem – hned vidíš, co doplnit.',
      'Přibyla tato stránka s novinkami.',
    ],
  },
  {
    date: '2026-10-29',
    version: '1.54.1',
    sk: [
      'Delta má nové armamenty z updatu 1.1.13 – 4 zlaté a 4 modré inscriptions na naklikanie.',
      'Prihlášky na KvK ukazujú vedeniu Top 5 podľa výbavy pri každom type jednotiek.',
      'Vedenie posiela vybrané oznámenia eventov do kanála na Discorde.',
      'Sieň slávy: kategória s najviac menami stojí v strede.',
    ],
    cs: [
      'Delta má nové armamenty z updatu 1.1.13 – 4 zlaté a 4 modré inscriptions k naklikání.',
      'Přihlášky na KvK ukazují vedení Top 5 podle výbavy u každého typu jednotek.',
      'Vedení posílá vybraná oznámení eventů do kanálu na Discordu.',
      'Síň slávy: kategorie s nejvíc jmény stojí uprostřed.',
    ],
  },
  {
    date: '2026-10-28',
    version: '1.53.0',
    sk: [
      'Nová Sieň slávy pre schválených hráčov – Ničiteľ pevností za týždeň, Top KP za KvK, Rally líder, Strážca garrisonu, Pomocná ruka, KvK Leader a kútik hanby.',
      'Vzhľad rytierskeho turnaja: zástavy na tribúne, štíty padlých a pavilón šašov.',
    ],
    cs: [
      'Nová Síň slávy pro schválené hráče – Ničitel pevností za týden, Top KP za KvK, Rally lídr, Strážce garrisonu, Pomocná ruka, KvK Leader a koutek hanby.',
      'Vzhled rytířského turnaje: korouhve na tribuně, štíty padlých a pavilon šašků.',
    ],
  },
  {
    date: '2026-10-27',
    version: '1.47.3',
    sk: [
      'Vlajky SK a CZ na hrade aj v prepínači jazyka.',
      'Marche otvoria najprv tvoje vlastné, marche ostatných sú na druhej záložke.',
    ],
    cs: [
      'Vlajky SK a CZ na hradě i v přepínači jazyka.',
      'Marche otevřou nejdřív tvoje vlastní, marche ostatních jsou na druhé záložce.',
    ],
  },
  {
    date: '2026-10-26',
    version: '1.47.1',
    sk: [
      'Fórum je širšie a dlhé príspevky sa čítajú pohodlnejšie.',
      'Požadovaný acclaim sa počíta podľa výsledkov minulého KvK.',
    ],
    cs: [
      'Fórum je širší a dlouhé příspěvky se čtou pohodlněji.',
      'Požadovaný acclaim se počítá podle výsledků minulého KvK.',
    ],
  },
  {
    date: '2026-10-25',
    version: '1.46.0',
    sk: [
      'Anonymné Fórum – vlákna pre všetkých, bez mena, s lajkami a odpoveďami na konkrétnu správu.',
      'Odpočet do začiatku KvK na úvodnej stránke.',
    ],
    cs: [
      'Anonymní Fórum – vlákna pro všechny, bez jména, s lajky a odpověďmi na konkrétní zprávu.',
      'Odpočet do začátku KvK na úvodní stránce.',
    ],
  },
  {
    date: '2026-10-24',
    version: '1.43.0',
    sk: [
      'Prihlášku na KvK vyplníš z vlastného marchu jedným výberom.',
      'Nový výpočet požadovaného acclaimu: power × počet marchov × kvalita.',
    ],
    cs: [
      'Přihlášku na KvK vyplníš z vlastního marche jedním výběrem.',
      'Nový výpočet požadovaného acclaimu: power × počet marchů × kvalita.',
    ],
  },
  {
    date: '2026-10-23',
    version: '1.41.1',
    sk: [
      'Požadovaný acclaim vidí každý schválený hráč.',
      'Vedenie vidí pri prihláškach na KvK najlepších hráčov podľa výbavy.',
    ],
    cs: [
      'Požadovaný acclaim vidí každý schválený hráč.',
      'Vedení vidí u přihlášek na KvK nejlepší hráče podle výbavy.',
    ],
  },
  {
    date: '2026-10-22',
    version: '1.39.0',
    sk: ['Na KvK sa môžeš prihlásiť dvakrát na rally a dvakrát na garrison – napríklad s dvoma rôznymi pármi.'],
    cs: ['Na KvK se můžeš přihlásit dvakrát na rally a dvakrát na garrison – třeba se dvěma různými páry.'],
  },
  {
    date: '2026-10-20',
    version: '1.38.0',
    sk: [
      'Prihláška na KvK má krátky dotazník – koľko dávaš do KvK a kedy si online.',
      'Vedenie filtruje prihlášky podľa času online.',
    ],
    cs: [
      'Přihláška na KvK má krátký dotazník – kolik dáváš do KvK a kdy jsi online.',
      'Vedení filtruje přihlášky podle času online.',
    ],
  },
  {
    date: '2026-10-19',
    version: '1.35.1',
    sk: [
      'Top 5 equip pre R4 – hráči s najlepšou výbavou na pechotu, jazdu a lukostrelcov.',
      'Preklep v bonusoch armamentov (nad 14 %, All DMG nad 8 %) svieti načerveno.',
    ],
    cs: [
      'Top 5 equip pro R4 – hráči s nejlepší výbavou na pěchotu, jízdu a lučištníky.',
      'Překlep v bonusech armamentů (nad 14 %, All DMG nad 8 %) svítí červeně.',
    ],
  },
  {
    date: '2026-10-18',
    version: '1.34.4',
    sk: ['Eventy majú typy (20 GH: Training Day…) aj s tým, čo treba na maximálnu odmenu – v kalendári aj v pripomienkach.'],
    cs: ['Eventy mají typy (20 GH: Training Day…) i s tím, co je potřeba na maximální odměnu – v kalendáři i v připomínkách.'],
  },
  {
    date: '2026-10-17',
    version: '1.33.0',
    sk: ['Prihlásenie aj bez Discordu – menom v hre a heslom.'],
    cs: ['Přihlášení i bez Discordu – jménem ve hře a heslem.'],
  },
  {
    date: '2026-10-16',
    version: '1.32.3',
    sk: [
      'Vyhodnocovanie KvK počíta tvoje najsilnejšie marche, nie prvé v poradí – silný march na konci zoznamu sa už nestratí.',
    ],
    cs: [
      'Vyhodnocování KvK počítá tvé nejsilnější marche, ne první v pořadí – silný march na konci seznamu se už neztratí.',
    ],
  },
  {
    date: '2026-10-14',
    version: '1.32.2',
    sk: [
      'Poradie vlastných marchov a veta, koľko z nich sa počíta do vyhodnocovania KvK.',
      'Zlý pár commanderov alebo formácia svieti načerveno a bot ti napíše, čo opraviť.',
      'Vedenie zverejňuje požadovaný acclaim – každý vidí, koľko sa od neho na KvK čaká.',
      'Po schválení ti bot pošle správu, že môžeš pridať marche a prihlášku na KvK.',
      'Aktuálnu power si zapíšeš na Môj účet.',
    ],
    cs: [
      'Pořadí vlastních marchů a věta, kolik z nich se počítá do vyhodnocování KvK.',
      'Špatný pár commanderů nebo formace svítí červeně a bot ti napíše, co opravit.',
      'Vedení zveřejňuje požadovaný acclaim – každý vidí, kolik se od něj na KvK čeká.',
      'Po schválení ti bot pošle zprávu, že můžeš přidat marche a přihlášku na KvK.',
      'Aktuální power si zapíšeš na Můj účet.',
    ],
  },
  {
    date: '2026-10-13',
    version: '1.26.1',
    sk: ['Karty marchov sú kompaktnejšie, všetky čísla ukáže tlačidlo Detail.'],
    cs: ['Karty marchů jsou kompaktnější, všechna čísla ukáže tlačítko Detail.'],
  },
  {
    date: '2026-10-12',
    version: '1.24.5',
    sk: [
      'Výbavu a armamenty marchu si naklikáš – predmety s critom a iconic, formácie aj inscriptions.',
      'Prihláška na KvK sa vypĺňa rovnako ako march, bez screenshotov.',
      'Nových hráčov schvaľuje vedenie, potom pridajú marche a prihlášku na KvK; raz potvrdíš podmienky používania.',
      'Skilly commanderov pri marchi (expertise alebo napr. 5111).',
    ],
    cs: [
      'Výbavu a armamenty marche si naklikáš – předměty s critem a iconic, formace i inscriptions.',
      'Přihláška na KvK se vyplňuje stejně jako march, bez screenshotů.',
      'Nové hráče schvaluje vedení, pak přidají marche a přihlášku na KvK; jednou potvrdíš podmínky používání.',
      'Skilly commanderů u marche (expertise nebo např. 5111).',
    ],
  },
  {
    date: '2026-10-11',
    version: '1.18.10',
    sk: [
      'Prihláška na KvK a Marche hráčov na porovnanie.',
      'Na KvK sa prihlásiš na rally aj garrison zvlášť; prihláška platí, kým ju nezrušíš.',
      'Vyberieš si, či tvoje marche vidia všetci hráči, alebo len vedenie.',
      'Meno v hre je povinné – web ťa po prvom prihlásení pošle nastaviť si ho.',
      'Budíky – bot ti pripomenie štít či čokoľvek iné.',
      'Kalkulačka pasov na migráciu a Slovník pojmov.',
      'Hľadanie v návodoch a „Čo môžem postaviť“ z commanderov, ktorých máš.',
    ],
    cs: [
      'Přihláška na KvK a Marche hráčů k porovnání.',
      'Na KvK se přihlásíš na rally i garrison zvlášť; přihláška platí, dokud ji nezrušíš.',
      'Vybereš si, jestli tvoje marche vidí všichni hráči, nebo jen vedení.',
      'Jméno ve hře je povinné – web tě po prvním přihlášení pošle nastavit si ho.',
      'Budíky – bot ti připomene štít nebo cokoli jiného.',
      'Kalkulačka pasů na migraci a Slovník pojmů.',
      'Hledání v návodech a „Co můžu postavit“ z commanderů, které máš.',
    ],
  },
  {
    date: '2026-10-10',
    version: '1.6.3',
    sk: [
      'Odber kalendára eventov do mobilu (Google, iPhone, Outlook).',
      'Rozcestník návodov, hľadanie páru pre commandera a nová kategória Tipy a triky.',
      'Herné eventy pripomíname deň vopred o 18:00, nie v noci.',
    ],
    cs: [
      'Odběr kalendáře eventů do mobilu (Google, iPhone, Outlook).',
      'Rozcestník návodů, hledání páru pro commandera a nová kategorie Tipy a triky.',
      'Herní eventy připomínáme den předem v 18:00, ne v noci.',
    ],
  },
  {
    date: '2026-10-09',
    version: '1.1.1',
    sk: ['Prvá očíslovaná verzia webu – kalendár eventov, pripomienky od bota na Discorde, návody a stránka O nás.'],
    cs: ['První očíslovaná verze webu – kalendář eventů, připomínky od bota na Discordu, návody a stránka O nás.'],
  },
];
