# Plán: jeden web pre ľubovoľné KD a viac jazykov

<!-- doc-size: tier C – budget 400 lines / 10k tokens – now 172 lines / ~5.5k tokens on 2026-12-19 -->

Stav: **schválený plán, nič z toho nie je v kóde** (19. 12. 2026, v1.71.2). Cieľ: tá istá kódová základňa nasadená ako ďalší Docker stack pre iné KD (kamarát Gethera) v angličtine. Ktoré jazyky stack ukazuje, sa nastavuje per inštancia. kd1035.eu sa nesmie zmeniť (URL, dáta, správanie).

## 0. Rozhodnutia Gethera (19. 12. 2026)

1. **Jedna inštancia = jedno KD**, nastavenia v troch vrstvách: `.env`, balík inštancie v gite, DB.
2. kd1035.eu ostáva **len SK + CZ**, angličtinu nedostane.
3. Nové KD: **len angličtina**. Bulharčinu zatiaľ neriešime, možno časom (návrh N jazykov ju umožní bez prestavby).
4. Meta návody (commanderi, výbava, eventy, tipy) **celé aj v EN**, ako sú dnes v SK/CZ.
5. Server, Docker, prevádzku a Ochranu údajov rieši **Gether** – oba stacky na jeho serveri.
6. Pätička všade len „Vytvoril Gether · 2026“ (na 1035 zmenené hneď, 19. 12. 2026).
7. Nové KD dostane **tie isté eventy** ako 1035.
8. Odpočet KvK **nie** z kalendára – ostáva dátum, len per inštancia.
9. Superadmin oboch webov je Gether, spravuje všetko sám. Všetky funkcie zapnuté, žiadne prepínače funkcií.
10. Django admin ostáva po slovensky.

Rozhodnuté Claudom (bypass, Gether skontroluje): adresy ostávajú slovenské aj na anglickom webe (`/navody`, `/kalendar`) – najjednoduchšie, preklad slugov je voliteľná neskoršia etapa. Nové KD má vlastnú Discord aplikáciu (tlačidlo Schváliť potrebuje vlastnú interactions URL). Vlajky na vežiach hradu nového KD: červené praporce, kým Gether nepovie inak.

## Stav (19. 12. 2026): postavené, KD 2492 pripravené na nasadenie

Oproti plánu nižšie (sekcia 3) je jednoduchšie: **v `.env` je len `KD_INSTANCE`** (+ `COMPOSE_PROJECT_NAME`, `WEB_PORT`, doména a tajomstvá). Všetko o KD – číslo, jazyky, predvolený jazyk, časové pásmo, začiatok KvK, názvy, marquee, SEO texty servera, grafika a seed – je v balíku `instances/<id>/site.json` (+ `public/`, `discord/`).
- **Frontend:** `frontend/scripts/instance.mjs <balík>` zapíše `core/instance.ts`, `index.html`, manifest a skopíruje `public/` balíka (Docker build podľa `KD_INSTANCE`; súbory 1035 sú v gite, CI ich kontroluje `--check` a buildí aj KD 2492). Slovník sa načíta len pre jazyk stránky (úvodný bundle 619 → 562 kB), `{kd}` v `en.ts` doplní číslo KD, texty z DB cez `pick()` (jazyk → predvolený → sk → cs → en).
- **Backend:** `config/site.py` (číta ten istý `site.json`, `INSTANCES_DIR=/instances` v compose) – sitemap, stránky a náhľady návodov a eventov, iCal, správy bota (EN texty), jazyk pri prihlásení, `Player.lang`. Kanál Discordu hovorí predvoleným jazykom KD.
- **Vzhľad** (22. 12. 2026): `design` v `site.json` = predvolený dizajn, superadmin ho mení na `/dizajn` (`docs/dizajny.md`).
- **Čo je len 1035, ostáva v 1035** (Gether 22. 12. 2026): nový web začína všeobecne – návody, kalendár, prázdna databáza.
  - Texty: `sk.ts`, `cs.ts` a `en.ts` platia pre každé KD (stráži `i18n.spec.ts`). Vety o jedinom CZ/SK kráľovstve, SEO, O nás a prevádzkovateľ sú v `instances/kd1035/texts.json`; `instance.mjs` z neho zapíše `core/i18n/pack/<jazyk>.ts` (položku zoznamu prepíše aj index: `"sections": {"0": {"text": "…"}}`, neznámy kľúč zhodí build). Po zmene spusti `node scripts/instance.mjs ../instances/kd1035` vo `frontend/`.
  - Obrázky: `ownFiles` v `instances/kd1035/site.json` (hrad s vlajkami, og-image, vtip, náhľad dizajnu dusk) sa z iného webu zmažú, neutrálne sú v `instances/_general/public`, balík môže mať vlastné. Vtip na úvode (`joke`) má len 1035.
  - Návody: `PerKingdom(home, other)` v `guides/meta` = iný text alebo obrázok na 1035 a inde.
  - Novinky: `launched` v `site.json` = deň spustenia; web ukáže len to, čo vyšlo po ňom a má riadky v jeho jazyku, dovtedy odkaz v pätičke, hľadaní a sitemap chýba.
  - Názvy podľa `id` balíka: `localStorage` (`storageKey()`), cookie fóra, prefix záloh, User-Agent bota.
  - Nový balík: `tools/new-kd.sh <číslo> <jazyky>` (README → Ďalšie kráľovstvo).
