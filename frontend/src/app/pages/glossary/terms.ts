import { GuideCategory } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';

export type TermGroup = 'kingdom' | 'battle' | 'account' | 'alliance';

export interface Term {
  /** the anchor: /glossary#kvk */
  id: string;
  /** as players write it */
  term: string;
  /** the Czech form when it differs (Migrácia / Migrace) */
  termCs?: string;
  /** the English form when it differs (Migrácia / Migration) */
  termEn?: string;
  /** what the abbreviation stands for (English, as in the game) */
  full?: string;
  group: TermGroup;
  sk: string;
  cs: string;
  en: string;
  guide?: { category: GuideCategory; slug: string };
}

/**
 * The glossary of /glossary. It lives in the page's own chunk, not in sk.ts/cs.ts – the initial bundle has a budget
 * (angular.json) and every page would load it. Game terms stay as players use them (CLAUDE.md); both languages are
 * kept side by side and a test checks none is empty.
 */
export const TERMS: Term[] = [
  // ---------------------------------------------------------------- kingdom and events
  {
    id: 'kd',
    term: 'KD',
    full: 'Kingdom',
    group: 'kingdom',
    sk: `Kráľovstvo – herný server s vlastným číslom. Naše je KD ${INSTANCE.kd}.`,
    cs: `Království – herní server s vlastním číslem. Naše je KD ${INSTANCE.kd}.`,
    en: 'Kingdom – a game server with its own number.',
  },
  {
    id: 'kvk',
    term: 'KvK',
    full: 'Kingdom versus Kingdom',
    group: 'kingdom',
    sk: 'Sezóna, v ktorej proti sebe na spoločnej mape bojuje niekoľko kráľovstiev.',
    cs: 'Sezóna, ve které proti sobě na společné mapě bojuje několik království.',
    en: 'A season in which several kingdoms fight each other on a shared map.',
    guide: { category: 'eventy', slug: 'priprava-na-kvk' },
  },
  {
    id: 'soc',
    term: 'SoC',
    full: 'Season of Conquest',
    group: 'kingdom',
    sk: 'Neskoršie KvK sezóny s vlastnými pravidlami a mapami.',
    cs: 'Pozdější KvK sezóny s vlastními pravidly a mapami.',
    en: 'Later KvK seasons with their own rules and maps.',
    guide: { category: 'eventy', slug: 'season-of-conquest' },
  },
  {
    id: 'mge',
    term: 'MGE',
    full: 'Mightiest Governor Event',
    group: 'kingdom',
    sk: 'Súťaž o body, v ktorej najlepší hráči získajú sochy commandera.',
    cs: 'Soutěž o body, ve které nejlepší hráči získají sochy commandera.',
    en: 'A points contest in which the top players win commander sculptures.',
    guide: { category: 'eventy', slug: 'mightiest-governor-mge' },
  },
  {
    id: 'aoo',
    term: 'AoO',
    full: 'Ark of Osiris',
    group: 'kingdom',
    sk: 'Aliančný event 30 na 30 hráčov o archu na samostatnej mape.',
    cs: 'Alianční event 30 na 30 hráčů o archu na samostatné mapě.',
    en: 'A 30 vs 30 alliance event for the ark on a separate map.',
    guide: { category: 'eventy', slug: 'ark-of-osiris' },
  },
  {
    id: 'mtg',
    term: 'MTG',
    full: 'More Than Gems',
    group: 'kingdom',
    sk: 'Event, v ktorom za minuté gemy dostaneš odmeny navyše.',
    cs: 'Event, ve kterém za utracené gemy dostaneš odměny navíc.',
    en: 'An event that gives you extra rewards for the gems you spend.',
    guide: { category: 'eventy', slug: 'more-than-gems' },
  },
  {
    id: 'wof',
    term: 'WoF',
    full: 'Wheel of Fortune',
    group: 'kingdom',
    sk: 'Koleso šťastia – za gemy točíš o sochy legendárneho commandera.',
    cs: 'Kolo štěstí – za gemy točíš o sochy legendárního commandera.',
    en: 'A wheel you spin with gems for sculptures of a legendary commander.',
    guide: { category: 'eventy', slug: 'wheel-of-fortune' },
  },
  {
    id: 'gh',
    term: 'GH',
    full: 'Gold Heads',
    group: 'kingdom',
    sk: 'Zlaté hlavy – sochy legendárnych commanderov.',
    cs: 'Zlaté hlavy – sochy legendárních commanderů.',
    en: 'Legendary commander sculptures.',
  },
  {
    id: 'utc',
    term: 'UTC',
    group: 'kingdom',
    sk: 'Herný čas. Denný reset a začiatok eventov sú o 00:00 UTC, u nás o 01:00 v zime a 02:00 v lete.',
    cs: 'Herní čas. Denní reset a začátek eventů jsou v 00:00 UTC, u nás v 01:00 v zimě a 02:00 v létě.',
    en: 'Game time. The daily reset and event starts are at 00:00 UTC.',
  },
  {
    id: 'migracia',
    term: 'Migrácia',
    termCs: 'Migrace',
    termEn: 'Migration',
    full: 'Migration',
    group: 'kingdom',
    sk: 'Presun účtu do iného kráľovstva za pasy (Passport Pages). Ich počet závisí od sily účtu.',
    cs: 'Přesun účtu do jiného království za pasy (Passport Pages). Jejich počet závisí na síle účtu.',
    en: 'Moving your account to another kingdom with passports (Passport Pages). How many you need depends on the account’s power.',
    guide: { category: 'tipy', slug: 'pred-migraciou' },
  },

  // ---------------------------------------------------------------- battle
  {
    id: 'rally',
    term: 'Rally',
    group: 'battle',
    sk: 'Spoločný útok viacerých hráčov pod vedením jedného rally leadera, napr. na pevnosť alebo mesto.',
    cs: 'Společný útok více hráčů pod vedením jednoho rally leadera, např. na pevnost nebo město.',
    en: 'A joint attack of several players led by one rally leader, e.g. on a fort or a city.',
    guide: { category: 'commanderi', slug: 'pary-pre-rally' },
  },
  {
    id: 'garrison',
    term: 'Garrison',
    group: 'battle',
    sk: 'Obrana mesta alebo aliančnej budovy. Do garrisonu posielajú spojenci svoje jednotky.',
    cs: 'Obrana města nebo alianční budovy. Do garrisonu posílají spojenci své jednotky.',
    en: 'The defense of a city or an alliance building. Allies send their troops into the garrison.',
    guide: { category: 'commanderi', slug: 'pary-pre-garrison' },
  },
  {
    id: 'march',
    term: 'March',
    group: 'battle',
    sk: 'Jedna armáda na mape – primárny a sekundárny commander s jednotkami.',
    cs: 'Jedna armáda na mapě – primární a sekundární commander s jednotkami.',
    en: 'One army on the map – a primary and a secondary commander with troops.',
    guide: { category: 'commanderi', slug: 'ako-skladat-pary-commanderov' },
  },
  {
    id: 'open-field',
    term: 'Open field',
    group: 'battle',
    sk: 'Boj na voľnej mape, mimo miest a budov.',
    cs: 'Boj na volné mapě, mimo měst a budov.',
    en: 'Fighting on the open map, away from cities and buildings.',
  },
  {
    id: 'rage',
    term: 'Rage',
    group: 'battle',
    sk: 'Energia commandera v boji. Keď sa naplní, commander použije aktívny skill.',
    cs: 'Energie commandera v boji. Když se naplní, commander použije aktivní skill.',
    en: 'A commander’s energy in battle. When it fills up, the commander uses their active skill.',
  },
  {
    id: 'skill',
    term: 'Skill',
    group: 'battle',
    sk: 'Schopnosť commandera. Vylepšuje sa sochami, „5-5-5-5“ znamená všetky štyri skilly na maxime.',
    cs: 'Schopnost commandera. Vylepšuje se sochami, „5-5-5-5“ znamená všechny čtyři skilly na maximu.',
    en: 'A commander’s ability, upgraded with sculptures. “5-5-5-5” means all four skills are maxed.',
  },
  {
    id: 'combo',
    term: 'Combo',
    group: 'battle',
    sk: 'Dvojica commanderov, ktorých skilly sa dobre dopĺňajú.',
    cs: 'Dvojice commanderů, jejichž skilly se dobře doplňují.',
    en: 'A pair of commanders whose skills complement each other well.',
  },
  {
    id: 'tier',
    term: 'T1–T5',
    full: 'Tier',
    group: 'battle',
    sk: 'Úroveň jednotiek. T5 sú najsilnejšie, T4 sú bežný základ armády.',
    cs: 'Úroveň jednotek. T5 jsou nejsilnější, T4 jsou běžný základ armády.',
    en: 'Troop level. T5 are the strongest, T4 are the usual core of an army.',
  },
  {
    id: 'kp',
    term: 'KP',
    full: 'Kill Points',
    group: 'battle',
    sk: 'Body za zabité jednotky nepriateľa. Za vyšší tier je viac bodov.',
    cs: 'Body za zabité jednotky nepřítele. Za vyšší tier je víc bodů.',
    en: 'Points for killed enemy troops. Higher tiers give more points.',
  },
  {
    id: 'deads',
    term: 'Deads',
    group: 'battle',
    sk: 'Jednotky, ktoré ti v boji zomreli – napr. keď sa ťažko zranení nezmestili do nemocnice.',
    cs: 'Jednotky, které ti v boji zemřely – např. když se těžce zranění nevešli do nemocnice.',
    en: 'Your troops that died in battle – e.g. when the severely wounded did not fit into the hospital.',
  },
  {
    id: 'dkp',
    term: 'DKP',
    full: 'Dead + Kill Points',
    group: 'battle',
    sk: 'Výkon hráča v KvK spočítaný z KP a deads. Vzorec a požiadavky určuje kráľovstvo.',
    cs: 'Výkon hráče v KvK spočítaný z KP a deads. Vzorec a požadavky určuje království.',
    en: 'A player’s KvK performance calculated from KP and deads. The kingdom sets the formula and requirements.',
  },
  {
    id: 'zero',
    term: 'Zero',
    group: 'battle',
    sk: 'Vynulovať hráča – zničiť mu takmer všetky jednotky.',
    cs: 'Vynulovat hráče – zničit mu téměř všechny jednotky.',
    en: 'To wipe out a player – destroy almost all their troops.',
  },
  {
    id: 'shield',
    term: 'Shield',
    group: 'battle',
    sk: 'Štít mieru – kým platí, na tvoje mesto nikto nezaútočí ani ho nepreskúma.',
    cs: 'Štít míru – dokud platí, na tvé město nikdo nezaútočí ani ho neprozkoumá.',
    en: 'Peace shield – while it lasts, nobody can attack or scout your city.',
  },

  // ---------------------------------------------------------------- account and players
  {
    id: 'ch',
    term: 'CH',
    full: 'City Hall',
    group: 'account',
    sk: 'Radnica – hlavná budova mesta, jej úroveň (CH1–CH25) odomyká ostatné budovy.',
    cs: 'Radnice – hlavní budova města, její úroveň (CH1–CH25) odemyká ostatní budovy.',
    en: 'The main building of your city. Its level (CH1–CH25) unlocks the other buildings.',
  },
  {
    id: 'vip',
    term: 'VIP',
    group: 'account',
    sk: 'Úroveň VIP dáva trvalé bonusy a dennú truhlicu. Zvyšuje sa VIP bodmi.',
    cs: 'Úroveň VIP dává trvalé bonusy a denní truhlu. Zvyšuje se VIP body.',
    en: 'Your VIP level gives permanent bonuses and a daily chest. You raise it with VIP points.',
  },
  {
    id: 'ap',
    term: 'AP',
    full: 'Action Points',
    group: 'account',
    sk: 'Akčné body na útoky na barbarov a ich pevnosti. Postupne sa dopĺňajú.',
    cs: 'Akční body na útoky na barbary a jejich pevnosti. Postupně se doplňují.',
    en: 'Action points for attacking barbarians and their forts. They refill over time.',
    guide: { category: 'commanderi', slug: 'pary-na-barbarov-a-pevnosti' },
  },
  {
    id: 'speedup',
    term: 'Speedup',
    group: 'account',
    sk: 'Zrýchlenie stavby, výskumu, výcviku alebo liečenia. Univerzálne platia na všetko.',
    cs: 'Zrychlení stavby, výzkumu, výcviku nebo léčení. Univerzální platí na všechno.',
    en: 'Speeds up building, research, training or healing. Universal ones work for everything.',
    guide: { category: 'tipy', slug: 'speedupy-ktore-hraci-prehliadaju' },
  },
  {
    id: 'f2p',
    term: 'F2P',
    full: 'Free to Play',
    group: 'account',
    sk: 'Hráč, ktorý do hry neinvestuje peniaze. Opak je P2W alebo „whale“ (veľryba).',
    cs: 'Hráč, který do hry neinvestuje peníze. Opak je P2W nebo „whale“ (velryba).',
    en: 'A player who does not spend money on the game. The opposite is P2W or a “whale”.',
    guide: { category: 'commanderi', slug: 'pary-pre-f2p-a-zaciatok' },
  },
  {
    id: 'farm',
    term: 'Farm',
    group: 'account',
    sk: 'Vedľajší účet hráča, ktorý zbiera suroviny pre hlavný účet (main).',
    cs: 'Vedlejší účet hráče, který sbírá suroviny pro hlavní účet (main).',
    en: 'A player’s secondary account that gathers resources for the main one.',
  },
  {
    id: 'primary-secondary',
    term: 'Primary / secondary',
    group: 'account',
    sk: 'Primárny commander vedie armádu a dáva jej talenty, sekundárny pridáva svoje skilly.',
    cs: 'Primární commander vede armádu a dává jí talenty, sekundární přidává své skilly.',
    en: 'The primary commander leads the army and gives it talents, the secondary adds their skills.',
    guide: { category: 'commanderi', slug: 'ako-skladat-pary-commanderov' },
  },
  {
    id: 'equipment',
    term: 'Equipment',
    group: 'account',
    sk: 'Výbava commandera, ktorú vyrobíš v kováčskej dielni (Blacksmith) z materiálov.',
    cs: 'Výbava commandera, kterou vyrobíš v kovárně (Blacksmith) z materiálů.',
    en: 'Commander gear you craft at the Blacksmith from materials.',
    guide: { category: 'vybava', slug: 'zaklady-vybavy-a-craftovania' },
  },

  // ---------------------------------------------------------------- alliance
  {
    id: 'r4',
    term: 'R1–R5',
    full: 'Rank',
    group: 'alliance',
    sk: 'Hodnosti v aliancii. R5 je vodca, R4 sú dôstojníci, ktorí riadia alianciu s ním.',
    cs: 'Hodnosti v alianci. R5 je vůdce, R4 jsou důstojníci, kteří s ním řídí alianci.',
    en: 'Alliance ranks. R5 is the leader, R4 are the officers who run the alliance with them.',
  },
  {
    id: 'flag',
    term: 'Flag',
    group: 'alliance',
    sk: 'Aliančná vlajka – rozširuje územie aliancie.',
    cs: 'Alianční vlajka – rozšiřuje území aliance.',
    en: 'Alliance flag – expands the alliance territory.',
  },
  {
    id: 'holy-sites',
    term: 'Holy sites',
    group: 'alliance',
    sk: 'Sväté miesta na mape, ktorých obsadenie dáva bonusy celému kráľovstvu alebo aliancii.',
    cs: 'Svatá místa na mapě, jejichž obsazení dává bonusy celému království nebo alianci.',
    en: 'Places on the map that give bonuses to the whole kingdom or alliance that holds them.',
  },
  {
    id: 'pass',
    term: 'Pass',
    group: 'alliance',
    sk: 'Priesmyk medzi oblasťami mapy. Kým ho aliancia neobsadí, ďalej sa nedostaneš.',
    cs: 'Průsmyk mezi oblastmi mapy. Dokud ho aliance neobsadí, dál se nedostaneš.',
    en: 'A pass between areas of the map. Until your alliance takes it, you cannot go further.',
  },
  {
    id: 'teleport',
    term: 'Teleport',
    group: 'alliance',
    sk: 'Presun mesta na iné miesto mapy, napr. k aliancii (Territory Teleport) alebo kamkoľvek (Advanced Teleport).',
    cs: 'Přesun města na jiné místo mapy, např. k alianci (Territory Teleport) nebo kamkoli (Advanced Teleport).',
    en: 'Moving your city to another place on the map, e.g. to your alliance (Territory Teleport) or anywhere (Advanced Teleport).',
  },
];
