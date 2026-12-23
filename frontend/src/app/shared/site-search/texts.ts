import { Lang } from '../../core/i18n/i18n';

/** The texts of the site search – loaded with it, not in the dictionaries of the initial bundle (like the glossary) */
export const SEARCH_TEXTS = {
  sk: {
    title: 'Hľadať na webe',
    placeholder: 'Napr. MGE, Attila, rally, kalendár',
    hint: 'Napíš aspoň dva znaky. Šípkami sa pohybuješ vo výsledkoch.',
    loading: 'Načítavam…',
    none: 'Nič sme nenašli.',
    partial: 'Všetko sa nepodarilo načítať, preto sme nič nenašli. Skús to znova o chvíľu.',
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
    partial: 'Všechno se nepodařilo načíst, proto jsme nic nenašli. Zkus to znovu za chvíli.',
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
    partial: 'Not everything could be loaded, so nothing was found. Try again in a moment.',
    found: 'Results: {n}',
    close: 'Close',
    commanderDetail: 'Pairs in our guides',
    groups: { pages: 'Pages', guides: 'Guides', glossary: 'Glossary', commanders: 'Commanders', events: 'Events' },
  },
} satisfies Record<Lang, unknown>;