- **DB:** stĺpce `_en` (návody, eventy, typy eventov, vedenie; migrácie len pridávajú), `_sk` ostáva povinný. Meta návody sa ukladajú v EN len na anglickom webe. `Alliance.tag` môže byť prázdny (Looney Tunes ešte nemá tag – karta ukáže meno, zástava iniciály).
- **Prvý štart iného KD:** `manage.py init_instance` (entrypoint) zmaže seed 1035 z migrácie 0002 – aj keď balík nemá `seed` –, založí alianciu, vedenie a odkazy zo `seed` a preloží predvolený text eventov do jazyka KD.
- **Grafika:** `generate.py --instance instances/kd2492` (číslo, praporce namiesto vlajok SK/CZ, tagline); v balíku len súbory odlišné od 1035.
- **Ostáva od Gethera:** tag aliancie, vedenie (mená, funkcie, Discord ID), odkazy (Discord, Facebook), dátum KvK (`kvkStart` v `site.json`), Discord aplikácia a webhooky pre kd2492.eu, DNS + Caddy, `.env` (README → Ďalšie kráľovstvo).
- **Vedome nedotiahnuté:** admin je po slovensky; Sieň slávy zapisuje dôvody len SK/CZ (na webe sa nezobrazujú); video „Smrťák: RoK…“ ostáva ako zdroj návodu.

## 1. Architektúra

**Jedna inštancia = jedno KD**: vlastný Docker stack, vlastná SQLite DB, vlastný `.env`, doména a Discord aplikácia. Žiadny stĺpec `kingdom` v modeloch.

| | Jedna inštancia na KD (zvolené) | Multi-tenant (stĺpec `kingdom`) |
|---|---|---|
| Zmeny v kóde | žiadne v modeloch a dotazoch | FK `kingdom` vo ~35 modeloch, filter v každom view, serializéri, admine, workeri, snapshote |
| Súkromie | dáta hráčov oddelené fyzicky | jeden chýbajúci filter = únik osobných údajov iného KD |
| SEO a prerender | každý build má svoju doménu, texty a jazyky | prerender a nginx by aj tak potrebovali build per doména |
| Discord | vlastná aplikácia a webhooky v `.env` | N sád kľúčov v DB, routing interakcií podľa KD |
| Nasadenie | `git pull && up --build` per stack | jeden deploy, výpadok = všetci |

### Kde čo nastaviť

