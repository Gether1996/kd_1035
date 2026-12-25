/** The texts of /tools/what-can-i-build – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Čo môžem postaviť',
  intro: 'Označ commanderov, ktorých máš, a uvidíš páry z našich návodov, ktoré vieš hneď postaviť.',
  seo: {
    title: 'Čo postaviť z commanderov, ktorých máš – Rise of Kingdoms',
    description:
      'Označ svojich commanderov v Rise of Kingdoms a uvidíš páry, ktoré z nich vieš hneď postaviť, a ktorý commander ti pridá najviac nových.',
  },
  error: 'Commanderov sa nepodarilo načítať. Skús to znova o chvíľu.',
  filter: 'Hľadať commandera',
  listLabel: 'Commanderi z návodov',
  noMatch: 'Takého commandera tu nemáme. Skontroluj meno – ponúkame len meta commanderov.',
  found: 'Nájdení commanderi: {n}',
  hidden: '{name} nepatrí medzi meta commanderov, z ktorých sa tu vyberá.',
  noPairs: 'Pre commandera {name} zatiaľ nemáme v návodoch žiadny pár.',
  owned: { one: '{n} označený commander', few: '{n} označení commanderi', other: '{n} označených commanderov' },
  clear: 'Zrušiť výber',
  undo: 'Vrátiť výber',
  own: 'Pridať z mojich marchov',
  saved: 'Výber si pamätá iba tento prehliadač.',
  start: 'Začni tým, že označíš aspoň jedného commandera.',
  ready: 'Vieš postaviť',
  none: 'Z označených commanderov zatiaľ nevieš postaviť žiadny pár z našich návodov.',
  anyone: 'ktokoľvek',
  others: 'Ďalšie páry',
  pairs: 'Páry',
  missing: 'Chýba ti jeden commander',
  missingIntro: 'S týmito commandermi by si mal najviac nových párov.',
  unlocks: { one: 'pridá {n} pár', few: 'pridá {n} páry', other: 'pridá {n} párov' },
  lineup: {
    title: 'Zostava',
    summary: '{n} / {all}',
    intro: 'Marche do poľa, v ktorých sa žiadny commander neopakuje.',
    mix: 'Počet marchov podľa jednotiek',
    limit: 'Najviac 3 marche jedného typu a 7 spolu.',
    less: 'Menej marchov',
    more: 'Viac marchov',
    troops: {
      cavalry: 'Jazda',
      infantry: 'Pechota',
      archer: 'Lukostrelci'
    },
    own: 'tvoj march',
    empty: {
      one: '{n} voľné miesto',
      few: '{n} voľné miesta',
      other: '{n} voľných miest'
    },
    wanted: 'Na jedno ti chýba {name}.',
    nothing: 'Jeden nový commander nestačí.',
    source: 'Podľa návodov:'
  },
};

export type BuilderTexts = typeof sk;

const cs: BuilderTexts = {
  title: 'Co můžu postavit',
  intro: 'Označ commandery, které máš, a uvidíš páry z našich návodů, které můžeš hned postavit.',
  seo: {
    title: 'Co postavit z commanderů, které máš – Rise of Kingdoms',
    description:
      'Označ své commandery v Rise of Kingdoms a uvidíš páry, které z nich můžeš hned postavit, a který commander ti přidá nejvíc nových.',
  },
  error: 'Commandery se nepodařilo načíst. Zkus to znovu za chvíli.',
  filter: 'Hledat commandera',
  listLabel: 'Commandeři z návodů',
  noMatch: 'Takového commandera tu nemáme. Zkontroluj jméno – nabízíme jen meta commandery.',
  found: 'Nalezení commandeři: {n}',
  hidden: '{name} nepatří mezi meta commandery, ze kterých se tu vybírá.',
  noPairs: 'Pro commandera {name} zatím nemáme v návodech žádný pár.',
  owned: { one: '{n} označený commander', few: '{n} označení commandeři', other: '{n} označených commanderů' },
  clear: 'Zrušit výběr',
  undo: 'Vrátit výběr',
  own: 'Přidat z mých marchů',
  saved: 'Výběr si pamatuje jen tento prohlížeč.',
  start: 'Začni tím, že označíš aspoň jednoho commandera.',
  ready: 'Můžeš postavit',
  none: 'Z označených commanderů zatím nepostavíš žádný pár z našich návodů.',
  anyone: 'kdokoli',
  others: 'Další páry',
  pairs: 'Páry',
  missing: 'Chybí ti jeden commander',
  missingIntro: 'S těmito commandery bys měl nejvíc nových párů.',
  unlocks: { one: 'přidá {n} pár', few: 'přidá {n} páry', other: 'přidá {n} párů' },
  lineup: {
    title: 'Sestava',
    summary: '{n} / {all}',
    intro: 'Marche do pole, ve kterých se žádný commander neopakuje.',
    mix: 'Počet marchů podle jednotek',
    limit: 'Nejvíc 3 marche jednoho typu a 7 celkem.',
    less: 'Méně marchů',
    more: 'Více marchů',
    troops: {
      cavalry: 'Jízda',
      infantry: 'Pěchota',
      archer: 'Lukostřelci'
    },
    own: 'tvůj march',
    empty: {
      one: '{n} volné místo',
      few: '{n} volná místa',
      other: '{n} volných míst'
    },
    wanted: 'Na jedno ti chybí {name}.',
    nothing: 'Jeden nový commander nestačí.',
    source: 'Podle návodů:'
  },
};

const en: BuilderTexts = {
  title: 'What can I build',
  intro: 'Mark the commanders you have and see the pairs from our guides you can build right away.',
  seo: {
    title: 'What to build from the commanders you have – Rise of Kingdoms',
    description:
      'Mark your Rise of Kingdoms commanders and see the pairs you can build right away, and which commander would add the most new ones.',
  },
  error: 'Could not load the commanders. Try again in a moment.',
  filter: 'Search commander',
  listLabel: 'Commanders from guides',
  noMatch: 'No such commander here. Check the name – only the meta ones are offered.',
  found: 'Commanders found: {n}',
  hidden: '{name} is not one of the meta commanders offered here.',
  noPairs: 'Our guides have no pair for {name} yet.',
  owned: { one: '{n} commander marked', few: '{n} commanders marked', other: '{n} commanders marked' },
  clear: 'Clear selection',
  undo: 'Undo',
  own: 'Add from my marches',
  saved: 'Only this browser remembers your selection.',
  start: 'Start by marking at least one commander.',
  ready: 'You can build',
  none: 'With the marked commanders you cannot build any pair from our guides yet.',
  anyone: 'anyone',
  others: 'Other pairs',
  pairs: 'Pairs',
  missing: 'You are one commander short',
  missingIntro: 'These commanders would give you the most new pairs.',
  unlocks: { one: 'adds {n} pair', few: 'adds {n} pairs', other: 'adds {n} pairs' },
  lineup: {
    title: 'Line-up',
    summary: '{n} of {all}',
    intro: 'Field marches with no commander used twice.',
    mix: 'Number of marches by troops',
    limit: 'At most 3 marches of one type and 7 in all.',
    less: 'Fewer marches',
    more: 'More marches',
    troops: {
      cavalry: 'Cavalry',
      infantry: 'Infantry',
      archer: 'Archers'
    },
    own: 'your march',
    empty: {
      one: '{n} empty place',
      few: '{n} empty places',
      other: '{n} empty places'
    },
    wanted: '{name} would fill one.',
    nothing: 'One new commander is not enough.',
    source: 'By our guides:'
  },
};

export const BUILDER_TEXTS = { sk, cs, en };
