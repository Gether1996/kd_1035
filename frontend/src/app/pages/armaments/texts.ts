/** The texts of /tools/armaments – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Ktorý armament je lepší',
  intro: 'Porovnaj bonusy dvoch armamentov pre pár commanderov, ktorý ich bude nosiť.',
  seo: {
    title: 'Porovnanie armamentov – útok, obrana, zdravie alebo all damage',
    description:
      'Ktorý z dvoch armamentov má pre tvoj pár commanderov lepšie bonusy v Rise of Kingdoms: útok, obrana, zdravie a all damage prepočítané na jedno číslo.',
  },
  troops: { infantry: 'Pechota', cavalry: 'Jazda', archer: 'Lukostrelci', engineering: 'Siege' },
  sides: { a: 'Armament A', b: 'Armament B' },
  stats: { attack: 'Útok', defense: 'Obrana', health: 'Zdravie', damage: 'All damage' },
  form: {
    title: 'Bonusy armamentov',
    pair: 'Pár commanderov',
    single: 'Pre tento pár máme len jedny váhy, bez rozdielu podľa výbavy.',
    own: 'Z tvojich marchov',
    choose: 'Vyber pár…',
    equipment: 'Výbava marchu',
    sets: { budget: 'Lacná', top: 'Najlepšia' },
    unread: 'Označenému číslu nerozumiem. Napíš bonus od 0 do 30, napríklad 2,5.',
    hint: 'Zadaj len bonusy pre typ jednotiek svojho páru, bonusy pre iný typ mu nepomôžu.',
  },
  result: {
    title: 'Lepšie bonusy má',
    even: 'Narovnako',
    evenText: 'Rozdiel je menší než presnosť výpočtu. Rozhodni sa podľa inscriptions.',
    by: 'Lepší o toľko, čo {n} % útoku.',
    score: '{n} % útoku',
    choose: 'Vyber pár a zadaj bonusy oboch armamentov.',
    fill: 'Zadaj bonusy oboch armamentov. Ak jeden nemá pre tento pár žiadny, lepší je ten druhý.',
    inscriptions: 'Platí len pre bonusy. Dobrá inscription môže poradie otočiť.',
  },
  worth: { title: 'Koľko útoku sa vyrovná 1 % bonusu' },
  tips: {
    title: 'Na čo si dať pozor',
    text: 'Najprv porovnaj inscriptions, až potom bonusy. Rovnaký armament môže byť pre iný pár horší, preto ho skús aj s ostatnými pármi rovnakého typu.',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Každý bonus prepočítame na útok podľa toho, koľko pomáha danému páru. Pomery sú iné pri lacnej a pri najlepšej výbave, preto si ju vyber (pri pároch s Yi To majú zdroje len jedny). Ak máš niečo medzi, skús obe – výsledok je potom len približný.',
    source: 'Zdroj hodnôt',
    whole: 'Aj s inscriptions ti armamenty pre väčšinu párov ohodnotí Davorov nástroj',
    differs: 'Ráta s inými číslami, preto pri malom rozdiele môže vyjsť opačne.',
  },
};

export type ArmamentTexts = typeof sk;

const cs: ArmamentTexts = {
  title: 'Který armament je lepší',
  intro: 'Porovnej bonusy dvou armamentů pro pár commanderů, který je bude nosit.',
  seo: {
    title: 'Porovnání armamentů – útok, obrana, zdraví nebo all damage',
    description:
      'Který ze dvou armamentů má pro tvůj pár commanderů lepší bonusy v Rise of Kingdoms: útok, obrana, zdraví a all damage přepočítané na jedno číslo.',
  },
  troops: { infantry: 'Pěchota', cavalry: 'Jízda', archer: 'Lukostřelci', engineering: 'Siege' },
  sides: { a: 'Armament A', b: 'Armament B' },
  stats: { attack: 'Útok', defense: 'Obrana', health: 'Zdraví', damage: 'All damage' },
  form: {
    title: 'Bonusy armamentů',
    pair: 'Pár commanderů',
    single: 'Pro tento pár máme jen jedny váhy, bez rozdílu podle výbavy.',
    own: 'Z tvých marchů',
    choose: 'Vyber pár…',
    equipment: 'Výbava marchu',
    sets: { budget: 'Levná', top: 'Nejlepší' },
    unread: 'Označenému číslu nerozumím. Napiš bonus od 0 do 30, třeba 2,5.',
    hint: 'Zadej jen bonusy pro typ jednotek svého páru, bonusy pro jiný typ mu nepomůžou.',
  },
  result: {
    title: 'Lepší bonusy má',
    even: 'Nastejno',
    evenText: 'Rozdíl je menší než přesnost výpočtu. Rozhodni se podle inscriptions.',
    by: 'Lepší o tolik, co {n} % útoku.',
    score: '{n} % útoku',
    choose: 'Vyber pár a zadej bonusy obou armamentů.',
    fill: 'Zadej bonusy obou armamentů. Pokud jeden nemá pro tenhle pár žádný, lepší je ten druhý.',
    inscriptions: 'Platí jen pro bonusy. Dobrá inscription může pořadí otočit.',
  },
  worth: { title: 'Kolik útoku se vyrovná 1 % bonusu' },
  tips: {
    title: 'Na co si dát pozor',
    text: 'Nejdřív porovnej inscriptions, až potom bonusy. Stejný armament může být pro jiný pár horší, proto ho zkus i s ostatními páry stejného typu.',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Každý bonus přepočítáme na útok podle toho, kolik pomáhá danému páru. Poměry jsou jiné u levné a u nejlepší výbavy, proto si ji vyber (u párů s Yi To mají zdroje jen jedny). Pokud máš něco mezi, zkus obě – výsledek je pak jen přibližný.',
    source: 'Zdroj hodnot',
    whole: 'I s inscriptions ti armamenty pro většinu párů ohodnotí Davorův nástroj',
    differs: 'Počítá s jinými čísly, proto při malém rozdílu může vyjít opačně.',
  },
};

const en: ArmamentTexts = {
  title: 'Which armament is better',
  intro: 'Compare the bonuses of two armaments for the commander pair that will wear them.',
  seo: {
    title: 'Armament comparison – attack, defense, health or all damage',
    description:
      'Which of two armaments has the better bonuses for your commander pair in Rise of Kingdoms: attack, defense, health and all damage turned into one number.',
  },
  troops: { infantry: 'Infantry', cavalry: 'Cavalry', archer: 'Archers', engineering: 'Siege' },
  sides: { a: 'Armament A', b: 'Armament B' },
  stats: { attack: 'Attack', defense: 'Defense', health: 'Health', damage: 'All damage' },
  form: {
    title: 'Armament bonuses',
    pair: 'Commander pair',
    single: 'There is only one set of weights for this pair, whatever the equipment.',
    own: 'From your marches',
    choose: 'Pick a pair…',
    equipment: 'March equipment',
    sets: { budget: 'Budget', top: 'Best' },
    unread: 'The marked number is not clear. Write a bonus from 0 to 30, like 2.5.',
    hint: 'Only enter bonuses for your pair’s troop type – bonuses for another type don’t help it.',
  },
  result: {
    title: 'Better bonuses',
    even: 'Even',
    evenText: 'The gap is smaller than the numbers can tell. Let the inscriptions decide.',
    by: 'Ahead by the worth of {n}% attack.',
    score: '{n}% attack',
    choose: 'Pick a pair and enter the bonuses of both armaments.',
    fill: 'Enter the bonuses of both armaments. If one has none for this pair, the other one is better.',
    inscriptions: 'This covers the bonuses only. A good inscription can turn it around.',
  },
  worth: { title: 'How much attack 1% of a bonus equals' },
  tips: {
    title: 'Keep in mind',
    text: 'Compare inscriptions first, bonuses second. The same armament can be worse for another pair, so try it with your other pairs of the same type too.',
  },
  method: {
    title: 'How we count',
    text: 'Each bonus is turned into attack by how much it helps the pair. The ratios differ between budget and best gear, so pick yours (for pairs with Yi To there is only one set). If you’re in between, try both – the result is then only approximate.',
    source: 'Source of the values',
    whole: 'For most pairs you can score armaments with their inscriptions in Davor’s',
    differs: 'It uses different numbers, so a close result can come out the other way.',
  },
};

export const ARMAMENT_TEXTS = { sk, cs, en };