1. **`.env` (per stack)** – krátke hodnoty, ktoré tvarujú build, URL a infraštruktúru (číslo KD, jazyky, časové pásmo, začiatok KvK, doména, tajomstvá). Zmena = `up -d --build`.
2. **Balík inštancie `instances/<id>/` v gite** – dlhé texty a grafika jedného KD (O nás, SEO, kľúčové slová, seed aliancie a vedenia, parametre hradu). Musia byť v prerendrovanom HTML a prejsť review.
3. **DB / admin** – čo sa mení za behu: aliancia, vedenie, odkazy, eventy, návody, sieň slávy, premenné vyhodnocovania.

Prečo nie všetko v DB: stránky sa **prerendrujú pri builde bez API** – jazyky, URL, hreflang, title a JSON-LD musia byť známe pri builde. Prečo nie všetko v `.env`: dlhé texty nemajú v `.env` review ani testy.

## 2. Inventár: čo je dnes natvrdo 1035 alebo SK/CZ

(a) = `.env`, (p) = balík inštancie, (b) = DB/admin, (c) = ostáva spoločné.

**Identita a texty**
- „1035“ v značke hlavičky a pätičky (`layout/header/header.html`, `layout/footer/footer.ts`), číslo v hrdinovi (`home/hero/hero.html`), marquee `['Kingdom 1035','CZ','SK',…]` (`home/marquee/marquee.ts`) → (a) `KD_NUMBER`, marquee (p).
- 53× „1035“ a ~25× SK/CZ v `sk.ts` (obdobne `cs.ts`): SEO úvod, O nás (SEO stránka, „jediné čisto CZ/SK KD“), migrácia, pätička „fanúšikovská stránka hráčov kráľovstva 1035“, Ochrana údajov („Web prevádzkuje Gether, R4…“), Podmienky → generické vety dostanú zástupku `{kd}`, príbeh KD a rola prevádzkovateľa idú do (p).
- `index.html` (title, `og:site_name`), `manifest.webmanifest` → (p)/(a).
- JSON-LD `name`, `alternateName` (`core/seo.ts`, `backend/guides/views.py`), `SITE_META` a náhľad kalendára (`guides/views.py`), `| KD 1035` v title (`guide-page.ts`, `not-found.ts`, `guides/views.py`, `kingdom/preview.py`), `og:site_name` (`templates/link_preview.html`) → (p), jeden zdroj pre frontend aj Django.
- Slovník: „Naše je KD 1035“ (`glossary/terms.ts`) → `{kd}`.
- Pätička „Vytvoril Gether · 2026“, Novinky `changelog/changes.ts` → (c).

**Grafika** (`tools/background/generate.py`)
- Vlajky SK/CZ na vežiach (`national_flag()`), „1035“ v og-image a Discord banneri, `--seed 1035` → parametre z (p) (číslo, vlajky alebo praporce). Výstupy (hero SVG, favicon, og-image, ikony aplikácie) ako prekryv balíka nad `frontend/public/`.
- `img/fun` (vtip z mapy 1035) → (p); `img/examples`, sieň slávy, ikony → (c).

**Infraštruktúra**
- `SITE_URL` už je (a). nginx: presmerovanie `www.kd1035.eu` natvrdo → všeobecné `www.<host>` → host; regexy `^/(cz/)?navody…`, `^/(cz/)?kalendar` → zo zoznamu prefixov.
- Časové pásmo `Europe/Bratislava` (`config/settings.py`, `kingdom/events.py`, `kingdom/discord_time.py`, `core/kingdom-zone.ts`) → (a) `SITE_TIMEZONE`.
- `KVK_START` v `home/hero/kvk-countdown.ts` → (a) `KVK_START` (build, prázdne = bez odpočtu).
- Discord: meno webhooku „Kingdom 1035“, pätičky „KD 1035 · …“ (`accounts/alarms.py`, `reminders.py`, `notices.py`, `newcomers.py`, `hall.py`, `kingdom/discord.py`), Django admin hlavička (`config/urls.py`), iCal `PRODID`, `FEED_NAME`, „Kingdom 1035: …“ (`kingdom/views.py`, `ical.py`, `event-dialog.ts`) → `siteName`/`shortName` z (p).
- Discord kľúče, webhooky, `DISCORD_ADMIN_IDS` (Gether v oboch) → už (a).
- `localStorage`, cookie fóra, prefix záloh a User-Agent bota → podľa `id` balíka (22. 12. 2026, na 1035 bez zmeny).

