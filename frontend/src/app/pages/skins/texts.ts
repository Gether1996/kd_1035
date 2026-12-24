/**
 * The texts of the city skin comparator (/tools/skins, Gether 23. 12. 2026) – with the page, not in sk.ts/cs.ts/en.ts, so the
 * initial bundle does not carry them (like the glossary).
 */
const sk = {
  title: 'Porovnanie skinov mesta',
  intro: 'Oplatí sa ti nový skin zo Zenithu? Vyber dva skiny a svoje marche a uvidíš, o koľko budeš silnejší.',
  seo: {
    title: 'Porovnanie skinov mesta zo Zenith of Power – Rise of Kingdoms',
    description:
      'Ktorý skin mesta v Rise of Kingdoms je pre tvoje marche najlepší? Porovnaj útok, obranu a zdravie skinov zo Zenith of Power pre svoju zostavu.',
  },
  skins: {
    label: 'Skiny',
    have: 'Skin, ktorý máš',
    want: 'Skin, o ktorom uvažuješ',
    swap: 'Vymeniť skiny',
    none: 'Žiadny skin',
    groups: { all: 'Všetky jednotky', cavalry: 'Jazda', infantry: 'Pechota', archer: 'Lukostrelci', engineering: 'Siege' },
    stats: { attack: 'útok', defense: 'obrana', health: 'zdravie' },
    /** "20 % zdravie jazdy" */
    of: { all: 'všetkých jednotiek', cavalry: 'jazdy', infantry: 'pechoty', archer: 'lukostrelcov', engineering: 'siege' },
    from: 'Zenith {date}',
    future: 'ešte nie je v hre',
  },
  result: {
    title: 'Celá zostava',
    same: 'Vybral si dvakrát to isté.',
    equal: 'Prakticky rovnaké, rozdiel v boji neucítiš.',
    better: 'Nový skin je o niečo lepší.',
    muchBetter: 'Nový skin je citeľne lepší.',
    worse: 'Nový skin je o niečo horší.',
    muchWorse: 'Nový skin je citeľne horší.',
    even: 'V súčte to vyjde skoro rovnako, jednotlivé marche sa však zmenia.',
    split: { all: 'Marche: {list}.', plus: 'silnejšie', minus: 'slabšie', zero: 'skoro rovnaké' },
  },
  lineup: {
    title: 'Tvoje marche',
    hint: 'Percentá ukazujú, o koľko je march s novým skinom lepší alebo horší.',
    march: 'March {n}',
    remove: 'Odstrániť march {n}',
    add: 'Pridať march',
    reset: 'Predvolené',
    own: 'Vyplniť z mojich marchov',
    groups: { cavalry: 'Jazda', infantry: 'Pechota', archer: 'Lukostrelci', engineering: 'Siege', mixed: 'Mix' },
    other: { cavalry: 'Iný pár – jazda', infantry: 'Iný pár – pechota', archer: 'Iný pár – lukostrelci', engineering: 'Iný pár – siege', mixed: 'Iný pár – mix' },
  },
  ranking: {
    title: 'Najlepšie skiny pre tvoju zostavu',
    hint: 'Oproti skinu, ktorý máš. Klikni a porovnaj ho vyššie.',
    all: 'Zobraziť všetky',
    less: 'Zobraziť menej',
  },
  zenith: {
    title: 'Koľko taký skin stojí',
    text: 'V Zenith of Power máš skin istý za nárast sily: pre jeden typ jednotiek 40 miliónov, pre všetky jednotky 60 miliónov. Skin 8 % obrana všetkých jednotiek kúpiš počas Season of Conquest v obchode KvK bez speedupov.',
    guide: 'Návod na Zenith of Power',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Počíta sa spôsobené aj prijaté poškodenie v poli, v KvK, s plnou legendárnou výbavou a Crystal Tech. Čísla vychádzajú z City Skin Comparatora a Stats Weighting od Davora, výpočet je náš. Je to odhad: tvoja výbava, armamenty a runy výsledok trochu posunú.',
    estimate: 'Pri pároch s „≈“ a pri zdraví pechoty a lukostrelcov je odhad hrubší. Pár, ku ktorému ešte nikto nezverejnil čísla (napríklad s Caesarom Prime), berieme ako priemer jeho typu jednotiek. Rozdiel do 0,3 % ber ako rovnaký výsledok.',
    rally: 'Rally a garrison rátame rovnako ako march v poli, v skutočnosti sa trochu líšia. Siege posilnia len skiny pre siege a pre všetky jednotky, mix ide podľa typu commanderov a dvoch leadership commanderov berieme ako tretinu z každého typu.',
    sources: 'Zdroje',
    comparator: 'Davor: City Skin Comparator',
    weighting: 'Davor: Stats Weighting',
    video: 'ROK with Cao: Cavalry Zenith (12/2026, YouTube)',
  },
};

