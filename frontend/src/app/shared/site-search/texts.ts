import { Lang } from '../../core/i18n/i18n';

/** The texts of the site search – loaded with it, not in the dictionaries of the initial bundle (like the glossary) */
export const SEARCH_TEXTS = {
  sk: {
    title: 'Hľadať na webe',
    placeholder: 'Napr. MGE, Attila, rally, kalendár',
    hint: 'Napíš aspoň dva znaky. Šípkami sa pohybuješ vo výsledkoch.',
    loading: 'Načítavam…',
    none: 'Nič sme nenašli.',
    found: 'Počet výsledkov: {n}',
    close: 'Zavrieť',
    commanderDetail: 'Páry v našich návodoch',
    groups: { pages: 'Stránky', guides: 'Návody', glossary: 'Slovník pojmov', commanders: 'Commanderi', events: 'Eventy' },
  },
  cs: {
    title: 'Hledat na webu',
    placeholder: 'Např. MGE, Attila, rally, kalendář',
    hint: 'Napiš aspoň dva znaky. Šipkami se pohybuješ ve výsledcích.',
    loading: 'Načítám…',
    none: 'Nic jsme nenašli.',
    found: 'Počet výsledků: {n}',
    close: 'Zavřít',
    commanderDetail: 'Páry v našich návodech',
    groups: { pages: 'Stránky', guides: 'Návody', glossary: 'Slovník pojmů', commanders: 'Commandeři', events: 'Eventy' },
  },
  en: {
    title: 'Search the website',
    placeholder: 'E.g. MGE, Attila, rally, calendar',
    hint: 'Type at least two characters. Use the arrow keys to move through the results.',
    loading: 'Loading…',
    none: 'Nothing found.',
    found: 'Results: {n}',
    close: 'Close',
    commanderDetail: 'Pairs in our guides',
    groups: { pages: 'Pages', guides: 'Guides', glossary: 'Glossary', commanders: 'Commanders', events: 'Events' },
  },
} satisfies Record<Lang, unknown>;