**Dáta a seed**
- Migrácia `kingdom/0002_seed_main_alliance.py` ([CS35], vedenie s Discord ID, odkazy) → nová inštancia ju dostane tiež. Migráciu **nemeniť**; nová inštancia seed pri prvom štarte nahradí seedom z (p) (etapa 7).
- `kingdom/initial_events.json` → (c), rovnaké eventy pre všetkých; doplniť `name_en` tam, kde sa SK názov líši od herného.
- Pravidlo „vždy len jedna aliancia“ → (c), aliancia sama (b).
- Návody (b), meta návody v kóde (c) – ale tipy komunity 1035 v `guides/meta/tips.py` (Smrťák, fórum KD 1035, „Gether, R4 KD 1035“) a KvK formát 1035 v `events.py` → zoznam návodov len pre kd1035 v (p).
- Prihláška na KvK: € + orientačné Kč → Kč len v `cs` (jazyk, nie KD) → (c).
- Kalkulačka migrácie, slovník, vyhodnocovanie, priestupky, fórum, sieň slávy → (c), nastavenia (b).

**Jazyk SK/CZ v kóde**
- `Lang = 'sk' | 'cs'`, `DICTS`, `LOCALES`, `PREFIX`, `parseUrl()` (`core/i18n/i18n.ts`), `routes` s `cz` (`app.routes.ts`, `app.routes.server.ts`), 25× `=== 'cs'` v ~20 súboroch.
- Slovníky `{sk, cs}` mimo `sk.ts`/`cs.ts`: `glossary/terms.ts`, `evaluation/texts.ts` (48 kB), `players/texts.ts`, `violations/texts.ts`, `calendar/admin/notes-texts.ts`, `shared/site-search/texts.ts`, `changelog/changes.ts`, `guides/crystal-tech/texts.ts`.
- Vlastné plurálky (SK/CZ 3 tvary) v ~10 súboroch (`reminders/format.ts`, `kvk-countdown.ts`, `forum-page.ts`…).
- DB polia `_sk`/`_cs`: `Guide.title/html` (+ `excerpt`), `Officer.title/focus`, `KingdomEvent.name`, `EventVariant.name/max_reward`, `HallEntry.note`, `HallArchiveEntry.note`; `Player.lang` (sk/cs, jazyk správ bota).
- Django: `STATIC_PAGES` + sitemap s hreflang, `guide_page`, `link_preview`, `og:locale`, `inLanguage` (`guides/views.py`); meta návody `t(sk, cs)` (`guides/meta/render.py`, ~250 kB textu).

## 3. Konfigurácia inštancie (pôvodný návrh – postavené inak, pozri Stav vyššie)

Nové premenné v `.env` (a `.env.example`); **predvolené hodnoty = dnešné 1035**, produkčný `.env` netreba hneď meniť:

| Premenná | 1035 | Nové KD | Kto ju číta |
|---|---|---|---|
| `KD_INSTANCE` | `kd1035` | `kd<číslo>` | build (balík), backend (balík cez volume) |
| `KD_NUMBER` | `1035` | číslo KD | build, backend |
| `SITE_LANGS` | `sk,cs` | `en` | build (routes, prerender), backend (sitemap, admin, API) |
| `SITE_DEFAULT_LANG` | `sk` | `en` | jazyk v koreni URL, x-default, kanálové správy bota |
| `SITE_TIMEZONE` | `Europe/Bratislava` | pásmo KD | build (`KINGDOM_ZONE`), backend |
| `KVK_START` | dnešná konštanta | dátum KvK | build (odpočet) |
| `COMPOSE_PROJECT_NAME` | `kd_1035` | `kd_<číslo>` | Docker – **povinné**, inak dva stacky zdieľajú volume `db_data` |
| `WEB_PORT` | `9005` | `9006` | už existuje |
| `SITE_URL`, `DISCORD_*`, `DJANGO_*`, `BACKUP_PATH` | – | vlastné | už existujú |

