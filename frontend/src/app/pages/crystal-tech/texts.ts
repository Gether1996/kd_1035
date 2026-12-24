/**
 * The texts of the Crystal Tech tree (Gether 2. 12. 2026; /tools/crystal-tech) – in the page's own chunk, not in sk.ts/cs.ts,
 * so the initial bundle does not carry them (like the glossary). Tech names stay in English as in the game.
 */
const sk = {
  page: {
    title: 'Crystal Tech krok za krokom',
    intro: 'Strom výskumu na KvK s cenami v kryštáloch a poradie, v ktorom sa oplatí skúmať.',
    seo: {
      title: 'Crystal Tech: strom výskumu a postup – Rise of Kingdoms',
      description:
        'Klikací strom Crystal Tech na KvK v Rise of Kingdoms: postup krok za krokom pre pechotu, jazdu, lukostrelcov aj siege, ceny v kryštáloch, bonusy a podmienky výskumov.',
    },
    guide: 'Rady ku Crystal Tech v návode',
  },
  title: 'Postup výskumu',
  hint: 'Vyber svoje hlavné jednotky a klikni na krok – strom ukáže, ktoré výskumy a na aký level. Klik na výskum ukáže detail.',
  troops: { label: 'Hlavné jednotky', infantry: 'Pechota', archer: 'Lukostrelci', cavalry: 'Jazda', siege: 'Siege' },
  steps: 'Kroky',
  step: 'Krok {n}',
  prev: 'Predošlý krok',
  next: 'Ďalší krok',
  changes: 'V tomto kroku',
  noChanges: 'Bez pevného poradia – podľa toho, čo potrebujú tvoje pochody.',
  crystalsStep: 'Kryštály v kroku',
  crystalsTotal: 'Spolu od začiatku',
  coinsTotal: 'Season coins spolu',
  tree: 'Strom Crystal Tech',
  treeHint: 'Strom sa dá posúvať do strán.',
  level: 'Level {level} z {max}',
  locked: 'Neodomknuté',
  detail: {
    now: 'Teraz',
    max: 'Maximum',
    cost: 'Cena do maxima (bez zliav)',
    coins: 'Season coins do maxima',
    needs: 'Podmienky',
    needLevel: 'Level {level}:',
    oneOf: 'jeden z',
    none: 'Bez podmienok.',
    close: 'Zavrieť detail',
  },
  noBonus: '–',
  simulator: 'Vlastný postup si vyskúšaj v simulátore Crystal Tech',
  /** what each step does and why (Sttuu 11/2026, Omniarch 12/2025, KD 1035 forum 11/2026) */
  plan: [
    {
      title: 'Research Center na 21',
      text: 'Ešte pred výskumom: Crystal Mine hneď na 25, nech zarába celé KvK. Research Center na 21 dá −3,3 % z ceny všetkých výskumov, na 25 ho dotiahneš neskôr.',
    },
    {
      title: 'Cutting Corners I na 5',
      text: 'Prvý cieľ: −5 % z ceny každého ďalšieho výskumu. Cestou odomkneš útok, rýchlosť pochodu a Call To Arms svojich hlavných jednotiek.',
    },
    {
      title: 'Cutting Corners II na 10',
      text: 'Ďalších −10 %. S Research Center na 25 to bude spolu −20 % – za celé KvK zhruba 17 mil. kryštálov ušetrených.',
    },
    {
      title: 'Cultural Exchange na 15',
      text: 'Dvojnásobok priazne aj kryštálov z úloh bastiónov. Vyššie bastióny zrýchlia Crystal Mine – hlavný zdroj kryštálov celého KvK.',
    },
    {
      title: 'Barbarian Bounties a Karuak Reports na 12',
      text: 'Viac kryštálov z barbarov a z Karuaku. Pre F2P a low spenderov stačí zatiaľ 12.',
    },
    {
      title: 'Call To Arms I a II na 10',
      text: 'Plná kapacita pochodov. Research Center musí ísť na 25. Viac jednotiek v boji ale znamená aj drahší hospital.',
    },
    {
      title: 'Special Concoctions I na 9',
      text: 'Lacnejšie liečenie – pre F2P a low spenderov cennejšie než ďalší útok. Cesta vedie cez obranu a rýchlosť pochodu hlavných jednotiek.',
    },
    {
      title: 'Barbarian Bounties a Karuak Reports na 15',
      text: 'Bez nich nejde Larger Camps na 5, a teda ani posledný level Special Concoctions I.',
    },
    {
      title: 'Special Concoctions II na 7',
      text: 'Spolu −26 % z ceny liečenia (maximum oboch je −40 %). Cesta vedie cez zdravie a rýchlosť pochodu hlavných jednotiek – sem sa bežný F2P hráč dostane okolo Pass 7.',
    },
    {
      title: 'Ďalej podľa svojich pochodov',
      text: 'Útok, obrana a zdravie ďalších typov – vždy to, čo dá najviac % za kryštál. Archer Expert a Surprise Strike sú pre veľkých spenderov.',
    },
  ],
  /** the simulator's stat names */
  stats: {
    'Crystal Cost': 'Cena výskumu',
    'Unit Capacity': 'Kapacita pochodu',
    'Favor & Crystals': 'Priazeň a kryštály z bastiónov',
    'Rally Capacity': 'Kapacita rally',
    'Barb Dmg/Crystals': 'Poškodenie a kryštály z barbarov',
    'Karaku/Crystal Inc': 'Kryštály z Karuaku',
    'Rein Capacity': 'Kapacita posíl',
    'Rune Summoning': 'Vyvolanie rún',
    'Healing Cost': 'Cena liečenia',
    'Troop Dispatch': 'Počet pochodov',
    'Hospital Capacity': 'Kapacita hospitalu',
    'Rapid Retreat': 'Rapid Retreat',
    'Auto Help Count': 'Automatické pomoci aliancii',
    Damage: 'Poškodenie proti rally a garrisonom',
    Attack: 'útok',
    Defense: 'obrana',
    Health: 'zdravie',
    'March Spd': 'rýchlosť pochodu',
    'Dmg & Red': 'poškodenie proti nim a menej od nich',
  } as Record<string, string>,
  troopOf: { Infantry: 'Pechota', Archer: 'Lukostrelci', Cavalry: 'Jazda', Siege: 'Siege' } as Record<string, string>,
};

