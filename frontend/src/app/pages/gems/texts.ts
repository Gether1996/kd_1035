/** The texts of /tools/gems – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Kam s gemami',
  intro: 'Zadaj, koľko gemov máš a čo chceš. Uvidíš, v ktorých eventoch ich minúť a kde prestať.',
  seo: {
    title: 'Plánovač gemov: v ktorom evente ich minúť – Rise of Kingdoms',
    description:
      'Kam v Rise of Kingdoms minúť gemy: Holy Knight’s Treasure, Wheel of Fortune, Hunt for History alebo Dhalruk’s Puzzle Box. Čo event v priemere dá, koľko stojí a kde prestať.',
  },
  form: {
    title: 'Tvoje gemy',
    now: 'Gemy teraz',
    day: 'Gemy za deň',
    dayHint: 'Odhad od Sttuua: 300 z denných úloh, 1 400 so zberom gemov, 2 100 aj s malými balíkmi.',
    wheels: 'Koľko kolies má commandera, ktorého chceš',
    wheelsHint: 'Wheel of Fortune býva za 8 týždňov štyrikrát a dáva hlavy commandera, ktorý v ňom práve je. Do plánu sa dostane, len keď gemy nevyužiješ lepšie inde.',
    tier: 'More Than Gems (za deň)',
    tiers: { none: 'Nie' },
    tierHint: 'Odložíme gemy na oba dni eventu, za 8 týždňov dvakrát. Zlaté hlavy dostaneš navyše k tomu, čo si kúpiš.',
    reveal: 'Armament, Reveal Thyself: 80 lístkov',
    revealHint: '4 000 gemov za event, dvakrát. Istý legendárny armament s tromi atribútmi.',
  },
  worth: {
    changed: 'upravené',
    title: 'Čo má pre teba cenu',
    hint: 'Koľko gemov by si za to dal. Čo nechceš, tomu daj 0. Predvyplnené sú ceny z VIP obchodu, hlava za polovicu.',
    heads: 'Hlava commandera',
    materials: 'Zlatý materiál',
    fragments: 'Kúsok blueprintu',
    hours: 'Hodina speedupu',
  },
  result: {
    title: 'Na 8 týždňov máš',
    unit: 'gemov',
    empty: 'Zadaj, koľko gemov máš alebo získaš za deň.',
    over: 'Na {what} ti chýba {n} gemov.',
    and: ' a ',
    nothing: 'Na žiadnu zastávku, ktorá sa ti oplatí, to nevychádza.',
    left: 'Zostane',
    leftHint: 'Zvyšok nechaj na ďalšie týždne alebo na VIP obchod.',
    sum: 'V priemere z toho máš',
  },
  events: { egg: 'Holy Knight’s Treasure', box: 'Dhalruk’s Puzzle Box', hunt: 'Hunt for History', wheel: 'Wheel of Fortune', tier: 'More Than Gems', reveal: 'Armament, Reveal Thyself' },
  units: {
    spins: { one: '{n} točenie', few: '{n} točenia', many: '{n} točenia', other: '{n} točení' },
    floors: { one: '{n} poschodie', few: '{n} poschodia', many: '{n} poschodia', other: '{n} poschodí' },
  },
  /** the days of More Than Gems in the plan */
  tierDays: '{n}× {gems} gemov',
  revealRuns: '{n}× 80 lístkov',
  gains: { armaments: 'legendárne armamenty', heads: 'hlavy', gold: 'zlaté hlavy', materials: 'zlaté materiály', fragments: 'kúsky blueprintov', hours: 'speedupy', days: '{n} d' },
  stops: {
    title: 'Kde prestať',
    hint: 'Percentá: koľko hodnoty dostaneš za svoje gemy, 100 % = presne toľko, koľko stoja. Medzi zastávkami neprestávaj.',
    runs: '{n}× za 8 týždňov',
    planned: 'v pláne',
    notes: {
      egg: '',
      box: 'Prvé poschodie, ďalšie sa už takmer neoplatia.',
      hunt: 'Rátame 30 kladív zadarmo za event. Cena aj odmeny sú len za tie, čo dokúpiš.',
      wheel: 'Cena platí, keď točíš všetky tri dni: 3 točenia sú zadarmo, 2 kúp za polovicu a zvyšok po 5 lístkov za 3 600.',
    },
  },
  tips: {
    title: 'Na čo myslieť',
    text: 'Najprv si vyber, čo naozaj potrebuješ – tie isté gemy sa nedajú minúť dvakrát. Rátame s gemami za celých 8 týždňov: ak event príde skôr, než ich nasporíš, skonči na nižšej zastávke. Esmeralda’s House sme vynechali, materiál v ňom vyjde drahšie ako vo VIP obchode.',
    guide: 'More Than Gems: za čo gemy minúť',
  },
  method: {
    title: 'Ako to počítame',
    text: 'Skúsime všetky kombinácie zastávok a vyberieme tú, ktorá ti za tvoje gemy dá najviac. Odmeny sú priemery od Sttuua (11 – 12/2026) a väčšina má len tento jeden zdroj, tebe môže padnúť viac aj menej. Ceny pred míňaním over v hre.',
    sources: 'Zdroje',
  },
};