Balík `instances/<id>/`:
- `site.json` – `siteName`, `shortName`, marquee, SEO title/description/keywords a JSON-LD po jazykoch, rola prevádzkovateľa, návody len pre túto inštanciu.
- `texts/<lang>.json` – čiastočný prekryv slovníka (O nás, podnadpis hrdinu, migrácia…); test stráži, že kľúče existujú v `Dict`.
- `art.json` (číslo, vlajky/praporce, seed) + `public/` (vygenerované obrázky, manifest).
- `seed.json` – aliancia, vedenie, odkazy.

Frontend ho dostane pri builde (`build.additional_contexts` v compose + skript, ktorý vygeneruje `instance.generated.ts` a prekryje `public/`), backend za behu (read-only volume `./instances/${KD_INSTANCE}` → `/app/instance`). `kd1035` je prvý balík – presne dnešné texty.

## 4. i18n pre viac jazykov (SK, CZ, EN; BG neskôr)

**Register jazykov** (`core/i18n/langs.ts`, jediné miesto): kód, URL segment, locale (`sk-SK`, `cs-CZ`, `en-GB`), hreflang, `og:locale`, názov a vlajka v prepínači. `Lang` je union podporovaných kódov, povolené = `SITE_LANGS`. Pri jednom jazyku sa prepínač jazyka nezobrazí. Bulharčina = neskôr nový riadok v registri, `bg.ts` a stĺpce `_bg`.

**URL:** predvolený jazyk v koreni, ostatné pod prefixom; segment = kód, výnimka **`cs` → `/cz`** (dnešné URL ostanú). 1035: `/` a `/cz/…` bez zmeny. Nové KD: všetko v koreni po anglicky. Slugy slovenské vo všetkých jazykoch (rozhodnutie vyššie).

**Routes a prerender:** `routes` sa poskladajú z povolených jazykov (pre každý jazyk mimo koreňa `{path: '<segment>', children: [...pages(), 404]}`), `app.routes.server.ts` tiež → prerendrujú sa len povolené jazyky. `STATIC_PAGES`, sitemap, hreflang (`Seo`, `guide_page`, link preview) idú cez ten istý zoznam; `x-default` = predvolený jazyk. `preferred()` len medzi povolenými.

**Slovníky a rozpočet bundlu (kľúčové):** `i18n.ts` dnes importuje staticky `sk.ts` (77 kB) aj `cs.ts` (74 kB) → oba sú v úvodnom bundli (619 / 620 kB). `en.ts` staticky = rozpočet padne. Riešenie:
- slovníky sa načítavajú **lenivo** (`import('./en')`), `provideAppInitializer` počká na slovník jazyka z URL pred prvým renderom (aj pri prerendri), prepnutie jazyka počká na druhý; do prerendrovaného HTML `modulepreload` slovníka stránky.
- úvodný bundle **klesne** o jeden slovník (~50–60 kB) – prínos aj pre samotné 1035, preto etapa 1.
- `Dict = typeof sk` ostáva zdrojom štruktúry, `en.ts` má typ `Dict`; test rovnakých kľúčov pre všetky jazyky.
- Zástupky `{kd}`, `{site}` doplní `I18n` pri načítaní slovníka.

