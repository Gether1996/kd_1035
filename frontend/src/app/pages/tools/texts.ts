/** The texts of /tools – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle, like the glossary) */
const sk = {
  title: 'Nástroje',
  intro: 'Kalkulačky a pomôcky, ktoré ti ušetria speedupy, kryštály aj hlavy.',
  seo: {
    title: 'Nástroje a kalkulačky pre Rise of Kingdoms',
    description:
      'Porovnanie skinov mesta zo Zenith of Power, hlavy na skilly commanderov, materiály na výbavu, porovnanie armamentov, AP na barbarské forty, plánovač gemov, postup Crystal Tech, hľadanie párov commanderov a kalkulačka pasov na migráciu v Rise of Kingdoms.',
  },
  gate: {
    waiting: 'Zisťujem, či si prihlásený…',
    signIn: 'Nástroje sú pre prihlásených hráčov kráľovstva.',
    failed: 'Nepodarilo sa zistiť, či si prihlásený. Skús to znova o chvíľu.',
  },
  isNew: 'Nové',
  open: 'Otvoriť',
  groups: { commanders: 'Commanderi', strength: 'Skiny a výbava', spending: 'KvK, gemy, AP a pasy' },
  items: {
    skins: { title: 'Porovnanie skinov mesta', text: 'Ktorý skin zo Zenithu ti pomôže najviac, podľa tvojich marchov.' },
    heads: { title: 'Hlavy na skilly', text: 'Koľko hláv treba na 5511, 5551 či 5555 a ako ich neminúť zbytočne.' },
    level: { title: 'Tomy na level commandera', text: 'Koľko XP treba na level 50 či 60 a pokiaľ ti stačia tomy.' },
    gems: { title: 'Kam s gemami', text: 'V ktorých eventoch ich minúť a kde prestať, podľa toho, čo potrebuješ.' },
    materials: { title: 'Materiály na výbavu', text: 'Koľko zlatých spravíš z batohu a čo chýba na kus, ktorý chceš.' },
    armaments: { title: 'Ktorý armament je lepší', text: 'Bonusy dvoch armamentov prepočítané na útok pre tvoj pár commanderov.' },
    ap: { title: 'Na koľko fortov máš AP', text: 'AP, flašky a dopĺňanie do konca týždňa prerátané na barbarské forty.' },
    healing: { title: 'Koľko liečiť naraz', text: 'Dávka zranených, ktorú doliečia pomoci z aliancie bez speedupov.' },
    crystal: { title: 'Crystal Tech krok za krokom', text: 'Klikací strom výskumu na KvK s cenami v kryštáloch.' },
    finder: { title: 'Nájdi pár pre commandera', text: 'S kým spárovať commandera, ktorého máš.' },
    builder: { title: 'Čo môžem postaviť', text: 'Označ svojich commanderov a uvidíš páry aj celú zostavu marchov, v ktorej sa nikto neopakuje.' },
    passports: { title: 'Kalkulačka migrácie', text: 'Koľko pasov potrebuješ na prestup podľa svojej sily.' },
  },
};

export type ToolTexts = typeof sk;
export type ToolKey = keyof ToolTexts['items'];

