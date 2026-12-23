/** The texts of /nastroje/materialy – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Materiály na výbavu',
  intro: 'Koľko zlatých materiálov spravíš z toho, čo máš v batohu, a či stačia na výbavu, ktorú chceš.',
  seo: {
    title: 'Kalkulačka materiálov na výbavu – Rise of Kingdoms',
    description:
      'Koľko legendárnych materiálov vyrobíš z bielych, zelených, modrých a fialových v Rise of Kingdoms a čo ti ešte chýba na legendárnu výbavu a doplnky.',
  },
  /** lowest first, the way players call them */
  tiers: ['biele', 'zelené', 'modré', 'fialové', 'zlaté'],
  rows: { leather: 'Koža', iron: 'Železná ruda', ebony: 'Eben', bone: 'Kosti', chest: 'Truhly na výber' },
  bag: {
    title: 'Čo máš v batohu',
    hint: 'Opíš počty z batohu. Truhla na výber sa dá otvoriť na ktorýkoľvek materiál svojej farby.',
    clear: 'Vymazať',
    makes: 'Zlaté',
  },
  result: {
    title: 'Spolu spravíš',
    unit: { one: 'zlatý materiál', few: 'zlaté materiály', many: 'zlatého materiálu', other: 'zlatých materiálov' },
    empty: 'Zadaj počty a hneď uvidíš výsledok.',
    left: 'zvyšok {list}',
    extra: {
      one: 'Z toho {n} navyše, keď truhlami doplníš zvyšky do štvoríc.',
      few: 'Z toho {n} navyše, keď truhlami doplníš zvyšky do štvoríc.',
      many: 'Z toho {n} navyše, keď truhlami doplníš zvyšky do štvoríc.',
      other: 'Z toho {n} navyše, keď truhlami doplníš zvyšky do štvoríc.',
    },
  },
  goal: {
    title: 'Čo chceš vyrobiť',
    add: 'Pridať legendárny kus',
    choose: 'Vyber kus výbavy…',
    addButton: 'Pridať',
    slots: { weapon: 'Zbraň', helmet: 'Prilba', chest: 'Brnenie', gloves: 'Rukavice', legs: 'Nohavice', boots: 'Topánky', accessory: 'Doplnok' },
    remove: 'Odobrať {name}',
    own: 'Iný kus – zlaté materiály podľa hry',
    ownHint: 'Napríklad KvK zbrane a prilby, ktoré v zozname nie sú.',
    enough: 'Máš dosť, môžeš vyrábať.',
    enoughChests: 'Máš dosť, ak chýbajúce doplníš z truhiel na výber.',
    missing: {
      one: 'Chýba ti ešte {n} zlatý materiál.',
      few: 'Chýbajú ti ešte {n} zlaté materiály.',
      many: 'Chýba ti ešte {n} zlatého materiálu.',
      other: 'Chýba ti ešte {n} zlatých materiálov.',
    },
    missingChests: 'Truhly na výber sú už započítané.',
    purple: 'To je najviac {n} fialových.',
    of: '{have} z {need}',
    lack: 'chýba {n}',
    gold: 'Kováčovi zaplatíš {n} mil. zlata.',
  },
  tips: {
    title: 'Pred výrobou',
    text: 'Okrem materiálov potrebuješ aj celý blueprint. Materiály rôznych typov sa spájať nedajú, preto truhly na výber otváraj až nakoniec, na to, čo naozaj chýba.',
    guide: 'Ktorú výbavu vyrobiť',
  },
  method: {
    title: 'Ako to počítame',
    text: '4 materiály jednej farby spravia 1 vyšší toho istého typu. V zozname sú len kusy, pri ktorých sa na cene zhodli dva zdroje.',
    sources: 'Zdroje',
  },
};

export type MaterialTexts = typeof sk;