**Výnimky mimo slovníkov** (v lenivých chunkoch, rozpočet nezaťažia): `{sk, cs}` → `Record<Lang, …>` s kľúčom `en` (`terms.ts`, `evaluation/texts.ts`, `players/texts.ts`, `violations/texts.ts`, `notes-texts.ts`, `site-search/texts.ts`, `crystal-tech/texts.ts`). Novinky: nové bloky v SK, CZ aj EN; staršie bez `en` sa po anglicky nezobrazia.

**Kód:** 25× `lang === 'cs'` → helper `pick(item, 'name', lang)` s fallbackom *jazyk → predvolený jazyk inštancie → prvé neprázdne*. Plurálky → jeden helper nad `Intl.PluralRules`. Dátumy a čísla už idú cez `locale`.

**DB:** stĺpce `_en` ku všetkým `_sk/_cs` poliam **vo všetkých inštanciách** (rovnaké migrácie všade). Nové aj existujúce polia `blank=True`, nové s `db_default=''` (rollback na starý kód vie zapisovať); povinný je len stĺpec predvoleného jazyka (`clean()`). Admin a editor eventov na webe ukážu len povolené jazyky, API posiela ich polia. `Player.lang` choices = podporované, default = predvolený jazyk. Nie `django-modeltranslation` ani JSONField (stĺpce podľa nastavení by rozdelili migrácie, JSON = presun dát).

**Meta návody** (`guides/meta`): `t(sk, cs, en)`, `text()` s fallbackom. Celý obsah sa raz preloží do EN; `kd-meta-update` odvtedy píše SK + CZ + EN a test stráži, že žiadny text nemá prázdne `en`. Návody len pre kd1035 sa v inej inštancii nesynchronizujú.

**Discord bot:** texty v `accounts/*.py` (`{'sk':…, 'cs':…}`) dostanú `en`, pätička a meno webhooku zo `shortName`/`siteName`. Osobné správy v `Player.lang`, kanálové v predvolenom jazyku.

**Django admin:** po slovensky (rozhodnutie 10), `LANGUAGE_CODE` ostáva `sk`.

## 5. Migrácia produkcie kd1035.eu (bez straty dát, bez zmeny URL)

1. Predvolené hodnoty v kóde = dnešný stav; produkčný `.env` funguje bez zmeny.
2. Migrácie iba **aditívne** (stĺpce `_en` s `db_default=''`, `blank=True`); žiadny presun dát. Pred nasadením `backup_db` (`-u app`).
3. URL a slugy bez zmeny; 1035 nemá EN, takže sitemap a hreflang ostanú SK + CZ.
4. **Overenie identity:** pred a po refaktore postaviť produkčný build pre `kd1035` a porovnať všetky prerendrované HTML (bez hashov) – nesmú sa líšiť. To isté pre `sitemap.xml`, `guide_page` a link preview v Django testoch. Potom `tools/e2e/run.sh --prod`, po nasadení Live smoke.
5. Interné kľúče (`kd1035.*`, cookie fóra, prefix záloh) ostanú.
6. Rollback = predošlý tag + `up -d --build`; starý kód beží aj nad novou schémou.

**Stack nového KD na Getherovom serveri:** druhý clone vo vlastnom adresári s `COMPOSE_PROJECT_NAME`, `WEB_PORT=9006`, vlastným `.env` (vlastný `DJANGO_SECRET_KEY` a heslo admina, `DISCORD_ADMIN_IDS` = Gether, nová Discord aplikácia s redirect a interactions URL novej domény, webhooky Discordu nového KD), vlastný `BACKUP_PATH`, blok v Caddy (bez `log`). Prvý štart: migrácie → `sync_meta_guides` → `seed_initial_events` (rovnaké eventy) → nový príkaz `init_instance` (zmaže seed 1035 z migrácie 0002, ak inštancia nie je `kd1035`, a nahrá `seed.json`). Aktualizácia oboch stackov rovnakým tagom, nové KD s oneskorením; neskôr `tools/deploy-all.sh`.

## 6. Etapy a odhad

