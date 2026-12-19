# Plán: jeden web pre ľubovoľné KD a N jazykov

<!-- doc-size: tier C – budget 400 lines / 10k tokens – now 171 lines / ~6k tokens on 2026-12-19 -->

Stav: **návrh, nič z toho nie je v kóde** (19. 12. 2026, v1.71.2). Cieľ: tá istá kódová základňa nasadená ako ďalší Docker stack pre iné KD (kamarát Gethera), s angličtinou a bulharčinou a so zapnutím len vybraných jazykov. kd1035.eu sa nesmie zmeniť (URL, dáta, správanie).

## 1. Odporúčaná architektúra

**Jedna inštancia = jedno KD**: vlastný Docker stack, vlastná SQLite DB, vlastný `.env`, doména a Discord aplikácia. Žiadny stĺpec `kingdom` v modeloch.

| | Jedna inštancia na KD (odporúčané) | Multi-tenant (stĺpec `kingdom`) |
|---|---|---|
| Zmeny v kóde | žiadne v modeloch a dotazoch | FK `kingdom` vo ~35 modeloch, filter v každom view, serializeri, admine, workeri, snapshote |
| Bezpečnosť a súkromie | dáta hráčov oddelené fyzicky, iný `.env` = iný superadmin | jeden chýbajúci filter = únik osobných údajov iného KD; superadmin guard, zálohy a mazanie účtov per KD |
| SEO a prerender | každý build má svoju doménu, texty a jazyky | prerender a nginx by museli rozlišovať doménu → viac buildov aj tak |
| Discord | vlastná aplikácia, bot, webhooky v `.env` | N sád kľúčov v DB, routing interakcií podľa KD |
| Nasadenie | ďalší stack sa aktualizuje `git pull && up --build` | jeden deploy pre všetkých, výpadok = všetci |
| Náklady | 2× RAM/disk (malé – SQLite, ~3 kontajnery) | jeden server, ale ťažká a riskantná migrácia 1035 |

Pri 2–3 kráľovstvách je multi-tenant drahý a nebezpečný bez prínosu. Zmysel by mal až pri desiatkach KD so spoločnou správou – teraz nie.

### Kde čo nastaviť: kombinácia troch vrstiev

1. **`.env` (per stack)** – krátke hodnoty, ktoré tvarujú build, URL a infraštruktúru: číslo KD, jazyky, predvolený jazyk, časové pásmo, doména, tajomstvá. Mení sa zriedka, zmena = `up -d --build`.
2. **Balík inštancie `instances/<id>/` v gite** – dlhé texty a grafika jedného KD (O nás, SEO popis, kľúčové slová, prevádzkovateľ na Ochrane údajov, seed aliancie a vedenia, parametre hrdiny). Dlhé viacjazyčné texty sa do `.env` nehodia a musia byť v prerendrovanom HTML.
3. **DB / admin** – čo vedenie mení za behu bez deployu: aliancia, vedenie, odkazy, eventy, návody, sieň slávy, premenné vyhodnocovania, začiatok KvK.

Prečo nie všetko v DB: stránky sa **prerendrujú pri builde bez API** (`outputMode: static`, API len v prehliadači) – jazyky, URL, hreflang, title a JSON-LD musia byť známe pri builde. Prečo nie všetko v `.env`: dlhé texty v 4 jazykoch, nie sú v gite (bez review, bez testov) a vedenie KD by ich nemohlo meniť.

## 2. Inventár: čo je dnes natvrdo 1035 alebo SK/CZ

(a) = `.env`, (p) = balík inštancie, (b) = DB/admin, (c) = ostáva spoločné.