export type GemsTexts = typeof sk;

const cs: GemsTexts = {
  title: 'Kam s gemy',
  intro: 'Zadej, kolik gemů máš a co chceš. Uvidíš, ve kterých eventech je utratit a kde přestat.',
  seo: {
    title: 'Plánovač gemů: ve kterém eventu je utratit – Rise of Kingdoms',
    description:
      'Kam v Rise of Kingdoms utratit gemy: Holy Knight’s Treasure, Wheel of Fortune, Hunt for History nebo Dhalruk’s Puzzle Box. Co event v průměru dá, kolik stojí a kde přestat.',
  },
  form: {
    title: 'Tvoje gemy',
    now: 'Gemy teď',
    day: 'Gemy za den',
    dayHint: 'Odhad od Sttuua: 300 z denních úkolů, 1 400 se sběrem gemů, 2 100 i s malými balíčky.',
    wheels: 'Kolik kol má commandera, kterého chceš',
    wheelsHint: 'Wheel of Fortune bývá za 8 týdnů čtyřikrát a dává hlavy commandera, který v něm právě je. Do plánu se dostane, jen když gemy nevyužiješ líp jinde.',
    tier: 'More Than Gems (za den)',
    tiers: { none: 'Ne' },
    tierHint: 'Odložíme gemy na oba dny eventu, za 8 týdnů dvakrát. Zlaté hlavy dostaneš navíc k tomu, co si koupíš.',
    reveal: 'Armament, Reveal Thyself: 80 lístků',
    revealHint: '4 000 gemů za event, dvakrát. Jistý legendární armament se třemi atributy.',
  },
  worth: {
    changed: 'upravené',
    title: 'Co má pro tebe cenu',
    hint: 'Kolik gemů bys za to dal. Co nechceš, tomu dej 0. Předvyplněné jsou ceny z VIP obchodu, hlava za polovinu.',
    heads: 'Hlava commandera',
    materials: 'Zlatý materiál',
    fragments: 'Kousek blueprintu',
    hours: 'Hodina speedupu',
  },
  result: {
    title: 'Na 8 týdnů máš',
    unit: 'gemů',
    empty: 'Zadej, kolik gemů máš nebo získáš za den.',
    over: 'Na {what} ti chybí {n} gemů.',
    and: ' a ',
    nothing: 'Na žádnou zastávku, která se ti vyplatí, to nevychází.',
    left: 'Zůstane',
    leftHint: 'Zbytek nech na další týdny nebo na VIP obchod.',
    sum: 'V průměru z toho máš',
  },
  events: { egg: 'Holy Knight’s Treasure', box: 'Dhalruk’s Puzzle Box', hunt: 'Hunt for History', wheel: 'Wheel of Fortune', tier: 'More Than Gems', reveal: 'Armament, Reveal Thyself' },
  units: {
    spins: { one: '{n} točení', few: '{n} točení', many: '{n} točení', other: '{n} točení' },
    floors: { one: '{n} patro', few: '{n} patra', many: '{n} patra', other: '{n} pater' },
  },
  tierDays: '{n}× {gems} gemů',
  revealRuns: '{n}× 80 lístků',
  gains: { armaments: 'legendární armamenty', heads: 'hlavy', gold: 'zlaté hlavy', materials: 'zlaté materiály', fragments: 'kousky blueprintů', hours: 'speedupy', days: '{n} d' },
  stops: {
    title: 'Kde přestat',
    hint: 'Procenta: kolik hodnoty dostaneš za své gemy, 100 % = přesně tolik, kolik stojí. Mezi zastávkami nepřestávej.',
    runs: '{n}× za 8 týdnů',
    planned: 'v plánu',
    notes: {
      egg: '',
      box: 'První patro, další se už skoro nevyplatí.',
      hunt: 'Počítáme 30 kladiv zdarma za event. Cena i odměny jsou jen za ta, která dokoupíš.',
      wheel: 'Cena platí, když točíš všechny tři dny: 3 točení jsou zdarma, 2 kup za polovinu a zbytek po 5 lístcích za 3 600.',
    },
  },
  tips: {
    title: 'Na co myslet',
    text: 'Nejdřív si vyber, co opravdu potřebuješ – stejné gemy nejde utratit dvakrát. Počítáme s gemy za celých 8 týdnů: pokud event přijde dřív, než je naspoříš, skonči na nižší zastávce. Esmeralda’s House jsme vynechali, materiál v něm vyjde dráž než ve VIP obchodě.',
    guide: 'More Than Gems: za co gemy utratit',
  },
  method: {
    title: 'Jak to počítáme',
    text: 'Zkusíme všechny kombinace zastávek a vybereme tu, která ti za tvoje gemy dá nejvíc. Odměny jsou průměry od Sttuua (11–12/2026) a většina má jen tento jeden zdroj, tobě může padnout víc i míň. Ceny před utrácením ověř ve hře.',
    sources: 'Zdroje',
  },
};