export type SkinTexts = typeof sk;

const cs: SkinTexts = {
  title: 'Porovnání skinů města',
  intro: 'Vyplatí se ti nový skin ze Zenithu? Vyber dva skiny a své marche a uvidíš, o kolik budeš silnější.',
  seo: {
    title: 'Porovnání skinů města ze Zenith of Power – Rise of Kingdoms',
    description:
      'Který skin města v Rise of Kingdoms je pro tvé marche nejlepší? Porovnej útok, obranu a zdraví skinů ze Zenith of Power pro svou sestavu.',
  },
  skins: {
    label: 'Skiny',
    have: 'Skin, který máš',
    want: 'Skin, o kterém uvažuješ',
    swap: 'Prohodit skiny',
    none: 'Žádný skin',
    groups: { all: 'Všechny jednotky', cavalry: 'Jízda', infantry: 'Pěchota', archer: 'Lukostřelci', engineering: 'Siege' },
    stats: { attack: 'útok', defense: 'obrana', health: 'zdraví' },
    of: { all: 'všech jednotek', cavalry: 'jízdy', infantry: 'pěchoty', archer: 'lukostřelců', engineering: 'siege' },
    from: 'Zenith {date}',
    future: 'ještě není ve hře',
  },
  result: {
    title: 'Celá sestava',
    same: 'Vybral jsi dvakrát totéž.',
    equal: 'Prakticky stejné, rozdíl v boji nepocítíš.',
    better: 'Nový skin je o něco lepší.',
    muchBetter: 'Nový skin je citelně lepší.',
    worse: 'Nový skin je o něco horší.',
    muchWorse: 'Nový skin je citelně horší.',
    even: 'V součtu to vyjde skoro stejně, jednotlivé marche se ale změní.',
    split: { all: 'Marche: {list}.', plus: 'silnější', minus: 'slabší', zero: 'skoro stejné' },
  },
  lineup: {
    title: 'Tvoje marche',
    hint: 'Procenta ukazují, o kolik je march s novým skinem lepší nebo horší.',
    march: 'March {n}',
    remove: 'Odstranit march {n}',
    add: 'Přidat march',
    reset: 'Výchozí',
    own: 'Vyplnit z mých marchů',
    groups: { cavalry: 'Jízda', infantry: 'Pěchota', archer: 'Lukostřelci', engineering: 'Siege', mixed: 'Mix' },
    other: { cavalry: 'Jiný pár – jízda', infantry: 'Jiný pár – pěchota', archer: 'Jiný pár – lukostřelci', engineering: 'Jiný pár – siege', mixed: 'Jiný pár – mix' },
  },
  ranking: {
    title: 'Nejlepší skiny pro tvou sestavu',
    hint: 'Oproti skinu, který máš. Klikni a porovnej ho výše.',
    all: 'Zobrazit všechny',
    less: 'Zobrazit méně',
  },
  zenith: {
    title: 'Kolik takový skin stojí',
    text: 'V Zenith of Power máš skin jistý za nárůst síly: pro jeden typ jednotek 40 milionů, pro všechny jednotky 60 milionů. Skin 8 % obrana všech jednotek koupíš během Season of Conquest v obchodě KvK bez speedupů.',
    guide: 'Návod na Zenith of Power',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Počítá se způsobené i přijaté poškození v poli, v KvK, s plnou legendární výbavou a Crystal Tech. Čísla vycházejí z City Skin Comparatoru a Stats Weighting od Davora, výpočet je náš. Je to odhad: tvá výbava, armamenty a runy výsledek trochu posunou.',
    estimate: 'U párů s „≈“ a u zdraví pěchoty a lukostřelců je odhad hrubší. Pár, ke kterému ještě nikdo nezveřejnil čísla (například s Caesarem Prime), bereme jako průměr jeho typu jednotek. Rozdíl do 0,3 % ber jako stejný výsledek.',
    rally: 'Rally a garrison počítáme stejně jako march v poli, ve skutečnosti se trochu liší. Siege posílí jen skiny pro siege a pro všechny jednotky, mix jde podle typu commanderů a dva leadership commandery bereme jako třetinu z každého typu.',
    sources: 'Zdroje',
    comparator: 'Davor: City Skin Comparator',
    weighting: 'Davor: Stats Weighting',
    video: 'ROK with Cao: Cavalry Zenith (12/2026, YouTube)',
  },
};