const cs: ToolTexts = {
  title: 'Nástroje',
  intro: 'Kalkulačky a pomůcky, které ti ušetří speedupy, krystaly i hlavy.',
  seo: {
    title: 'Nástroje a kalkulačky pro Rise of Kingdoms',
    description:
      'Porovnání skinů města ze Zenith of Power, hlavy na skilly commanderů, materiály na výbavu, porovnání armamentů, AP na barbarské forty, plánovač gemů, postup Crystal Tech, hledání párů commanderů a kalkulačka pasů na migraci v Rise of Kingdoms.',
  },
  gate: {
    waiting: 'Zjišťuji, jestli jsi přihlášený…',
    signIn: 'Nástroje jsou pro přihlášené hráče království.',
    failed: 'Nepodařilo se zjistit, jestli jsi přihlášený. Zkus to znovu za chvíli.',
  },
  isNew: 'Nové',
  open: 'Otevřít',
  groups: { commanders: 'Commandeři', strength: 'Skiny a výbava', spending: 'KvK, gemy, AP a pasy' },
  items: {
    skins: { title: 'Porovnání skinů města', text: 'Který skin ze Zenithu ti pomůže nejvíc, podle tvých marchů.' },
    heads: { title: 'Hlavy na skilly', text: 'Kolik hlav je potřeba na 5511, 5551 či 5555 a jak je neutratit zbytečně.' },
    level: { title: 'Tomy na level commandera', text: 'Kolik XP je potřeba na level 50 či 60 a kam až ti stačí tomy.' },
    gems: { title: 'Kam s gemy', text: 'Ve kterých eventech je utratit a kde přestat, podle toho, co potřebuješ.' },
    materials: { title: 'Materiály na výbavu', text: 'Kolik zlatých uděláš z batohu a co chybí na kus, který chceš.' },
    armaments: { title: 'Který armament je lepší', text: 'Bonusy dvou armamentů přepočítané na útok pro tvůj pár commanderů.' },
    ap: { title: 'Na kolik fortů máš AP', text: 'AP, flašky a doplňování do konce týdne přepočítané na barbarské forty.' },
    healing: { title: 'Kolik léčit najednou', text: 'Dávka zraněných, kterou doléčí pomoci z aliance bez speedupů.' },
    crystal: { title: 'Crystal Tech krok za krokem', text: 'Klikací strom výzkumu na KvK s cenami v krystalech.' },
    finder: { title: 'Najdi pár pro commandera', text: 'S kým spárovat commandera, kterého máš.' },
    builder: { title: 'Co můžu postavit', text: 'Označ své commandery a uvidíš páry i celou sestavu marchů, ve které se nikdo neopakuje.' },
    passports: { title: 'Kalkulačka migrace', text: 'Kolik pasů potřebuješ na přestup podle své síly.' },
  },
};

const en: ToolTexts = {
  title: 'Tools',
  intro: 'Calculators and helpers that save you speedups, crystals and heads.',
  seo: {
    title: 'Rise of Kingdoms tools and calculators',
    description:
      'City skin comparison for Zenith of Power, heads for commander skills, equipment materials, an armament comparison, action points for barbarian forts, a gem planner, a Crystal Tech path, a commander pair finder and a migration passport calculator for Rise of Kingdoms.',
  },
  gate: {
    waiting: 'Checking whether you are signed in…',
    signIn: 'The tools are for signed-in players of the kingdom.',
    failed: 'We could not find out whether you are signed in. Try again in a moment.',
  },
  isNew: 'New',
  open: 'Open',
  groups: { commanders: 'Commanders', strength: 'Skins and gear', spending: 'KvK, gems, AP and passports' },
  items: {
    skins: { title: 'City skin comparison', text: 'Which Zenith skin helps you the most, based on your marches.' },
    heads: { title: 'Heads for skills', text: 'How many heads 5511, 5551 or 5555 takes and how not to waste them.' },
    level: { title: 'Tomes for a commander level', text: 'How much XP level 50 or 60 takes and how far your tomes go.' },
    gems: { title: 'Where to spend gems', text: 'Which events to spend them in and where to stop, by what you need.' },
    materials: { title: 'Equipment materials', text: 'How many gold ones your bag makes and what a piece you want still needs.' },
    armaments: { title: 'Which armament is better', text: 'The bonuses of two armaments turned into attack for your commander pair.' },
    ap: { title: 'How many forts your AP covers', text: 'AP, potions and the refill until the week ends, turned into barbarian forts.' },
    healing: { title: 'How many to heal at once', text: 'The batch of wounded that alliance helps finish without speedups.' },
    crystal: { title: 'Crystal Tech step by step', text: 'A clickable KvK research tree with crystal costs.' },
    finder: { title: 'Find a pair for a commander', text: 'Who to pair with a commander you have.' },
    builder: { title: 'What can I build', text: 'Mark your commanders and see the pairs and a whole line-up of marches with nobody used twice.' },
    passports: { title: 'Migration calculator', text: 'How many passports you need to migrate at your power.' },
  },
};

export const TOOL_TEXTS = { sk, cs, en };