**Identita a texty**
- „1035“ v značke hlavičky a pätičky (`layout/header/header.html`, `layout/footer/footer.ts`), číslo v hrdinovi (`home/hero/hero.html`), marquee `['Kingdom 1035','CZ','SK',…]` (`home/marquee/marquee.ts`) → (a) `KD_NUMBER`, marquee (p).
- 53× „1035“ a ~25× SK/CZ v `sk.ts` (a obdobne `cs.ts`): SEO úvod, O nás (SEO stránka, „jediné čisto CZ/SK KD“), migrácia, pätička „fanúšikovská stránka hráčov kráľovstva 1035“, Ochrana údajov („Web prevádzkuje Gether, R4…“, úrad na ochranu údajov SK/CZ), Podmienky → generické vety dostanú zástupku `{kd}`, príbeh a prevádzkovateľ idú do (p).
- `index.html` (title, `og:site_name`), `manifest.webmanifest` (name, short_name) → (p)/(a).
- JSON-LD Organization/WebSite `name`, `alternateName` (`core/seo.ts`, `backend/guides/views.py`), `SITE_META` a texty náhľadu kalendára (`guides/views.py`), `| KD 1035` v title (`guide-page.ts`, `not-found.ts`, `guides/views.py`, `kingdom/preview.py`), `og:site_name` (`templates/link_preview.html`) → (p), jeden zdroj pre frontend aj Django.
- Slovník: „Naše je KD 1035“ (`glossary/terms.ts`) → `{kd}`.
- Pätička „Vytvoril Gether v spolupráci s TTakedaSVK“ → (c), otázka nižšie.
- Novinky `changelog/changes.ts` → (c), verzie sú spoločné.

**Grafika** (`tools/background/generate.py`)
- Vlajky SK/CZ na vežiach (`national_flag()`), „1035“ v og-image a Discord banneri, `--seed 1035` → parametre z (p) (číslo, zoznam vlajok – pribudne BG, prípadne žiadne). Výstupy (hero SVG, favicon.svg/.ico, og-image, ikony aplikácie) ako statický prekryv balíka nad `frontend/public/`.
- `img/fun` (vtip z mapy 1035) → (p); `img/examples` (Getherove screenshoty marchov), sieň slávy, ikony → (c).

**Infraštruktúra**
- `SITE_URL` už je (a). nginx: presmerovanie `www.kd1035.eu` natvrdo (`frontend/nginx/default.conf.template`) → všeobecné `www.<host>` → host. Regexy `^/(cz/)?navody…`, `^/(cz/)?kalendar` → generované zo zoznamu prefixov (a).
- Časové pásmo `Europe/Bratislava` (`config/settings.py`, `kingdom/events.py`, `kingdom/discord_time.py`, `core/kingdom-zone.ts`…) → (a) `SITE_TIMEZONE`.
- Discord: meno webhooku „Kingdom 1035“, pätičky správ „KD 1035 · …“ (`accounts/alarms.py`, `reminders.py`, `notices.py`, `newcomers.py`, `hall.py`, `kingdom/discord.py`), Django admin hlavička (`config/urls.py`), iCal `PRODID`, `FEED_NAME`, popis „Kingdom 1035: …“ (`kingdom/views.py`, `ical.py`, `event-dialog.ts`) → `SITE_NAME` / `SITE_SHORT_NAME` z (a)/(p).
- Discord kľúče, webhooky, `DISCORD_ADMIN_IDS` → už (a).
- Interné názvy: `localStorage` `kd1035.*`, cookie `kd1035_forum`, prefix záloh `kd1035_`, iCal UID `@kd1035`, User-Agent bota, názov CSV → (c) **nemeniť** (rozbilo by koncepty, zálohy a `restore_db`; iná doména má aj tak vlastný `localStorage`).

**Dáta a seed**
- Migrácia `kingdom/0002_seed_main_alliance.py`: [CS35] CZ/SK Legends, vedenie s Discord ID, Facebook a Discord pozvánka → nová inštancia ich dostane tiež. Migráciu **nemeniť** (beží na produkcii); nová inštancia ich pri prvom štarte nahradí seedom z (p) (etapa 6).
- `kingdom/initial_events.json` (rotácia eventov 1035) → (p); balík bez neho = prázdny kalendár, alebo kópia 1035 (otázka).
- Pravidlo „vždy len jedna aliancia“ → (c), aliancia sama (b).
- Návody (b) a meta návody v kóde (c) – ale `guides/meta/tips.py` cituje komunitu 1035 (Smrťák, fórum KD 1035, „Gether, R4 KD 1035“) a `events.py` KvK formát 1035 → takéto návody označiť ako návody inštancie kd1035 (zoznam v (p)).
- Odpočet KvK `KVK_START` v `home/hero/kvk-countdown.ts` → (b): brať najbližší event typu KvK z kalendára (kamarát ho nastaví sám, bez deployu).
- Prihláška na KvK: sumy € + orientačné Kč → Kč len pre `cs` (jazyk, nie KD); BG platí eurom (od 1. 1. 2026) → (c).
- Kalkulačka migrácie, slovník, vyhodnocovanie (premenné v DB), priestupky, fórum, sieň slávy → (c), nastavenia (b).

