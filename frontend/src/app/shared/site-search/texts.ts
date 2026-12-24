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
    /** also searched: what players call the sections of the pages */
    sections: {
      migration: 'presťahovanie prestup pasy passport pages kalkulačka',
      alliance: 'vedenie kontakt vodca leader R4 R5',
      community: 'discord facebook pozvánka odkaz pridať sa',
      skins: 'zenith of power skin mesta téma city theme kalkulačka comparator',
      heads: 'sochy zlaté hlavy sculptures 5511 5555 690 kalkulačka skillov',
      materials: 'koža železná ruda eben kosti leather iron ore ebony truhly crafting výroba výbavy kováč',
      armaments: 'armamenty formácia bonusy útok obrana zdravie all damage inscriptions porovnanie',
      ap: 'akčné body action points flašky potiony barbari pevnosti forty rally',
    },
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
    /** also searched: what players call the sections of the pages */
    sections: {
      migration: 'přestěhování přestup pasy passport pages kalkulačka',
      alliance: 'vedení kontakt vůdce leader R4 R5',
      community: 'discord facebook pozvánka odkaz přidat se',
      skins: 'zenith of power skin města téma city theme kalkulačka comparator',
      heads: 'sochy zlaté hlavy sculptures 5511 5555 690 kalkulačka skillů',
      materials: 'kůže železná ruda eben kosti leather iron ore ebony truhly crafting výroba výbavy kovář',
      armaments: 'armamenty formace bonusy útok obrana zdraví all damage inscriptions porovnání',
      ap: 'akční body action points flašky potiony barbaři pevnosti forty rally',
    },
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
    /** also searched: what players call the sections of the pages */
    sections: {
      migration: 'migrate moving transfer passport pages calculator',
      alliance: 'leadership contact leader officers R4 R5',
      community: 'discord facebook invite link join us',
      skins: 'zenith of power skin city theme calculator comparator',
      heads: 'sculptures gold heads 5511 5555 690 skill calculator',
      materials: 'leather iron ore ebony animal bone choice chests crafting equipment blacksmith mats',
      armaments: 'armaments formation bonuses attack defense health all damage inscriptions compare',
      ap: 'action points potions barbarian forts fort rally',
    },
    groups: { pages: 'Pages', guides: 'Guides', glossary: 'Glossary', commanders: 'Commanders', events: 'Events' },
  },
} satisfies Record<Lang, unknown>;
