/** The texts of /nastroje/hlavy – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Hlavy na skilly',
  intro: 'Koľko sôch potrebuješ, aby si commanderovi dostal skilly tam, kam chceš.',
  seo: {
    title: 'Koľko hláv na 5511 a 5555 – kalkulačka skillov, Rise of Kingdoms',
    description:
      'Kalkulačka sôch na skilly commanderov v Rise of Kingdoms: koľko zlatých hláv treba na 5511, 5551 či 5555 v najlepšom a najhoršom prípade.',
  },
  form: {
    title: 'Skilly commandera',
    rarity: 'Vzácnosť',
    rarities: { legendary: 'Legendárny', epic: 'Epický' },
    preset: 'Rýchly cieľ',
    skill: '{n}. skill',
    now: 'Teraz',
    target: 'Cieľ',
    nowOf: '{n}. skill teraz',
    targetOf: '{n}. skill cieľ',
    locked: 'zamknutý',
    heads: 'Hlavy, ktoré máš',
    headsHint: 'Commanderove sochy a zlaté hlavy spolu.',
    headsHintEpic: 'Commanderove sochy a univerzálne epické spolu.',
  },
  result: {
    title: 'Potrebuješ',
    heads: { one: 'hlavu', few: 'hlavy', many: 'hlavy', other: 'hláv' },
    done: 'Cieľ už máš.',
    exact: 'Presne, vylepšenie nemá kam padnúť vedľa.',
    range: 'Podľa šťastia: vylepšenie padne na ktorýkoľvek odomknutý skill, ktorý ešte nemá 5.',
    missing: 'Chýba ti',
    enough: 'Máš dosť',
    missingMaybe: 'Ak nebudeš mať šťastie, chýba ti až',
    full: 'Všetky odomknuté na 5',
    reach: 'Tvoje hlavy spravia',
    upgrades: { one: '{n} vylepšenie', few: '{n} vylepšenia', many: '{n} vylepšenia', other: '{n} vylepšení' },
    left: 'ostane {n}',
  },
  steps: {
    title: 'Cena vylepšení v poradí',
    legend: { done: 'hotové', need: 'potrebuješ', maybe: 'ak nebudeš mať šťastie', rest: 'nad cieľ', locked: 'zamknuté skilly' },
  },
  tips: {
    title: 'Ako ušetriť',
    text: 'Skilly sa odomykajú hviezdami. Kým sú ďalšie zamknuté, všetky hlavy idú do odomknutých – 5500 so zamknutým 3. a 4. skillom stojí presne 190 hláv. So všetkými odomknutými môže 5511 stáť 190, ale aj 690.',
    guide: 'Komu sa oplatí dať zlaté hlavy',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Cena závisí od poradia vylepšenia, nie od skillu. Najlepší a najhorší prípad sú presné, pravdepodobnosť medzi nimi hra nezverejňuje. Nepočíta sa 10 sôch na získanie commandera ani sochy na hviezdy.',
    sources: 'Zdroje',
  },
};

export type HeadTexts = typeof sk;

const cs: HeadTexts = {
  title: 'Hlavy na skilly',
  intro: 'Kolik soch potřebuješ, abys commanderovi dostal skilly tam, kam chceš.',
  seo: {
    title: 'Kolik hlav na 5511 a 5555 – kalkulačka skillů, Rise of Kingdoms',
    description:
      'Kalkulačka soch na skilly commanderů v Rise of Kingdoms: kolik zlatých hlav je potřeba na 5511, 5551 či 5555 v nejlepším a nejhorším případě.',
  },
  form: {
    title: 'Skilly commandera',
    rarity: 'Vzácnost',
    rarities: { legendary: 'Legendární', epic: 'Epický' },
    preset: 'Rychlý cíl',
    skill: '{n}. skill',
    now: 'Teď',
    target: 'Cíl',
    nowOf: '{n}. skill teď',
    targetOf: '{n}. skill cíl',
    locked: 'zamčený',
    heads: 'Hlavy, které máš',
    headsHint: 'Commanderovy sochy a zlaté hlavy dohromady.',
    headsHintEpic: 'Commanderovy sochy a univerzální epické dohromady.',
  },
  result: {
    title: 'Potřebuješ',
    heads: { one: 'hlavu', few: 'hlavy', many: 'hlavy', other: 'hlav' },
    done: 'Cíl už máš.',
    exact: 'Přesně, vylepšení nemá kam padnout vedle.',
    range: 'Podle štěstí: vylepšení padne na kterýkoli odemčený skill, který ještě nemá 5.',
    missing: 'Chybí ti',
    enough: 'Máš dost',
    missingMaybe: 'Když nebudeš mít štěstí, chybí ti až',
    full: 'Všechny odemčené na 5',
    reach: 'Tvoje hlavy udělají',
    upgrades: { one: '{n} vylepšení', few: '{n} vylepšení', many: '{n} vylepšení', other: '{n} vylepšení' },
    left: 'zbude {n}',
  },
  steps: {
    title: 'Cena vylepšení v pořadí',
    legend: { done: 'hotové', need: 'potřebuješ', maybe: 'když nebudeš mít štěstí', rest: 'nad cíl', locked: 'zamčené skilly' },
  },
  tips: {
    title: 'Jak ušetřit',
    text: 'Skilly se odemykají hvězdami. Dokud jsou další zamčené, všechny hlavy jdou do odemčených – 5500 se zamčeným 3. a 4. skillem stojí přesně 190 hlav. Se všemi odemčenými může 5511 stát 190, ale i 690.',
    guide: 'Komu se vyplatí dát zlaté hlavy',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Cena závisí na pořadí vylepšení, ne na skillu. Nejlepší a nejhorší případ jsou přesné, pravděpodobnost mezi nimi hra nezveřejňuje. Nepočítá se 10 soch na získání commandera ani sochy na hvězdy.',
    sources: 'Zdroje',
  },
};

const en: HeadTexts = {
  title: 'Heads for skills',
  intro: 'How many sculptures it takes to get a commander’s skills where you want them.',
  seo: {
    title: 'Heads for 5511 and 5555 – skill calculator, Rise of Kingdoms',
    description:
      'Commander skill calculator for Rise of Kingdoms: how many gold heads 5511, 5551 or 5555 takes in the best and in the worst case.',
  },
  form: {
    title: 'Commander skills',
    rarity: 'Rarity',
    rarities: { legendary: 'Legendary', epic: 'Epic' },
    preset: 'Quick target',
    skill: 'Skill {n}',
    now: 'Now',
    target: 'Target',
    nowOf: 'Skill {n} now',
    targetOf: 'Skill {n} target',
    locked: 'locked',
    heads: 'Heads you have',
    headsHint: 'The commander’s own sculptures plus gold heads.',
    headsHintEpic: 'The commander’s own sculptures plus universal epic ones.',
  },
  result: {
    title: 'You need',
    heads: { one: 'head', few: 'heads', many: 'heads', other: 'heads' },
    done: 'You’re already there.',
    exact: 'Exactly – no upgrade can land anywhere else.',
    range: 'Depends on luck: an upgrade lands on any unlocked skill that isn’t at 5 yet.',
    missing: 'You’re missing',
    enough: 'You have enough',
    missingMaybe: 'If you’re unlucky, you’re missing up to',
    full: 'Every unlocked skill to 5',
    reach: 'Your heads buy',
    upgrades: { one: '{n} upgrade', few: '{n} upgrades', many: '{n} upgrades', other: '{n} upgrades' },
    left: '{n} left',
  },
  steps: {
    title: 'Upgrade costs in order',
    legend: { done: 'done', need: 'needed', maybe: 'if you’re unlucky', rest: 'beyond the target', locked: 'locked skills' },
  },
  tips: {
    title: 'How to save heads',
    text: 'Stars unlock skills. While the others stay locked, every head goes into the unlocked ones – 5500 with skills 3 and 4 locked costs exactly 190 heads. With everything unlocked, 5511 can cost 190, but also 690.',
    guide: 'Who deserves your gold heads',
  },
  method: {
    title: 'How we count',
    text: 'The price depends on the order of the upgrade, not on the skill. The best and the worst case are exact; the game doesn’t publish the odds in between. The 10 sculptures to summon the commander and star sculptures aren’t included.',
    sources: 'Sources',
  },
};

export const HEAD_TEXTS = { sk, cs, en };