| # | Etapa | Náročnosť |
|---|---|---|
| 1 | Register jazykov, lenivé slovníky, `pick()`, plurálky – bez zmeny pre hráča, uvoľní ~50 kB rozpočtu | M (~1 deň) |
| 2 | Konfigurácia inštancie: `.env` + build args, balík `instances/kd1035`, zástupky `{kd}`, mená v Django/Discord/iCal, časové pásmo, `KVK_START`, nginx; test identity HTML | M (~2 dni) |
| 3 | DB stĺpce `_en`, fallback, serializéry, admin, editor eventov, `Player.lang` (skill `kd-migration`) | M (~1 deň) |
| 4 | `en.ts` (~75 kB) + výnimky + texty bota a Django SEO po anglicky | L (~1,5 dňa) |
| 5 | Meta návody v EN (~125 kB textu na preklad), `kd-meta-update` na 3 jazyky | L (~2 dni) |
| 6 | Balík nového KD, parametre generátora grafiky (číslo, praporce) | S (~½ dňa) |
| 7 | `init_instance`, `seed.json`, `name_en` v eventoch | S (~½ dňa) |
| 8 | CI: build oboch balíkov, e2e anglického buildu; pravidlá v CLAUDE.md a skilloch (`kd-release`, `kd-meta-update`, „každý text v SK, CZ a EN“) | S (~½ dňa) |
| 9 | Nasadenie stacku nového KD | S (Gether) |
| – | Voliteľne neskôr: anglické slugy, bulharčina | M / L |

Spolu **~9–10 dní práce**. Etapy 1–3 idú na 1035 bez viditeľnej zmeny (verzia sa nemení); MINOR až s etapou, ktorá zapne nové KD.

## 7. Riziká

- **Rozpočet bundlu 619 / 620 kB:** bez etapy 1 sa nedá pridať jazyk ani konfigurácia. Lenivé slovníky musia ísť prvé; balík inštancie nesmie niesť veľké texty do úvodného bundlu (O nás a SEO len v slovníku jazyka).
- **Hydratácia:** slovník sa načíta asynchrónne – bez `modulepreload` a čakania v initializeri by text preblikol alebo sa rozišiel s prerendrom.
- **Zdieľané volumes:** dva clony bez vlastného `COMPOSE_PROJECT_NAME` = jedna databáza pre dve KD. Poistka v `entrypoint.sh`: DB si pamätá `KD_INSTANCE`, iný = odmietne štart. **Hotové 22. 12. 2026:** `backend/check_instance.sh`, vyskúšané v Dockeri.
- **Dotazník KvK „Kedy som online“:** v EN sú možnosti hodiny v UTC, v SK/CZ časti dňa (miestny čas) – uložené kľúče sú rovnaké. Web so SK aj EN naraz by ich musel zjednotiť.
- **Seed 1035 v novej inštancii** – bez `init_instance` by sa ukázalo vedenie 1035.
- **Trvalé náklady:** každý nový text, Novinka a mesačná meta aktualizácia v troch jazykoch → viac času a tokenov na každú úlohu.
- **Jeden kód, dve produkcie:** chyba v `main` zasiahne obe → nové KD nasadzovať s oneskorením.
- **Ochrana údajov:** prevádzkovateľ oboch webov je Gether – anglická stránka musí sedieť s kódom rovnako ako SK/CZ (rovnaké pravidlo v CLAUDE.md).
- **Snapshot DB v gite** je len pre 1035; nové KD žiadny dev snapshot nemá (jeho dáta nikdy do verejného repa).

## 8. Čo ešte treba od Gethera (až pri etape 6)

Číslo KD, doména, časové pásmo, začiatok KvK, aliancia (tag, názov), vedenie (mená, funkcie, Discord ID), Discord pozvánka a ďalšie odkazy, krátky text O nás a pre SEO (alebo súhlas, že ho Claude navrhne bez vymyslených faktov), vlajky na hrade (inak praporce).
