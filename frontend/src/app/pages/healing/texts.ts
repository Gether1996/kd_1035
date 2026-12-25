/** The texts of /tools/healing – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Koľko liečiť naraz',
  intro: 'Najväčšia dávka zranených, ktorú doliečia pomoci z aliancie bez speedupov.',
  seo: {
    title: 'Koľko zranených liečiť naraz – Rise of Kingdoms',
    description: 'Koľko T4 alebo T5 liečiť v Rise of Kingdoms naraz, aby dávku doliečili pomoci z aliancie bez speedupov, a koľko surovín bude stáť.',
  },
  form: {
    title: 'Tvoje liečenie',
    tier: 'Koho liečiš',
    speed: 'Bonus na rýchlosť liečenia (%)',
    speedHint: 'Healing Speed v zozname bonusov v City Hall.',
    helps: 'Koľko pomocí dostaneš',
    helpsHint: 'S Alliance Center na leveli 25 najviac 30.',
    fold: 'Together We Rise a typ jednotiek',
    level: 'Level Together We Rise',
    levelHint: 'Aliančná technológia. Jedna pomoc ti teraz uberie {time}.',
    kind: 'Typ jednotiek (kvôli surovinám)',
  },
  kinds: { infantry: 'Pechota', cavalry: 'Jazda', archer: 'Lukostrelci', engineering: 'Siege' },
  result: {
    title: 'Lieč naraz najviac',
    time: 'S Together We Rise {level} môže nemocnica ukázať najviac {time}.',
    noSpeed: 'Rátame bez bonusu na liečenie. Doplň ho a dávka bude väčšia.',
    noHelps: 'Zadaj, koľko pomocí dostaneš.',
    unread: 'Najprv oprav označené číslo.',
    costs: 'Suroviny na dávku',
    food: 'Jedlo',
    wood: 'Drevo',
    stone: 'Kameň',
    gold: 'Zlato',
  },
  tips: {
    title: 'Ako na to',
    text: 'Pošli dávku, požiadaj o pomoc a ďalšiu pošli, keď sa dolieči. Doliečená je, až keď prídu všetky pomoci – keď je online málo hráčov, daj menej.',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Pomoc uberie 1 % zostávajúceho času, najmenej však minútu a s Together We Rise 5 tri minúty. Jeden T4 sa lieči 3 s, T5 4 s. Sú to čísla hráčov, nie z hry – rozhoduje čas, ktorý ti ukáže nemocnica. Zľavu na suroviny nerátame.',
    sources: 'Zdroje',
  },
};

export type HealingTexts = typeof sk;

const cs: HealingTexts = {
  title: 'Kolik léčit najednou',
  intro: 'Největší dávka zraněných, kterou doléčí pomoci z aliance bez speedupů.',
  seo: {
    title: 'Kolik zraněných léčit najednou – Rise of Kingdoms',
    description: 'Kolik T4 nebo T5 léčit v Rise of Kingdoms najednou, aby dávku doléčily pomoci z aliance bez speedupů, a kolik surovin bude stát.',
  },
  form: {
    title: 'Tvoje léčení',
    tier: 'Koho léčíš',
    speed: 'Bonus na rychlost léčení (%)',
    speedHint: 'Healing Speed v seznamu bonusů v City Hall.',
    helps: 'Kolik pomocí dostaneš',
    helpsHint: 'S Alliance Center na levelu 25 nejvíc 30.',
    fold: 'Together We Rise a typ jednotek',
    level: 'Level Together We Rise',
    levelHint: 'Alianční technologie. Jedna pomoc ti teď ubere {time}.',
    kind: 'Typ jednotek (kvůli surovinám)',
  },
  kinds: { infantry: 'Pěchota', cavalry: 'Jízda', archer: 'Lukostřelci', engineering: 'Siege' },
  result: {
    title: 'Léč najednou nejvíc',
    time: 'S Together We Rise {level} může nemocnice ukázat nejvíc {time}.',
    noSpeed: 'Počítáme bez bonusu na léčení. Doplň ho a dávka bude větší.',
    noHelps: 'Zadej, kolik pomocí dostaneš.',
    unread: 'Nejdřív oprav označené číslo.',
    costs: 'Suroviny na dávku',
    food: 'Jídlo',
    wood: 'Dřevo',
    stone: 'Kámen',
    gold: 'Zlato',
  },
  tips: {
    title: 'Jak na to',
    text: 'Pošli dávku, požádej o pomoc a další pošli, až se doléčí. Doléčená je, až když přijdou všechny pomoci – když je online málo hráčů, dej méně.',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Pomoc ubere 1 % zbývajícího času, nejméně ale minutu a s Together We Rise 5 tři minuty. Jeden T4 se léčí 3 s, T5 4 s. Jsou to čísla hráčů, ne ze hry – rozhoduje čas, který ti ukáže nemocnice. Slevu na suroviny nepočítáme.',
    sources: 'Zdroje',
  },
};

const en: HealingTexts = {
  title: 'How many to heal at once',
  intro: 'The biggest batch of wounded that alliance helps finish without speedups.',
  seo: {
    title: 'How many wounded to heal at once – Rise of Kingdoms',
    description: 'How many T4 or T5 to heal at once in Rise of Kingdoms so that alliance helps finish the batch without speedups, and the resources it takes.',
  },
  form: {
    title: 'Your healing',
    tier: 'Who you heal',
    speed: 'Healing speed bonus (%)',
    speedHint: 'Healing Speed in the list of bonuses in the City Hall.',
    helps: 'How many helps you get',
    helpsHint: '30 at most, with the Alliance Center at level 25.',
    fold: 'Together We Rise and troop type',
    level: 'Together We Rise level',
    levelHint: 'An alliance technology. One help now takes off {time}.',
    kind: 'Troop type (for the resources)',
  },
  kinds: { infantry: 'Infantry', cavalry: 'Cavalry', archer: 'Archers', engineering: 'Siege' },
  result: {
    title: 'Heal at most',
    time: 'With Together We Rise {level} the hospital may show {time} at most.',
    noSpeed: 'Counted without a healing bonus. Add yours and the batch grows.',
    noHelps: 'Enter how many helps you get.',
    unread: 'Fix the marked number first.',
    costs: 'Resources for the batch',
    food: 'Food',
    wood: 'Wood',
    stone: 'Stone',
    gold: 'Gold',
  },
  tips: {
    title: 'How to use it',
    text: 'Send the batch, ask for help and send the next one once it is healed. It is healed only after every help has come – with few players online, send less.',
  },
  method: {
    title: 'How we count',
    text: 'A help takes off 1% of the time left, but at least a minute, and three minutes with Together We Rise 5. One T4 takes 3 s to heal, a T5 4 s. These numbers come from players, not from the game – the time the hospital shows is what counts. Discounts on resources are not included.',
    sources: 'Sources',
  },
};

export const HEALING_TEXTS = { sk, cs, en };
