/** The texts of /tools/pair-finder – with the page, not in sk.ts/cs.ts/en.ts (the initial bundle). */
const sk = {
  title: 'Nájdi pár pre commandera',
  intro: 'S kým spárovať commandera, ktorého máš – podľa našich návodov.',
  seo: {
    title: 'Páry commanderov: s kým spárovať commandera – Rise of Kingdoms',
    description:
      'Vyber commandera z Rise of Kingdoms a uvidíš páry, ktoré preň odporúčajú naše návody – ako primárny aj sekundárny, do poľa, na rally aj garrison.',
  },
  error: 'Commanderov sa nepodarilo načítať. Skús to znova o chvíľu.',
  guides: 'Návody na commanderov',
  label: 'Meno commandera',
  placeholder: 'Napr. Attila',
  clear: 'Vymazať',
  noMatch: 'Takého commandera tu nemáme. Skontroluj meno – ponúkame len meta commanderov.',
  roles: {
    primary: 'Ako primárny',
    secondary: 'Ako sekundárny',
    solo: 'Na koho sa sústrediť',
  },
  anyone: 'ktokoľvek',
  count: { one: 'odporúčanie', few: 'odporúčania', other: 'odporúčaní' },
};

export type FinderTexts = typeof sk;

const cs: FinderTexts = {
  title: 'Najdi pár pro commandera',
  intro: 'S kým spárovat commandera, kterého máš – podle našich návodů.',
  seo: {
    title: 'Páry commanderů: s kým spárovat commandera – Rise of Kingdoms',
    description:
      'Vyber commandera z Rise of Kingdoms a uvidíš páry, které pro něj doporučují naše návody – jako primární i sekundární, do pole, na rally i garrison.',
  },
  error: 'Commandery se nepodařilo načíst. Zkus to znovu za chvíli.',
  guides: 'Návody na commandery',
  label: 'Jméno commandera',
  placeholder: 'Např. Attila',
  clear: 'Vymazat',
  noMatch: 'Takového commandera tu nemáme. Zkontroluj jméno – nabízíme jen meta commandery.',
  roles: {
    primary: 'Jako primární',
    secondary: 'Jako sekundární',
    solo: 'Na koho se soustředit',
  },
  anyone: 'kdokoli',
  count: { one: 'doporučení', few: 'doporučení', other: 'doporučení' },
};

const en: FinderTexts = {
  title: 'Find a pair for a commander',
  intro: 'Who to pair your commander with – based on our guides.',
  seo: {
    title: 'Commander pairs: who to pair with – Rise of Kingdoms',
    description:
      'Pick a Rise of Kingdoms commander and see the pairs our guides recommend – as primary and as secondary, for the field, rallies and garrisons.',
  },
  error: 'Could not load the commanders. Try again in a moment.',
  guides: 'Commander guides',
  label: 'Commander name',
  placeholder: 'E.g. Attila',
  clear: 'Clear',
  noMatch: 'No such commander here. Check the name – only the meta ones are offered.',
  roles: {
    primary: 'As primary',
    secondary: 'As secondary',
    solo: 'Who to focus on',
  },
  anyone: 'anyone',
  count: { one: 'recommendation', few: 'recommendations', other: 'recommendations' },
};

export const FINDER_TEXTS = { sk, cs, en };
