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
    title: 'Čo chceš vyrobiť alebo vylepšiť',
    add: 'Pridať legendárny kus',
    choose: 'Vyber kus výbavy…',
    addButton: 'Pridať',
    full: 'Naraz sa dá spočítať najviac {n} kusov.',
    slots: { weapon: 'Zbraň', helmet: 'Prilba', chest: 'Brnenie', gloves: 'Rukavice', legs: 'Nohavice', boots: 'Topánky', accessory: 'Doplnok' },
    remove: 'Odobrať {name}',
    step: '{name} – vyrobiť alebo Iconic',
    craft: 'Vyrobiť',
    blueprints: 'Blueprinty',
    own: 'Iný kus – zlaté materiály podľa hry',
    ownHint: 'Cenu výroby KvK zbraní a prilieb uvádzajú zdroje rôzne, opíš ju z hry.',
    enough: 'Materiálov máš dosť.',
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
    gold: 'Výroba stojí aj {n} mil. zlata.',
  },
  tips: {
    title: 'Pred výrobou',
    text: 'Výroba aj Iconic II až V berú okrem materiálov celý blueprint. Materiály rôznych typov sa spájať nedajú, preto truhly na výber otváraj až nakoniec, na to, čo naozaj chýba.',
    guide: 'Ktorú výbavu vyrobiť',
  },
  method: {
    title: 'Ako to počítame',
    text: '4 materiály jednej farby spravia 1 vyšší toho istého typu. V zozname sú len ceny, na ktorých sa zhodli dva zdroje. Kryštál na Iconic I a zlato za Iconic stupne nerátame.',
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
    title: 'Co chceš vyrobit nebo vylepšit',
    add: 'Přidat legendární kus',
    choose: 'Vyber kus výbavy…',
    addButton: 'Přidat',
    full: 'Najednou se dá spočítat nejvýš {n} kusů.',
    slots: { weapon: 'Zbraň', helmet: 'Helma', chest: 'Brnění', gloves: 'Rukavice', legs: 'Kalhoty', boots: 'Boty', accessory: 'Doplněk' },
    remove: 'Odebrat {name}',
    step: '{name} – vyrobit nebo Iconic',
    craft: 'Vyrobit',
    blueprints: 'Blueprinty',
    own: 'Jiný kus – zlaté materiály podle hry',
    ownHint: 'Cenu výroby KvK zbraní a helem uvádějí zdroje různě, opiš ji ze hry.',
    enough: 'Materiálů máš dost.',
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
    gold: 'Výroba stojí i {n} mil. zlata.',
  },
  tips: {
    title: 'Před výrobou',
    text: 'Výroba i Iconic II až V berou kromě materiálů celý blueprint. Materiály různých typů se spojovat nedají, proto truhly na výběr otevírej až nakonec, na to, co opravdu chybí.',
    guide: 'Kterou výbavu vyrobit',
  },
  method: {
    title: 'Jak to počítáme',
    text: '4 materiály jedné barvy udělají 1 vyšší téhož typu. V seznamu jsou jen ceny, na kterých se shodly dva zdroje. Krystal na Iconic I a zlato za Iconic stupně nepočítáme.',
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
    title: 'What you want to craft or upgrade',
    add: 'Add a legendary piece',
    choose: 'Pick a piece of equipment…',
    addButton: 'Add',
    full: 'You can add up to {n} pieces at once.',
    slots: { weapon: 'Weapon', helmet: 'Helmet', chest: 'Chest', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', accessory: 'Accessory' },
    remove: 'Remove {name}',
    step: '{name} – craft or Iconic',
    craft: 'Craft',
    blueprints: 'Blueprints',
    own: 'Another piece – gold materials as shown in the game',
    ownHint: 'Sources disagree on what KvK weapons and helmets cost to craft – copy it from the game.',
    enough: 'You have enough materials.',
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
    gold: 'Crafting also costs {n}M gold.',
  },
  tips: {
    title: 'Before you craft',
    text: 'Crafting and Iconic II to V also take a whole blueprint. Materials of different types don’t combine, so open choice chests last, for what’s really missing.',
    guide: 'Which equipment to craft',
  },
  method: {
    title: 'How we count',
    text: '4 materials of one color make 1 of the next, within the same type. The list only has costs two sources agree on. The crystal for Iconic I and the gold for Iconic tiers aren’t counted.',
    sources: 'Sources',
  },
};

export const MATERIAL_TEXTS = { sk, cs, en };
