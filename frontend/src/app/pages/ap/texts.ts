/** The texts of /tools/action-points – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Na koľko fortov máš AP',
  intro: 'Zrátaj AP, flašky a dopĺňanie do konca týždňa a zisti, koľko fortov z nich vyjde.',
  seo: {
    title: 'Kalkulačka AP na barbarské forty – Rise of Kingdoms',
    description:
      'Na koľko barbarských fortov ti v Rise of Kingdoms vystačia akčné body: AP, ktoré máš, flašky a dopĺňanie za zvyšné dni. A koľko AP chýba na tvoj cieľ.',
  },
  form: {
    title: 'Čo máš',
    now: 'AP teraz',
    potions: 'AP flašky (počet)',
    potion: 'Flašky po {n} AP',
    days: 'Koľko dní do konca týždňa',
    bonus: 'Bonus k dopĺňaniu (%)',
    fort: 'AP za jeden fort',
    forts: { home: 'Level 1–10', kvk: 'Level 11+' },
    fortHint: 'S talentmi stojí fort menej, presné číslo opíš z hry.',
    target: 'Koľko fortov chceš',
  },
  result: {
    title: 'AP vystačia na',
    each: 'po {n} AP',
    unit: { one: 'fort', few: 'forty', many: 'fortu', other: 'fortov' },
    unread: 'Najprv oprav označené číslo.',
    empty: 'Zadaj svoje AP a hneď uvidíš výsledok.',
    noFort: 'Zadaj, koľko AP stojí jeden fort.',
    aDay: 'To je asi {n} denne.',
    now: 'AP teraz',
    potions: 'Z flašiek',
    refill: 'Doplní sa',
    total: 'Spolu',
    left: 'Zostane',
    enough: 'Na cieľ máš dosť.',
    missing: 'Na cieľ ti chýba {n} AP.',
    missingPotions: { one: 'To je {n} flaška po 100 AP.', few: 'To sú {n} flašky po 100 AP.', many: 'To je {n} flašky po 100 AP.', other: 'To je {n} flašiek po 100 AP.' },
  },
  tips: {
    title: 'Aby AP neprepadli',
    text: 'Kým je ukazovateľ plný, AP sa nedopĺňajú. Míňaj ich priebežne a flašky si nechaj na koniec, inak bude fortov menej, než ti tu vyšlo.',
    guide: 'Ako farmiť forty',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Dopĺňa sa asi 1 AP za 45 sekúnd, je to odhad hráčov. Flašky, ktoré ti z fortov padnú, nerátame a koľko rally stihneš, tu nezistíš.',
    sources: 'Zdroje',
  },
};

export type ApTexts = typeof sk;

const cs: ApTexts = {
  title: 'Na kolik fortů máš AP',
  intro: 'Sečti AP, flašky a doplňování do konce týdne a zjisti, kolik fortů z nich vyjde.',
  seo: {
    title: 'Kalkulačka AP na barbarské forty – Rise of Kingdoms',
    description:
      'Na kolik barbarských fortů ti v Rise of Kingdoms vystačí akční body: AP, která máš, flašky a doplňování za zbývající dny. A kolik AP chybí na tvůj cíl.',
  },
  form: {
    title: 'Co máš',
    now: 'AP teď',
    potions: 'AP flašky (počet)',
    potion: 'Flašky po {n} AP',
    days: 'Kolik dní do konce týdne',
    bonus: 'Bonus k doplňování (%)',
    fort: 'AP za jeden fort',
    forts: { home: 'Level 1–10', kvk: 'Level 11+' },
    fortHint: 'S talenty stojí fort méně, přesné číslo opiš ze hry.',
    target: 'Kolik fortů chceš',
  },
  result: {
    title: 'AP vystačí na',
    each: 'po {n} AP',
    unit: { one: 'fort', few: 'forty', many: 'fortu', other: 'fortů' },
    unread: 'Nejdřív oprav označené číslo.',
    empty: 'Zadej svoje AP a hned uvidíš výsledek.',
    noFort: 'Zadej, kolik AP stojí jeden fort.',
    aDay: 'To je asi {n} denně.',
    now: 'AP teď',
    potions: 'Z flašek',
    refill: 'Doplní se',
    total: 'Celkem',
    left: 'Zbude',
    enough: 'Na cíl máš dost.',
    missing: 'Na cíl ti chybí {n} AP.',
    missingPotions: { one: 'To je {n} flaška po 100 AP.', few: 'To jsou {n} flašky po 100 AP.', many: 'To je {n} flašky po 100 AP.', other: 'To je {n} flašek po 100 AP.' },
  },
  tips: {
    title: 'Aby AP nepropadla',
    text: 'Dokud je ukazatel plný, AP se nedoplňují. Utrácej je průběžně a flašky si nech na konec, jinak bude fortů méně, než ti tu vyšlo.',
    guide: 'Jak farmit forty',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Doplňuje se asi 1 AP za 45 sekund, je to odhad hráčů. Flašky, které ti z fortů padnou, nepočítáme a kolik rally stihneš, tu nezjistíš.',
    sources: 'Zdroje',
  },
};

const en: ApTexts = {
  title: 'How many forts your AP covers',
  intro: 'Add up your AP, potions and the refill until the week ends, and see how many forts they pay for.',
  seo: {
    title: 'Action point calculator for barbarian forts – Rise of Kingdoms',
    description:
      'How many barbarian forts your action points cover in Rise of Kingdoms: the AP you have, potions and the refill over the days left – and how much AP your target still needs.',
  },
  form: {
    title: 'What you have',
    now: 'AP now',
    potions: 'AP potions (count)',
    potion: '{n} AP potions',
    days: 'Days until the week ends',
    bonus: 'Refill bonus (%)',
    fort: 'AP per fort',
    forts: { home: 'Level 1–10', kvk: 'Level 11+' },
    fortHint: 'Talents make forts cheaper – copy the exact number from the game.',
    target: 'Forts you want',
  },
  result: {
    title: 'Your AP covers',
    each: 'at {n} AP',
    unit: { one: 'fort', few: 'forts', many: 'forts', other: 'forts' },
    unread: 'Fix the marked number first.',
    empty: 'Enter your AP to see the result.',
    noFort: 'Enter how much AP one fort costs.',
    aDay: 'That’s about {n} a day.',
    now: 'AP now',
    potions: 'From potions',
    refill: 'Refills',
    total: 'Altogether',
    left: 'Left over',
    enough: 'Enough for your target.',
    missing: 'Your target needs {n} more AP.',
    missingPotions: { one: 'That’s {n} potion of 100 AP.', few: 'That’s {n} potions of 100 AP.', many: 'That’s {n} potions of 100 AP.', other: 'That’s {n} potions of 100 AP.' },
  },
  tips: {
    title: 'Don’t waste AP',
    text: 'While the bar is full, AP doesn’t refill. Spend it as you go and keep potions for the end, or you’ll get fewer forts than shown here.',
    guide: 'How to farm forts',
  },
  method: {
    title: 'How we count',
    text: 'About 1 AP refills every 45 seconds, which is a community estimate. Potions dropped by forts aren’t counted, and neither is how many rallies you can fit in.',
    sources: 'Sources',
  },
};

export const AP_TEXTS = { sk, cs, en };