**Jazyk SK/CZ v kóde**
- `Lang = 'sk' | 'cs'`, `DICTS`, `LOCALES`, `PREFIX`, `parseUrl()` (`core/i18n/i18n.ts`), `routes` s `cz` (`app.routes.ts`, `app.routes.server.ts`), 25× `=== 'cs'` v ~20 súboroch.
- Slovníky mimo `sk.ts`/`cs.ts` s tvarom `{sk, cs}`: `glossary/terms.ts`, `evaluation/texts.ts` (48 kB), `players/texts.ts`, `violations/texts.ts`, `calendar/admin/notes-texts.ts`, `shared/site-search/texts.ts`, `changelog/changes.ts`, `guides/crystal-tech/texts.ts`.
- Vlastné plurálky (SK/CZ 3 tvary) v ~10 súboroch (`reminders/format.ts`, `kvk-countdown.ts`, `forum-page.ts`…).
- DB polia `_sk`/`_cs`: `Guide.title/html` (+ `excerpt` v serializéri), `Officer.title/focus`, `KingdomEvent.name`, `EventVariant.name/max_reward`, `HallEntry.note`, `HallArchiveEntry.note`; `Player.lang` (choices sk/cs, jazyk správ bota).
- Django: `LANGUAGE_CODE='sk'`, `STATIC_PAGES` + sitemap s hreflang sk/cs/x-default, `guide_page`, `link_preview`, `og:locale`, `inLanguage: ['sk','cs']` (`guides/views.py`); meta návody `t(sk, cs)` (`guides/meta/render.py`, ~250 kB textu).

## 3. Konfigurácia inštancie

Nové premenné v `.env` (a `.env.example`); **predvolené hodnoty = dnešné správanie 1035**, takže produkčný `.env` netreba hneď meniť:

| Premenná | 1035 | Kamarát (príklad) | Kto ju číta |
|---|---|---|---|
| `KD_INSTANCE` | `kd1035` | `kd2xxx` | build (balík), backend (balík cez volume) |
| `KD_NUMBER` | `1035` | `2xxx` | build, backend |
| `SITE_LANGS` | `sk,cs` | `bg,en` | build (routes, prerender), backend (sitemap, admin, API) |
| `SITE_DEFAULT_LANG` | `sk` | `bg` | koreň URL, x-default, jazyk kanálových správ bota |
| `SITE_TIMEZONE` | `Europe/Bratislava` | `Europe/Sofia` | build (`KINGDOM_ZONE`), backend |
| `COMPOSE_PROJECT_NAME` | `kd_1035` | `kd_2xxx` | Docker – **povinné**, inak dva stacky zdieľajú volume `db_data` |
| `WEB_PORT` | `9005` | `9006` | už existuje |
| `SITE_URL`, `DISCORD_*`, `DJANGO_*`, `BACKUP_*` | – | vlastné | už existujú |

Balík `instances/<id>/`:
- `site.json` – `siteName` („Kingdom 1035“), `shortName` („KD 1035“), marquee, SEO title/description/keywords a texty JSON-LD po jazykoch, prevádzkovateľ a úrad na ochranu údajov, zoznam návodov len pre túto inštanciu.
- `texts/<lang>.json` – čiastočný prekryv slovníka (O nás, hero podnadpis, migrácia…), test stráži, že kľúče existujú v `Dict`.
- `art.json` – číslo, vlajky na vežiach, seed generátora; `public/` – vygenerované obrázky a manifest.
- `seed.json` – aliancia, vedenie (bez osobných údajov okrem verejných Discord ID, ktoré vedenie samo zverejňuje), odkazy; `initial_events.json`.

Frontend ho dostane pri builde (`build.additional_contexts` v compose + skript, ktorý vygeneruje `instance.generated.ts` a prekryje `public/`), backend za behu (read-only volume `./instances/${KD_INSTANCE}` → `/app/instance`). `kd1035` je prvý balík – presne dnešné texty.