export type CrystalTechTexts = typeof sk;

const cs: CrystalTechTexts = {
  page: {
    title: 'Crystal Tech krok za krokem',
    intro: 'Strom výzkumu na KvK s cenami v krystalech a pořadí, ve kterém se vyplatí zkoumat.',
    seo: {
      title: 'Crystal Tech: strom výzkumu a postup – Rise of Kingdoms',
      description:
        'Klikací strom Crystal Tech na KvK v Rise of Kingdoms: postup krok za krokem pro pěchotu, jízdu, lukostřelce i siege, ceny v krystalech, bonusy a podmínky výzkumů.',
    },
    guide: 'Rady ke Crystal Tech v návodu',
  },
  title: 'Postup výzkumu',
  hint: 'Vyber své hlavní jednotky a klikni na krok – strom ukáže, které výzkumy a na jaký level. Klik na výzkum ukáže detail.',
  troops: { label: 'Hlavní jednotky', infantry: 'Pěchota', archer: 'Lučištníci', cavalry: 'Jízda', siege: 'Siege' },
  steps: 'Kroky',
  step: 'Krok {n}',
  prev: 'Předchozí krok',
  next: 'Další krok',
  changes: 'V tomto kroku',
  noChanges: 'Bez pevného pořadí – podle toho, co potřebují tvoje pochody.',
  crystalsStep: 'Krystaly v kroku',
  crystalsTotal: 'Celkem od začátku',
  coinsTotal: 'Season coins celkem',
  tree: 'Strom Crystal Tech',
  treeHint: 'Strom se dá posouvat do stran.',
  level: 'Level {level} z {max}',
  locked: 'Neodemčeno',
  detail: {
    now: 'Teď',
    max: 'Maximum',
    cost: 'Cena do maxima (bez slev)',
    coins: 'Season coins do maxima',
    needs: 'Podmínky',
    needLevel: 'Level {level}:',
    oneOf: 'jeden z',
    none: 'Bez podmínek.',
    close: 'Zavřít detail',
  },
  noBonus: '–',
  simulator: 'Vlastní postup si vyzkoušej v simulátoru Crystal Tech',
  plan: [
    {
      title: 'Research Center na 21',
      text: 'Ještě před výzkumem: Crystal Mine hned na 25, ať vydělává celé KvK. Research Center na 21 dá −3,3 % z ceny všech výzkumů, na 25 ho dotáhneš později.',
    },
    {
      title: 'Cutting Corners I na 5',
      text: 'První cíl: −5 % z ceny každého dalšího výzkumu. Cestou odemkneš útok, rychlost pochodu a Call To Arms svých hlavních jednotek.',
    },
    {
      title: 'Cutting Corners II na 10',
      text: 'Dalších −10 %. S Research Center na 25 to bude celkem −20 % – za celé KvK zhruba 17 mil. krystalů ušetřených.',
    },
    {
      title: 'Cultural Exchange na 15',
      text: 'Dvojnásobek přízně i krystalů z úkolů bastionů. Vyšší bastiony zrychlí Crystal Mine – hlavní zdroj krystalů celého KvK.',
    },
    {
      title: 'Barbarian Bounties a Karuak Reports na 12',
      text: 'Víc krystalů z barbarů a z Karuaku. Pro F2P a low spendery zatím stačí 12.',
    },
    {
      title: 'Call To Arms I a II na 10',
      text: 'Plná kapacita pochodů. Research Center musí jít na 25. Víc jednotek v boji ale znamená i dražší hospital.',
    },
    {
      title: 'Special Concoctions I na 9',
      text: 'Levnější léčení – pro F2P a low spendery cennější než další útok. Cesta vede přes obranu a rychlost pochodu hlavních jednotek.',
    },
    {
      title: 'Barbarian Bounties a Karuak Reports na 15',
      text: 'Bez nich nejde Larger Camps na 5, a tedy ani poslední level Special Concoctions I.',
    },
    {
      title: 'Special Concoctions II na 7',
      text: 'Celkem −26 % z ceny léčení (maximum obou je −40 %). Cesta vede přes zdraví a rychlost pochodu hlavních jednotek – sem se běžný F2P hráč dostane kolem Pass 7.',
    },
    {
      title: 'Dál podle svých pochodů',
      text: 'Útok, obrana a zdraví dalších typů – vždy to, co dá nejvíc % za krystal. Archer Expert a Surprise Strike jsou pro velké spendery.',
    },
  ],
  stats: {
    'Crystal Cost': 'Cena výzkumu',
    'Unit Capacity': 'Kapacita pochodu',
    'Favor & Crystals': 'Přízeň a krystaly z bastionů',
    'Rally Capacity': 'Kapacita rally',
    'Barb Dmg/Crystals': 'Poškození a krystaly z barbarů',
    'Karaku/Crystal Inc': 'Krystaly z Karuaku',
    'Rein Capacity': 'Kapacita posil',
    'Rune Summoning': 'Vyvolání run',
    'Healing Cost': 'Cena léčení',
    'Troop Dispatch': 'Počet pochodů',
    'Hospital Capacity': 'Kapacita hospitalu',
    'Rapid Retreat': 'Rapid Retreat',
    'Auto Help Count': 'Automatické pomoci alianci',
    Damage: 'Poškození proti rally a garrisonům',
    Attack: 'útok',
    Defense: 'obrana',
    Health: 'zdraví',
    'March Spd': 'rychlost pochodu',
    'Dmg & Red': 'poškození proti nim a méně od nich',
  },
  troopOf: { Infantry: 'Pěchota', Archer: 'Lučištníci', Cavalry: 'Jízda', Siege: 'Siege' },
};