const cs: MaterialTexts = {
  title: 'Materiály na výbavu',
  intro: 'Kolik zlatých materiálů uděláš z toho, co máš v batohu, a jestli stačí na výbavu, kterou chceš.',
  seo: {
    title: 'Kalkulačka materiálů na výbavu – Rise of Kingdoms',
    description:
      'Kolik legendárních materiálů vyrobíš z bílých, zelených, modrých a fialových v Rise of Kingdoms a co ti ještě chybí na legendární výbavu a doplňky.',
  },
  tiers: ['bílé', 'zelené', 'modré', 'fialové', 'zlaté'],
  rows: { leather: 'Kůže', iron: 'Železná ruda', ebony: 'Eben', bone: 'Kosti', chest: 'Truhly na výběr' },
  bag: {
    title: 'Co máš v batohu',
    hint: 'Opiš počty z batohu. Truhla na výběr se dá otevřít na kterýkoli materiál své barvy.',
    clear: 'Vymazat',
    makes: 'Zlaté',
  },
  result: {
    title: 'Celkem uděláš',
    unit: { one: 'zlatý materiál', few: 'zlaté materiály', many: 'zlatého materiálu', other: 'zlatých materiálů' },
    empty: 'Zadej počty a hned uvidíš výsledek.',
    left: 'zbytek {list}',
    extra: {
      one: 'Z toho {n} navíc, když truhlami doplníš zbytky do čtveřic.',
      few: 'Z toho {n} navíc, když truhlami doplníš zbytky do čtveřic.',
      many: 'Z toho {n} navíc, když truhlami doplníš zbytky do čtveřic.',
      other: 'Z toho {n} navíc, když truhlami doplníš zbytky do čtveřic.',
    },
  },
  goal: {
    title: 'Co chceš vyrobit',
    add: 'Přidat legendární kus',
    choose: 'Vyber kus výbavy…',
    addButton: 'Přidat',
    slots: { weapon: 'Zbraň', helmet: 'Helma', chest: 'Brnění', gloves: 'Rukavice', legs: 'Kalhoty', boots: 'Boty', accessory: 'Doplněk' },
    remove: 'Odebrat {name}',
    own: 'Jiný kus – zlaté materiály podle hry',
    ownHint: 'Například KvK zbraně a helmy, které v seznamu nejsou.',
    enough: 'Máš dost, můžeš vyrábět.',
    enoughChests: 'Máš dost, pokud chybějící doplníš z truhel na výběr.',
    missing: {
      one: 'Chybí ti ještě {n} zlatý materiál.',
      few: 'Chybí ti ještě {n} zlaté materiály.',
      many: 'Chybí ti ještě {n} zlatého materiálu.',
      other: 'Chybí ti ještě {n} zlatých materiálů.',
    },
    missingChests: 'Truhly na výběr jsou už započítané.',
    purple: 'To je nejvýš {n} fialových.',
    of: '{have} z {need}',
    lack: 'chybí {n}',
    gold: 'Kováři zaplatíš {n} mil. zlata.',
  },
  tips: {
    title: 'Před výrobou',
    text: 'Kromě materiálů potřebuješ i celý blueprint. Materiály různých typů se spojovat nedají, proto truhly na výběr otevírej až nakonec, na to, co opravdu chybí.',
    guide: 'Kterou výbavu vyrobit',
  },
  method: {
    title: 'Jak to počítáme',
    text: '4 materiály jedné barvy udělají 1 vyšší téhož typu. V seznamu jsou jen kusy, u kterých se na ceně shodly dva zdroje.',
    sources: 'Zdroje',
  },
};

const en: MaterialTexts = {
  title: 'Equipment materials',
  intro: 'How many gold materials your bag makes, and whether they’re enough for the equipment you want.',
  seo: {
    title: 'Equipment material calculator – Rise of Kingdoms',
    description:
      'How many legendary materials your white, green, blue and purple ones make in Rise of Kingdoms, and what you still need for legendary equipment and accessories.',
  },
  tiers: ['white', 'green', 'blue', 'purple', 'gold'],
  rows: { leather: 'Leather', iron: 'Iron ore', ebony: 'Ebony', bone: 'Animal bone', chest: 'Choice chests' },
  bag: {
    title: 'What’s in your bag',
    hint: 'Copy the counts from your bag. A choice chest opens into any material of its color.',
    clear: 'Clear',
    makes: 'Gold',
  },
  result: {
    title: 'Altogether you make',
    unit: { one: 'gold material', few: 'gold materials', many: 'gold materials', other: 'gold materials' },
    empty: 'Enter your counts to see the result.',
    left: 'left over: {list}',
    extra: {
      one: 'That includes {n} extra from topping up leftovers with chests.',
      few: 'That includes {n} extra from topping up leftovers with chests.',
      many: 'That includes {n} extra from topping up leftovers with chests.',
      other: 'That includes {n} extra from topping up leftovers with chests.',
    },
  },
  goal: {
    title: 'What you want to craft',
    add: 'Add a legendary piece',
    choose: 'Pick a piece of equipment…',
    addButton: 'Add',
    slots: { weapon: 'Weapon', helmet: 'Helmet', chest: 'Chest', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', accessory: 'Accessory' },
    remove: 'Remove {name}',
    own: 'Another piece – gold materials as shown in the game',
    ownHint: 'Such as KvK weapons and helmets, which aren’t on the list.',
    enough: 'You have enough, go ahead and craft.',
    enoughChests: 'You have enough if choice chests cover what’s missing.',
    missing: {
      one: 'You still need {n} gold material.',
      few: 'You still need {n} gold materials.',
      many: 'You still need {n} gold materials.',
      other: 'You still need {n} gold materials.',
    },
    missingChests: 'Your choice chests are already counted in.',
    purple: 'That’s {n} purple ones at most.',
    of: '{have} of {need}',
    lack: '{n} missing',
    gold: 'The blacksmith charges {n}M gold.',
  },
  tips: {
    title: 'Before you craft',
    text: 'You also need the whole blueprint. Materials of different types don’t combine, so open choice chests last, for what’s really missing.',
    guide: 'Which equipment to craft',
  },
  method: {
    title: 'How we count',
    text: '4 materials of one color make 1 of the next, within the same type. The list only has pieces whose cost two sources agree on.',
    sources: 'Sources',
  },
};

export const MATERIAL_TEXTS = { sk, cs, en };
