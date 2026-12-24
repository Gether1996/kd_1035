/** The texts of /tools/heads – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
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
    lock: 'Presne, ak v hre použiješ zámok skillov.',
    range: 'Podľa šťastia: ani so zámkom skillov sa nedá preskočiť skorší skill, ktorý ešte nemá 5.',
    unlocked: 'Bez zámku to môže byť až {n}.',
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
    text: 'Použi zámok skillov: pri skilloch commandera ťukni na ozubené koliesko a posuň zámok na skill, ktorý chceš vylepšiť. Hlavy potom idú len do skillov po zámok, ktoré ešte nemajú 5. Začni prvým skillom a zámok posúvaj ďalej – legendárny commander sa tak dostane z 1111 na 5511 presne za 190 hláv.',
    guide: 'Komu sa oplatí dať zlaté hlavy',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Cena závisí od poradia vylepšenia, nie od skillu. Najlepší a najhorší prípad sú presné a rátajú so zámkom skillov, pravdepodobnosť medzi nimi hra nezverejňuje. Nepočíta sa 10 sôch na získanie commandera ani sochy na hviezdy.',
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
    lock: 'Přesně, pokud ve hře použiješ zámek skillů.',
    range: 'Podle štěstí: ani se zámkem skillů nejde přeskočit dřívější skill, který ještě nemá 5.',
    unlocked: 'Bez zámku to může být až {n}.',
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
    text: 'Použij zámek skillů: u skillů commandera ťukni na ozubené kolečko a posuň zámek na skill, který chceš vylepšit. Hlavy pak jdou jen do skillů po zámek, které ještě nemají 5. Začni prvním skillem a zámek posouvej dál – legendární commander se tak dostane z 1111 na 5511 přesně za 190 hlav.',
    guide: 'Komu se vyplatí dát zlaté hlavy',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Cena závisí na pořadí vylepšení, ne na skillu. Nejlepší a nejhorší případ jsou přesné a počítají se zámkem skillů, pravděpodobnost mezi nimi hra nezveřejňuje. Nepočítá se 10 soch na získání commandera ani sochy na hvězdy.',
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
    lock: 'Exactly, if you use the skill lock in the game.',
    range: 'Depends on luck: even the skill lock can’t skip an earlier skill that isn’t at 5 yet.',
    unlocked: 'Without the lock it can take up to {n}.',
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
    text: 'Use the skill lock: on the commander’s skills tap the cog and drag the lock to the skill you want to level. Heads then go only into the skills up to the lock that aren’t at 5 yet. Start with the first skill and move the lock on – that way a legendary commander gets from 1111 to 5511 for exactly 190 heads.',
    guide: 'Who deserves your gold heads',
  },
  method: {
    title: 'How we count',
    text: 'The price depends on the order of the upgrade, not on the skill. The best and the worst case are exact and count with the skill lock; the game doesn’t publish the odds in between. The 10 sculptures to summon the commander and star sculptures aren’t included.',
    sources: 'Sources',
  },
};

export const HEAD_TEXTS = { sk, cs, en };