**Prepínače funkcií** (`SITE_FEATURES`) zatiaľ nie: všetko je pre kamaráta zapnuté, sekcie bez dát sa už dnes skryjú. Pridať, až keď o to požiada.

## 4. i18n pre N jazykov (SK, CZ, EN, BG)

**Register jazykov** (`core/i18n/langs.ts`, jediné miesto): kód (`sk`, `cs`, `en`, `bg`), URL segment, locale (`sk-SK`, `cs-CZ`, `en-GB`, `bg-BG`), hreflang, `og:locale`, názov a vlajka v prepínači. `Lang` je union podporovaných kódov, povolené = `SITE_LANGS`.

**URL:** predvolený jazyk v koreni, ostatné pod prefixom. Segment je kód jazyka, výnimka **`cs` → `/cz`** (dnešné URL ostanú). Pre 1035: `/`, `/cz/…`, neskôr `/en/…`. Pre kamaráta napr. `/` (BG) a `/en/…`. Ak by predvolený nebol `sk`, slovenčina by išla pod `/sk`. Slugy ostávajú slovenské vo všetkých jazykoch (`/en/navody/vybava`) – preklad slugov je samostatná neskoršia etapa (routes, `parseUrl`, nginx, Django `guide_page`, sitemap, presmerovania).

**Routes a prerender:** `routes` sa poskladajú z povolených jazykov (`{path: 'en', children: [...pages(), 404]}` pre každý neprefixovaný), `app.routes.server.ts` tiež → prerendrujú sa len povolené jazyky. `STATIC_PAGES`, sitemap, hreflang (`Seo`, `guide_page`, sitemap, link preview) idú cez ten istý zoznam; `x-default` = predvolený jazyk. `preferred()` a presmerovanie na zapamätaný jazyk len medzi povolenými.

**Slovníky a rozpočet bundlu (kľúčové):** dnes `i18n.ts` importuje staticky `sk.ts` (77 kB) aj `cs.ts` (74 kB) → oba sú v úvodnom bundli (619 / 620 kB). Ďalšie dva jazyky staticky = ~+120 kB minifikované, rozpočet padne. Riešenie:
- slovníky sa načítavajú **lenivo** (`import('./en')`), `provideAppInitializer` počká na slovník jazyka z URL pred prvým renderom (aj pri prerendri), prepnutie jazyka (navigácia) počká na druhý; do prerendrovaného HTML `modulepreload` slovníka danej stránky.
- úvodný bundle tým **klesne** o jeden slovník (~50–60 kB) – oplatí sa aj pre 1035 bez ďalších jazykov, preto je to etapa 1.
- `Dict = typeof sk` ostáva zdrojom štruktúry, `en.ts`, `bg.ts` majú typ `Dict`; test rovnakých kľúčov pre všetky jazyky.
- Zástupky `{kd}`, `{site}` doplní `I18n` pri načítaní (nie v šablónach).

**Výnimky mimo `sk.ts`/`cs.ts`** (sú v lenivých chunkoch, rozpočet nezaťažia): tvar `{sk, cs}` → `Record<Lang, …>` s ďalšími kľúčmi `en`, `bg` (`terms.ts`, `evaluation/texts.ts`, `players/texts.ts`, `violations/texts.ts`, `notes-texts.ts`, `site-search/texts.ts`, `crystal-tech/texts.ts`). Novinky: nové bloky vo všetkých 4 jazykoch, staršie bloky bez `en`/`bg` sa v týchto jazykoch nezobrazia.

**Kód:** 25× `lang === 'cs'` → helper `pick(item, 'name', lang)` s poradím fallbacku *jazyk → predvolený jazyk inštancie → prvé neprázdne*. Plurálky → jeden helper nad `Intl.PluralRules` (SK/CZ 3 tvary, EN/BG 2). Dátumy a čísla už idú cez `locale`.

**DB:** pridať stĺpce `_en`, `_bg` ku všetkým `_sk/_cs` poliam **vo všetkých inštanciách** (rovnaké migrácie všade; stĺpce podľa `.env` by rozdelili migrácie). Všetky `blank=True` s `db_default=''` (rollback na starý kód potom vie zapisovať), povinný je len stĺpec predvoleného jazyka (`clean()`). Admin a editor eventov na webe ukážu len povolené jazyky. API posiela polia povolených jazykov. `Player.lang` choices = podporované, default = predvolený jazyk. Nie `django-modeltranslation` ani JSONField – stĺpce podľa nastavení by rozdelili migrácie a JSON by vyžadoval presun existujúcich dát.