const en: SkinTexts = {
  title: 'City skin comparison',
  intro: 'Is the new Zenith skin worth it for you? Pick two skins and your marches to see how much stronger you get.',
  seo: {
    title: 'City skin comparison for Zenith of Power – Rise of Kingdoms',
    description:
      'Which city skin in Rise of Kingdoms is best for your marches? Compare the attack, defense and health skins of Zenith of Power for your own lineup.',
  },
  skins: {
    label: 'Skins',
    have: 'The skin you have',
    want: 'The skin you are considering',
    swap: 'Swap the skins',
    none: 'No skin',
    groups: { all: 'All troops', cavalry: 'Cavalry', infantry: 'Infantry', archer: 'Archers', engineering: 'Siege' },
    stats: { attack: 'attack', defense: 'defense', health: 'health' },
    of: { all: 'troop', cavalry: 'cavalry', infantry: 'infantry', archer: 'archer', engineering: 'siege' },
    from: 'Zenith {date}',
    future: 'not in the game yet',
  },
  result: {
    title: 'Whole lineup',
    same: 'You picked the same thing twice.',
    equal: 'Practically the same, you will not feel it in battle.',
    better: 'The new skin is slightly better.',
    muchBetter: 'The new skin is clearly better.',
    worse: 'The new skin is slightly worse.',
    muchWorse: 'The new skin is clearly worse.',
    even: 'Overall it comes out about even, but individual marches change.',
    split: { all: 'Marches: {list}.', plus: 'stronger', minus: 'weaker', zero: 'about the same' },
  },
  lineup: {
    title: 'Your marches',
    hint: 'The percentages show how much better or worse a march gets with the new skin.',
    march: 'March {n}',
    remove: 'Remove march {n}',
    add: 'Add a march',
    reset: 'Default',
    own: 'Fill in from my marches',
    groups: { cavalry: 'Cavalry', infantry: 'Infantry', archer: 'Archers', engineering: 'Siege', mixed: 'Mixed' },
    other: { cavalry: 'Another pair – cavalry', infantry: 'Another pair – infantry', archer: 'Another pair – archers', engineering: 'Another pair – siege', mixed: 'Another pair – mixed' },
  },
  ranking: {
    title: 'The best skins for your lineup',
    hint: 'Against the skin you have. Click one to compare it above.',
    all: 'Show all',
    less: 'Show fewer',
  },
  zenith: {
    title: 'What such a skin costs',
    text: 'In Zenith of Power a power gain guarantees the skin: 40 million for one troop type, 60 million for all troops. The 8% troop defense skin is sold in the KvK shop during Season of Conquest, no speedups needed.',
    guide: 'Zenith of Power guide',
  },
  method: {
    title: 'How we calculate it',
    text: 'It counts both the damage dealt and taken in the open field, in KvK, with a full legendary set and Crystal Tech. The numbers come from Davor’s City Skin Comparator and Stats Weighting, the calculation is ours. It is an estimate: your gear, armaments and runes move the result a little.',
    estimate: 'Pairs marked “≈” and the health of infantry and archers are a rougher estimate. A pair nobody has published numbers for yet (with Caesar Prime, for example) counts as the average of its troop type. Treat a difference of up to 0.3% as a tie.',
    rally: 'Rallies and garrisons are counted like a march in the field, in reality they differ a little. Only siege skins and skins for all troops help siege, a mixed march goes by the type of its commanders, and two leadership commanders count as a third of each type.',
    sources: 'Sources',
    comparator: 'Davor: City Skin Comparator',
    weighting: 'Davor: Stats Weighting',
    video: 'ROK with Cao: Cavalry Zenith (12/2026, YouTube)',
  },
};

export const SKIN_TEXTS = { sk, cs, en };