const en: CrystalTechTexts = {
  page: {
    title: 'Crystal Tech step by step',
    intro: 'The KvK research tree with its crystal costs and the order worth researching in.',
    seo: {
      title: 'Crystal Tech: research tree and order – Rise of Kingdoms',
      description:
        'A clickable Crystal Tech tree for KvK in Rise of Kingdoms: a step-by-step order for infantry, cavalry, archers and siege, crystal costs, bonuses and requirements.',
    },
    guide: 'Crystal Tech advice in our guide',
  },
  title: 'Research order',
  hint: 'Pick your main troops and click a step – the tree shows which technologies to research and to what level. Click a technology to see its details.',
  troops: { label: 'Main troops', infantry: 'Infantry', archer: 'Archers', cavalry: 'Cavalry', siege: 'Siege' },
  steps: 'Steps',
  step: 'Step {n}',
  prev: 'Previous step',
  next: 'Next step',
  changes: 'In this step',
  noChanges: 'No fixed order – go by what your marches need.',
  crystalsStep: 'Crystals in this step',
  crystalsTotal: 'Total from the start',
  coinsTotal: 'Season coins total',
  tree: 'Crystal Tech tree',
  treeHint: 'The tree scrolls sideways.',
  level: 'Level {level} of {max}',
  locked: 'Locked',
  detail: {
    now: 'Now',
    max: 'Maximum',
    cost: 'Cost to max (no discounts)',
    coins: 'Season coins to max',
    needs: 'Requirements',
    needLevel: 'Level {level}:',
    oneOf: 'one of',
    none: 'No requirements.',
    close: 'Close details',
  },
  noBonus: '–',
  simulator: 'Try your own path in the Crystal Tech simulator',
  plan: [
    {
      title: 'Research Center to 21',
      text: 'Before any research: Crystal Mine straight to 25 so it earns for the whole KvK. Research Center at 21 takes 3.3% off the cost of all research, take it to 25 later.',
    },
    {
      title: 'Cutting Corners I to 5',
      text: 'First goal: 5% off the cost of all further research. On the way you unlock attack, march speed and Call To Arms for your main troops.',
    },
    {
      title: 'Cutting Corners II to 10',
      text: 'Another 10% off. With Research Center at 25 it will be 20% off in total – roughly 17M crystals saved over the whole KvK.',
    },
    {
      title: 'Cultural Exchange to 15',
      text: 'Double favor and crystals from bastion quests. Higher bastions speed up the Crystal Mine – the main source of crystals for the whole KvK.',
    },
    {
      title: 'Barbarian Bounties and Karuak Reports to 12',
      text: 'More crystals from barbarians and from Karuak. For F2P and low spenders 12 is enough for now.',
    },
    {
      title: 'Call To Arms I and II to 10',
      text: 'Full march capacity. Research Center has to go to 25. But more troops in battle also mean higher healing costs.',
    },
    {
      title: 'Special Concoctions I to 9',
      text: 'Cheaper healing – for F2P and low spenders worth more than extra attack. The path goes through defense and march speed of your main troops.',
    },
    {
      title: 'Barbarian Bounties and Karuak Reports to 15',
      text: 'Without them you cannot take Larger Camps to 5, and so you cannot get the last level of Special Concoctions I either.',
    },
    {
      title: 'Special Concoctions II to 7',
      text: '26% off healing costs in total (both at maximum give 40%). The path goes through health and march speed of your main troops – a regular F2P player gets here around Pass 7.',
    },
    {
      title: 'Then go by your marches',
      text: 'Attack, defense and health of the other types – always what gives the most % per crystal. Archer Expert and Surprise Strike are for big spenders.',
    },
  ],
  stats: {
    'Crystal Cost': 'Research cost',
    'Unit Capacity': 'March capacity',
    'Favor & Crystals': 'Favor and crystals from bastions',
    'Rally Capacity': 'Rally capacity',
    'Barb Dmg/Crystals': 'Damage and crystals from barbarians',
    'Karaku/Crystal Inc': 'Crystals from Karuak',
    'Rein Capacity': 'Reinforcement capacity',
    'Rune Summoning': 'Rune summoning',
    'Healing Cost': 'Healing cost',
    'Troop Dispatch': 'Number of marches',
    'Hospital Capacity': 'Hospital capacity',
    'Rapid Retreat': 'Rapid Retreat',
    'Auto Help Count': 'Automatic alliance helps',
    Damage: 'Damage against rallies and garrisons',
    Attack: 'attack',
    Defense: 'defense',
    Health: 'health',
    'March Spd': 'march speed',
    'Dmg & Red': 'more damage to them, less from them',
  },
  troopOf: { Infantry: 'Infantry', Archer: 'Archers', Cavalry: 'Cavalry', Siege: 'Siege' },
};

export const CRYSTAL_TECH_TEXTS = { sk, cs, en };
