import type { Lang } from './langs';
import type { Dict } from './sk';

type Partially<T> = T extends (infer _)[] | ((...args: never[]) => unknown) | string
  ? T
  : { [K in keyof T]?: Partially<T[K]> };

/**
 * SK and CZ for a kingdom that is not Czech-Slovak. sk.ts and cs.ts say "the only CZ/SK kingdom" (home, O nás, SEO) –
 * true of KD 1035 only, whose pack has `"community": "czsk"`. Every other pack gets these texts over them
 * (scripts/instance.mjs → core/instance.ts, merged in I18n); en.ts is general already. A new sentence in sk.ts or cs.ts
 * about Slovaks and Czechs needs its general version here – i18n.spec.ts finds a forgotten one.
 */
export const GENERAL: Partial<Record<Lang, Partially<Dict>>> = {
  sk: {
    seo: {
      home: {
        title: 'KD {kd} · Kráľovstvo {kd} v Rise of Kingdoms',
        description: 'Kingdom {kd} v Rise of Kingdoms – KvK ako jeden tím, komunita na Discorde a pomoc nováčikom.',
      },
      about: {
        title: 'O nás · Kingdom {kd} v Rise of Kingdoms',
        description: 'Kto sme, ako hráme v Kingdom {kd} v Rise of Kingdoms a ako sa k nám pridať.',
      },
      calendar: {
        title: 'Kalendár eventov · Rise of Kingdoms KD {kd}',
        description: 'Všetky eventy kráľovstva KD {kd} v Rise of Kingdoms na jednom mieste – v tvojom čase aj v hernom čase UTC.',
      },
      terms: {
        description:
          'Podmienky používania neoficiálnej fanúšikovskej stránky kráľovstva KD {kd} v Rise of Kingdoms. Web nie je prepojený so spoločnosťou Lilith Games.',
      },
      privacy: {
        description:
          'Aké údaje ukladá fanúšikovská stránka kráľovstva KD {kd} v Rise of Kingdoms po prihlásení cez Discord, kto ich vidí a ako ich zmažeš.',
      },
      changelog: { description: 'Čo pribudlo a čo sme zlepšili na webe kráľovstva KD {kd} v Rise of Kingdoms.' },
      glossary: {
        description:
          'Čo znamená KvK, MGE, KP, DKP, rally či garrison? Skratky a pojmy z Rise of Kingdoms od hráčov kráľovstva KD {kd}.',
      },
      guideHub: {
        title: 'Návody pre Rise of Kingdoms · KD {kd}',
        description:
          'Návody na commanderov, výbavu a eventy v Rise of Kingdoms od hráčov kráľovstva KD {kd} – všetko na jednom mieste.',
      },
    },
    hero: { tagline: 'Jedno kráľovstvo, jeden tím.' },
    intro: {
      title: 'Jedno kráľovstvo. Jeden tím.',
      lead: 'KD {kd} je kráľovstvo v Rise of Kingdoms, kde hrajú spolu hráči z rôznych krajín.',
      pillars: [
        { title: 'Jasná komunikácia', text: 'Na mape aj na Discorde si rozumieme.' },
        { title: 'Spoločné plánovanie', text: 'Rally aj eventy v čase, ktorý tímu vyhovuje.' },
        { title: 'Pomoc nováčikom', text: 'Poradíme s commandermi, výbavou aj eventmi.' },
      ],
    },
    guides: {
      categories: {
        commanderi: { description: 'Najlepšie páry commanderov a talenty v Rise of Kingdoms – návody od hráčov KD {kd}.' },
        eventy: { description: 'Ako hrať eventy v Rise of Kingdoms naplno – tipy a návody od hráčov KD {kd}.' },
        tipy: { description: 'Tipy a triky do Rise of Kingdoms, ktoré šetria speedupy a suroviny – od hráčov KD {kd}.' },
      },
    },
    aboutPage: {
      title: 'Kingdom {kd} v Rise of Kingdoms',
      intro:
        'Kingdom {kd} je kráľovstvo v Rise of Kingdoms, kde hráči z rôznych krajín hrajú ako jeden tím. Ak hľadáš KD s jednou hlavnou alianciou, plánom na KvK a komunitou na Discorde, si na správnom mieste.',
      sections: [
        {
          title: 'Jedno kráľovstvo, jeden tím',
          paragraphs: [
            'V Rise of Kingdoms sú stovky kráľovstiev. V KD {kd} hráme spolu – jedna hlavná aliancia, jedno vedenie a spoločný cieľ.',
            'Či si v hre nový, alebo hľadáš nové kráľovstvo ako skúsený hráč, spoznaj nás na Discorde.',
          ],
          list: [],
        },
        {
          title: 'Prečo hrať s nami',
          paragraphs: [],
          list: [
            'Rýchla koordinácia v KvK – keď ide o sekundy, každý pozná plán.',
            'Plány vopred – KvK a eventy oznamujeme na Discorde.',
            'Komunita na Discorde – rady, oznamy a pokec mimo hry.',
            'Pomoc pre nových hráčov – kombinácie commanderov, výbava aj eventy.',
            'Tento web – kalendár eventov, pripomienky na Discorde a návody na jednom mieste.',
          ],
        },
        {
          title: 'Ako to u nás funguje',
          paragraphs: [
            'Kráľovstvo má jednu hlavnú alianciu. Vedie ju vodca spolu so svojimi R4. Dôležité informácie, plány na KvK a eventy zdieľame na Discorde, aby mal každý prehľad aj vtedy, keď práve nie je v hre.',
          ],
          list: [],
        },
      ],
    },
  },
  cs: {
    seo: {
      home: {
        title: 'KD {kd} · Království {kd} v Rise of Kingdoms',
        description: 'Kingdom {kd} v Rise of Kingdoms – KvK jako jeden tým, komunita na Discordu a pomoc nováčkům.',
      },
      about: {
        title: 'O nás · Kingdom {kd} v Rise of Kingdoms',
        description: 'Kdo jsme, jak hrajeme v Kingdom {kd} v Rise of Kingdoms a jak se k nám přidat.',
      },
      calendar: {
        title: 'Kalendář eventů · Rise of Kingdoms KD {kd}',
        description: 'Všechny eventy království KD {kd} v Rise of Kingdoms na jednom místě – ve tvém čase i v herním čase UTC.',
      },
      terms: {
        description:
          'Podmínky užívání neoficiální fanouškovské stránky království KD {kd} v Rise of Kingdoms. Web není propojen se společností Lilith Games.',
      },
      privacy: {
        description:
          'Jaké údaje ukládá fanouškovská stránka království KD {kd} v Rise of Kingdoms po přihlášení přes Discord, kdo je vidí a jak je smažeš.',
      },
      changelog: { description: 'Co přibylo a co jsme vylepšili na webu království KD {kd} v Rise of Kingdoms.' },
      glossary: {
        description:
          'Co znamená KvK, MGE, KP, DKP, rally nebo garrison? Zkratky a pojmy z Rise of Kingdoms od hráčů království KD {kd}.',
      },
      guideHub: {
        title: 'Návody pro Rise of Kingdoms · KD {kd}',
        description:
          'Návody na commandery, výbavu a eventy v Rise of Kingdoms od hráčů království KD {kd} – vše na jednom místě.',
      },
    },
    hero: { tagline: 'Jedno království, jeden tým.' },
    intro: {
      title: 'Jedno království. Jeden tým.',
      lead: 'KD {kd} je království v Rise of Kingdoms, kde spolu hrají hráči z různých zemí.',
      pillars: [
        { title: 'Jasná komunikace', text: 'Na mapě i na Discordu si rozumíme.' },
        { title: 'Společné plánování', text: 'Rally i eventy v čase, který týmu vyhovuje.' },
        { title: 'Pomoc nováčkům', text: 'Poradíme s commandery, výbavou i eventy.' },
      ],
    },
    guides: {
      categories: {
        commanderi: { description: 'Nejlepší páry commanderů a talenty v Rise of Kingdoms – návody od hráčů KD {kd}.' },
        eventy: { description: 'Jak hrát eventy v Rise of Kingdoms naplno – tipy a návody od hráčů KD {kd}.' },
        tipy: { description: 'Tipy a triky do Rise of Kingdoms, které šetří speedupy a suroviny – od hráčů KD {kd}.' },
      },
    },
    aboutPage: {
      title: 'Kingdom {kd} v Rise of Kingdoms',
      intro:
        'Kingdom {kd} je království v Rise of Kingdoms, kde hráči z různých zemí hrají jako jeden tým. Pokud hledáš KD s jednou hlavní aliancí, plánem na KvK a komunitou na Discordu, jsi na správném místě.',
      sections: [
        {
          title: 'Jedno království, jeden tým',
          paragraphs: [
            'V Rise of Kingdoms jsou stovky království. V KD {kd} hrajeme spolu – jedna hlavní aliance, jedno vedení a společný cíl.',
            'Ať jsi ve hře nový, nebo hledáš nové království jako zkušený hráč, poznej nás na Discordu.',
          ],
          list: [],
        },
        {
          title: 'Proč hrát s námi',
          paragraphs: [],
          list: [
            'Rychlá koordinace v KvK – když jde o vteřiny, každý zná plán.',
            'Plány předem – KvK a eventy oznamujeme na Discordu.',
            'Komunita na Discordu – rady, oznámení i pokec mimo hru.',
            'Pomoc pro nové hráče – kombinace commanderů, výbava i eventy.',
            'Tento web – kalendář eventů, připomínky na Discordu a návody na jednom místě.',
          ],
        },
        {
          title: 'Jak to u nás funguje',
          paragraphs: [
            'Království má jednu hlavní alianci. Vede ji vůdce spolu se svými R4. Důležité informace, plány na KvK a eventy sdílíme na Discordu, aby měl každý přehled i tehdy, když zrovna není ve hře.',
          ],
          list: [],
        },
      ],
    },
  },
};
