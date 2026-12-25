/** The texts of /tools/commander-level – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Tomy na level commandera',
  intro: 'Koľko XP treba na level 40, 50 či 60 a pokiaľ ti stačia tomy z batohu.',
  seo: {
    title: 'Koľko XP a tomov treba na level commandera – Rise of Kingdoms',
    description: 'Koľko XP potrebuje legendárny alebo epický commander v Rise of Kingdoms na level 40, 50 a 60 a na aký level ti stačia Tomes of Knowledge.',
  },
  form: {
    title: 'Tvoj commander',
    rarity: 'Vzácnosť',
    level: 'Level teraz',
    target: 'Kam chceš',
    tomes: 'Tomy v batohu',
    tomesHint: 'Nemusíš vypĺňať. Číslo je XP jedného tomu.',
    tome: 'Tomy po {n} XP',
  },
  rarities: { legendary: 'Legendárny', epic: 'Epický' },
  result: {
    title: 'Treba na level {n}',
    max: 'Level 60 je najvyšší, viac netreba.',
    stars: 'Na level {n} musí mať commander {s} hviezd.',
    starsFew: 'Na level {n} musí mať commander {s} hviezdy.',
    unread: 'Najprv oprav označené číslo.',
    have: 'Máš v tomoch',
    reach: 'Stačí najmenej na level',
    missing: 'Chýba najviac',
    left: 'Zostane najmenej',
    enough: 'Tomy stačia',
    short: 'Chýba najviac {n}',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Rátame od začiatku tvojho levelu. XP, ktoré už commander na ňom nazbieral, nepoznáme, takže ti môže stačiť aj menej. Pre zelených a modrých commanderov čísla neplatia.',
    sources: 'Zdroje, čítané 25. 12. 2026',
    note: 'Posledný krok 59 → 60 Fandom neuvádza.',
  },
};

export type LevelTexts = typeof sk;

const cs: LevelTexts = {
  title: 'Tomy na level commandera',
  intro: 'Kolik XP je potřeba na level 40, 50 či 60 a kam až ti stačí tomy z batohu.',
  seo: {
    title: 'Kolik XP a tomů je potřeba na level commandera – Rise of Kingdoms',
    description: 'Kolik XP potřebuje legendární nebo epický commander v Rise of Kingdoms na level 40, 50 a 60 a na jaký level ti stačí Tomes of Knowledge.',
  },
  form: {
    title: 'Tvůj commander',
    rarity: 'Vzácnost',
    level: 'Level teď',
    target: 'Kam chceš',
    tomes: 'Tomy v batohu',
    tomesHint: 'Nemusíš vyplňovat. Číslo je XP jednoho tomu.',
    tome: 'Tomy po {n} XP',
  },
  rarities: { legendary: 'Legendární', epic: 'Epický' },
  result: {
    title: 'Potřeba na level {n}',
    max: 'Level 60 je nejvyšší, víc není potřeba.',
    stars: 'Na level {n} musí mít commander {s} hvězd.',
    starsFew: 'Na level {n} musí mít commander {s} hvězdy.',
    unread: 'Nejdřív oprav označené číslo.',
    have: 'Máš v tomech',
    reach: 'Stačí nejméně na level',
    missing: 'Chybí nejvíc',
    left: 'Zbyde nejméně',
    enough: 'Tomy stačí',
    short: 'Chybí nejvíc {n}',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Počítáme od začátku tvého levelu. XP, které už commander na něm nasbíral, neznáme, takže ti může stačit i méně. Pro zelené a modré commandery čísla neplatí.',
    sources: 'Zdroje, čteno 25. 12. 2026',
    note: 'Poslední krok 59 → 60 Fandom neuvádí.',
  },
};

const en: LevelTexts = {
  title: 'Tomes for a commander level',
  intro: 'How much XP level 40, 50 or 60 takes and how far the tomes in your bag go.',
  seo: {
    title: 'XP and tomes for a commander level – Rise of Kingdoms',
    description: 'How much XP a legendary or epic commander in Rise of Kingdoms needs for level 40, 50 and 60, and which level your Tomes of Knowledge are enough for.',
  },
  form: {
    title: 'Your commander',
    rarity: 'Rarity',
    level: 'Level now',
    target: 'Your target',
    tomes: 'Tomes in your bag',
    tomesHint: 'Optional. The number is the XP of one tome.',
    tome: 'Tomes of {n} XP',
  },
  rarities: { legendary: 'Legendary', epic: 'Epic' },
  result: {
    title: 'Needed for level {n}',
    max: 'Level 60 is the highest, nothing more is needed.',
    stars: 'Level {n} needs a commander with {s} stars.',
    starsFew: 'Level {n} needs a commander with {s} stars.',
    unread: 'Fix the marked number first.',
    have: 'You have in tomes',
    reach: 'Enough at least for level',
    missing: 'Missing at most',
    left: 'Left over at least',
    enough: 'Your tomes are enough',
    short: 'Missing at most {n}',
  },
  method: {
    title: 'How we count it',
    text: 'We count from the start of your level. The XP the commander already collected on it is unknown to us, so you may need less. The numbers do not apply to green and blue commanders.',
    sources: 'Sources, read 25 Dec 2026',
    note: 'Fandom does not list the last step 59 → 60.',
  },
};

export const LEVEL_TEXTS = { sk, cs, en };