**Meta návody** (`guides/meta`, ~250 kB SK+CZ): `t(sk, cs, en=None, bg=None)`, `text()` s fallbackom na predvolený jazyk a potom angličtinu. Návrh: angličtinu dopísať jednorazovo (Claude), mesačný `kd-meta-update` potom píše SK+CZ+EN; BG zatiaľ fallback na EN s poznámkou „návod je v angličtine“. Návody inštancie 1035 (tipy komunity) sa v inej inštancii nesynchronizujú.

**Discord bot:** texty správ v `accounts/*.py` (`{'sk':…, 'cs':…}`) → kľúče pre 4 jazyky s fallbackom, pätička a meno webhooku zo `SITE_SHORT_NAME`/`siteName`. Osobné správy v `Player.lang`, kanálové v predvolenom jazyku.

**Django admin:** popisy polí sú po slovensky. V 1. fáze ostanú (každodenná správa ide cez web, ten bude preložený); preklad cez `gettext_lazy` len ak kamarát chce (otázka).

## 5. Migrácia produkcie kd1035.eu (bez straty dát, bez zmeny URL)

1. Všetky predvolené hodnoty v kóde = dnešný stav; produkčný `.env` funguje bez zmeny. Nové premenné Gether doplní neskôr len pre prehľadnosť.
2. Migrácie iba **aditívne** (nové stĺpce s `db_default=''`, `blank=True` na existujúcich); žiadny presun ani premenovanie dát. Pred nasadením `backup_db` (`-u app`).
3. URL: `sk` v koreni, `cs` pod `/cz`, slugy bez zmeny; prípadná angličtina pre 1035 pribudne len ako nové `/en/…` URL (sitemap a hreflang sa rozšíria).
4. **Overenie identity:** pred a po refaktore postaviť produkčný build pre balík `kd1035` a porovnať všetky prerendrované HTML (bez hashov súborov) – SK a CZ stránky sa nesmú líšiť. Rovnako `sitemap.xml`, `guide_page` a link preview z Django testov. Potom `tools/e2e/run.sh --prod` a po nasadení Live smoke.
5. Interné kľúče (`kd1035.*`, cookie fóra, prefix záloh) ostanú – nikto nestratí koncepty ani prihlásenie.
6. Rollback = predošlý tag + `up -d --build`; starý kód beží aj nad novou schémou.

**Nový stack pre kamaráta:** vlastný adresár (clone) s vlastným `COMPOSE_PROJECT_NAME`, `WEB_PORT`, `.env` (vlastný `DJANGO_SECRET_KEY`, heslo, Discord aplikácia s jeho redirect URI a interactions URL), `BACKUP_PATH`, blok v Caddy pre jeho doménu. Prvý štart: migrácie → `sync_meta_guides` → nový príkaz `init_instance` (zmaže 1035 seed z migrácie 0002, ak inštancia nie je `kd1035`, a nahrá `seed.json` + `initial_events.json` z balíka). Aktualizácia oboch stackov rovnakým tagom; skript `tools/deploy-all.sh` neskôr.

## 6. Etapy a odhad

| # | Etapa | Náročnosť | Pozn. |
|---|---|---|---|
| 1 | Register jazykov, lenivé slovníky, `pick()`, plurálky; žiadna zmena pre hráča | M (~1 deň) | uvoľní ~50 kB rozpočtu, prínos aj bez multi-KD |
| 2 | Konfigurácia inštancie: `.env` + build args, balík `instances/kd1035`, zástupky `{kd}`, Django/Discord/iCal mená, časové pásmo, nginx `www` a regexy; test identity HTML | M (~2 dni) | |
| 3 | DB stĺpce `_en/_bg`, fallback, serializéry, admin, editor eventov, `Player.lang` | M (~1–2 dni) | migrácie cez `kd-migration` |
| 4 | Preklad EN celého webu (~200 kB textov vrátane výnimiek) a BG | L (~2 dni + kontrola) | BG skontroluje rodený hovoriaci (kamarát) |
| 5 | Grafika: parametre generátora (číslo, vlajky vrátane BG), balík kamaráta | S (~½ dňa) | |
| 6 | `init_instance`, `seed.json`, eventy z balíka, KvK odpočet z kalendára | S–M (~1 deň) | |
| 7 | Nasadenie stacku kamaráta (server, Caddy, Discord app, `.env`) | S | robí Gether s kamarátom |
| 8 | CI: build oboch balíkov, e2e aj pre prefixový jazyk; pravidlá v CLAUDE.md a skilloch (`kd-release`, `kd-meta-update`, „každý text vo všetkých jazykoch“) | S (~½ dňa) | |
| 9 | Voliteľne: EN meta návodov (~250 kB), preklad slugov, admin v EN | L–XL | podľa odpovedí |