const en: GemsTexts = {
  title: 'Where to spend gems',
  intro: 'Enter how many gems you have and what you want. See which events to spend them in and where to stop.',
  seo: {
    title: 'Gem planner: which event to spend them in – Rise of Kingdoms',
    description:
      'Where to spend gems in Rise of Kingdoms: Holy Knight’s Treasure, Wheel of Fortune, Hunt for History or Dhalruk’s Puzzle Box. What each event gives on average, what it costs and where to stop.',
  },
  form: {
    title: 'Your gems',
    now: 'Gems now',
    day: 'Gems per day',
    dayHint: 'Sttuu’s estimate: 300 from daily quests, 1,400 if you gather gems, 2,100 with small packs too.',
    wheels: 'How many Wheels have a commander you want',
    wheelsHint: 'Wheel of Fortune comes four times in 8 weeks and gives heads of the commander it features. It makes the plan only if your gems have no better use.',
    tier: 'More Than Gems (per day)',
    tiers: { none: 'No' },
    tierHint: 'Sets gems aside for both days of the event, twice in 8 weeks. The gold heads come on top of what you buy.',
    reveal: 'Armament, Reveal Thyself: 80 tickets',
    revealHint: '4,000 gems per event, twice. A guaranteed legendary armament with three stats.',
  },
  worth: {
    changed: 'changed',
    title: 'What it’s worth to you',
    hint: 'How many gems you’d pay for one. Put 0 for what you don’t want. Prefilled are the VIP shop prices, a head at half of it.',
    heads: 'Commander head',
    materials: 'Gold material',
    fragments: 'Blueprint fragment',
    hours: 'Hour of speedups',
  },
  result: {
    title: 'For 8 weeks you have',
    unit: 'gems',
    empty: 'Enter how many gems you have or earn per day.',
    over: 'You’re {n} gems short for {what}.',
    and: ' and ',
    nothing: 'It doesn’t cover any stop that’s worth it to you.',
    left: 'Left over',
    leftHint: 'Keep the rest for the following weeks or the VIP shop.',
    sum: 'On average that gets you',
  },
  events: { egg: 'Holy Knight’s Treasure', box: 'Dhalruk’s Puzzle Box', hunt: 'Hunt for History', wheel: 'Wheel of Fortune', tier: 'More Than Gems', reveal: 'Armament, Reveal Thyself' },
  units: {
    spins: { one: '{n} spin', few: '{n} spins', many: '{n} spins', other: '{n} spins' },
    floors: { one: '{n} floor', few: '{n} floors', many: '{n} floors', other: '{n} floors' },
  },
  tierDays: '{n}× {gems} gems',
  revealRuns: '{n}× 80 tickets',
  gains: { armaments: 'legendary armaments', heads: 'heads', gold: 'gold heads', materials: 'gold materials', fragments: 'blueprint fragments', hours: 'speedups', days: '{n} d' },
  stops: {
    title: 'Where to stop',
    hint: 'The percentages show how much value you get for your gems, 100% = exactly what they cost. Don’t stop between the stops.',
    runs: '{n}× in 8 weeks',
    planned: 'in the plan',
    notes: {
      egg: '',
      box: 'The first floor, the others are barely worth it.',
      hunt: 'Assumes 30 free hammers per event. The price and the rewards are only for the ones you buy.',
      wheel: 'The price holds if you spin on all three days: 3 spins are free, buy 2 at half price and the rest in stacks of 5 tickets for 3,600.',
    },
  },
  tips: {
    title: 'Keep in mind',
    text: 'First decide what you really need – you can’t spend the same gems twice. The plan counts the gems of all 8 weeks: if an event comes before you have saved them, stop at a lower stop. Esmeralda’s House is left out, a material costs more there than in the VIP shop.',
    guide: 'More Than Gems: what to spend gems on',
  },
  method: {
    title: 'How we calculate it',
    text: 'We try every combination of stops and pick the one that gives you the most for your gems. The rewards are averages by Sttuu (11–12/2026) and most of them have only this one source, so you may get more or less. Check the prices in the game before spending.',
    sources: 'Sources',
  },
};

export const GEMS_TEXTS = { sk, cs, en };