Spolu bez etapy 9 zhruba **8–10 dní práce** v konverzácii. Etapy 1–3 sa dajú nasadiť na 1035 postupne bez viditeľnej zmeny (verziu nemenia, alebo PATCH pri výkone); MINOR až s prvým novým jazykom na webe.

## 7. Riziká

- **Rozpočet úvodného bundlu 619 / 620 kB:** bez etapy 1 sa nedá pridať ani jeden jazyk ani riadok konfigurácie. Lenivé slovníky musia ísť prvé; potom strážiť, aby balík inštancie a register neniesli veľké texty (O nás a SEO iba v slovníku jazyka).
- **Hydratácia a blikanie:** slovník sa načíta asynchrónne – bez `modulepreload` a čakania v initializeri by text pri hydratácii preblikol alebo sa rozišiel s prerendrom.
- **Zdieľané volumes:** dva clony v adresároch s rovnakým menom bez `COMPOSE_PROJECT_NAME` = jedna databáza pre dve KD. Kontrola v `entrypoint.sh` (DB si pamätá `KD_INSTANCE`, iný = odmietne štart).
- **Seed 1035 v novej inštancii** (aliancia, Discord ID vedenia) – bez `init_instance` by sa kamarátovi ukázalo vedenie 1035.
- **Trvalé náklady:** každý nový text, Novinka a mesačná meta aktualizácia v 4 jazykoch → viac tokenov a času na každú úlohu. Bulharčinu Claude nevie overiť ako rodený hovoriaci.
- **Jeden kód, dve produkcie:** chyba v `main` zasiahne obe; kamarát závisí od Getherových releasov. Nasadzovať kamaráta s oneskorením (tag).
- **Ochrana údajov:** u kamaráta je prevádzkovateľom on (alebo Gether ako hosting?) – stránka musí sedieť s realitou, BG úrad (Комисия за защита на личните данни).
- **Snapshot DB v gite** je len pre 1035; inštancia kamaráta nemá dev snapshot (alebo vlastný mimo verejného repa).
- **Verejné repo:** balík kamaráta (texty, Discord ID vedenia) bude verejný – len to, čo je aj tak na jeho webe.

## 8. Otvorené otázky pre Gethera

1. Súhlasíš s „jedna inštancia = jedno KD“ (bez multi-tenantu) a s trojicou `.env` + balík v gite + DB?
2. Má aj kd1035.eu dostať angličtinu (`/en`), alebo len inštancia kamaráta?
3. Kamarát: predvolený jazyk v koreni BG, angličtina pod `/en`? Stačia mu slovenské slugy (`/en/navody`), alebo chce anglické URL (etapa 9)?
4. Meta návody (commanderi, výbava, eventy): stačí angličtina a BG s fallbackom na EN, alebo celé v bulharčine?
5. Kto bude prevádzkovateľ a superadmin u kamaráta (on cez vlastný Discord, Gether len hosting)? Beží na tvojom serveri?
6. Ostane v pätičke „Vytvoril Gether v spolupráci s TTakedaSVK“ aj u kamaráta?
7. Má kamarát dostať rotáciu eventov 1035 ako štart, alebo prázdny kalendár?
8. Odpočet KvK brať z kalendára (event KvK) namiesto konštanty v kóde – OK aj pre 1035?
9. Má mať kamarát všetky funkcie (vyhodnocovanie, priestupky, fórum, sieň slávy), alebo chceš prepínače funkcií?
10. Django admin po anglicky pre kamaráta – treba, alebo stačí správa cez web?
