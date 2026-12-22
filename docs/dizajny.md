# Dizajny webu

Gether 21. 12. 2026: „nech mám prepínanie na iný dizajn … 4 nové designy, čo sa týka pozadí, farieb, štýlov“. 22. 12. 2026: „ďalšie nové 3 dizajny … univerzálne, medieval alebo hrady“, potom „témy musia byť jednoduché a nedistractovať … nech ich máme dokopy 9“. Jeden kód, deväť vzhľadov, všetky tmavé; vyberá superadmin na **`/dizajn`** (menu účtu).

| id | Svet | Farby a tvary | Sieň slávy |
|---|---|---|---|
| `dusk` | pôvodný 1035: hrad za súmraku | navy + zlatá, Cinzel | rytiersky turnaj |
| `fjord` | severská noc: polárna žiara, drevená sieň, lode | ľadová modrá, Metamorphous | snem na snehu, lode, stena štítov, runové kamene |
| `oasis` | púšť pri západe slnka: kupoly, palmy | slivka + šafran, Yeseva One, oblúky | karavána, pavilóny, kupolové náhrobky |
| `jade` | hory v hmle: pagoda, červené slnko | nefrit + rumelka, Marcellus, text vľavo | cisársky dvor, lampióny, zástavy ako zvitky |
| `siege` | horiaca pevnosť, trebuchety | sadze + žeravá oranžová, Big Shoulders, skosené rohy | vojnový tábor, roztrhané zástavy |
| `throne` | tichá sieň: jedno okno, silueta trónu (prekreslené vo v1.76.0, vitráže boli „hrozne farebné a chaotické“) | tmavá burgundská + staré zlato, Texturina, lomené oblúky, tenké rámy | sieň so stĺpmi a jedným oknom |
| `moonlit` | hrad s vežami pred obrovským mesiacom | indigová + strieborná, Cormorant, filigrán, kruhy | hradné nádvorie s lampami |
| `wildwood` | starý les so zrúcaninou, jeleň | machová + meď, Kurale, tvary listov, úponky | slávnosť na čistinke, stany, menhiry |
| `mist` | hrad na kopci nad hmlou | sivá + slonovinová, jedna červená, EB Garamond, bez ornamentov | lúka pod hradom, borovice |

**Pokojné, nie farebné** (Gether 22. 12. 2026): pár veľkých tvarov, jeden odtieň + jeden akcent, žiadne vzory pod textom ani farebné sklá; nový dizajn sa drží toho istého.

**Logo** (`shared/logo.ts`, v1.76.1) určuje kráľovstvo, nie dizajn: `art.mark` v `site.json` (chýba = `number`) – 1035 `crown`, ostatné KD červený štít s číslom (`--crest-red-*`, vo všetkých dizajnoch rovnaký); kov a stuhu dáva dizajn (`--crest-*`). Ikony balíka: `generate.py --instance instances/<id> --raster --discord`, potom `make_pack.py prune <číslo>`.

## Ako to funguje
- **Vyskúšať** = len v prehliadači toho, kto skúša (localStorage `kd1035.design`, `core/design.ts`), dole lišta „Skúšaš dizajn…“ (`shared/design-bar.ts`). **Zapnúť pre všetkých** = `PUT /api/design/` (iba superadmin) → `SiteSettings.design` v DB a súbor `uploads/site/design`.
- nginx ten súbor vloží do `<html data-design="…">` každej stránky cez SSI (`location = /_design`, značky pridáva `scripts/design-ssi.mjs` po `ng build`), takže nič neprebliká a netreba nový build. Chýbajúci súbor alebo vypnutý backend = predvolený dizajn balíka. `entrypoint.sh` súbor pri štarte obnoví z DB (`write_design`). `ng serve` nemá nginx, pýta sa API.
- **Predvolený dizajn KD** je `design` v `instances/<id>/site.json` (chýba = `dusk`); voľba superadmina má prednosť.

## Kde čo je
- Tokeny a tvary: `dusk` a spoločné veľkosti vo `frontend/src/designs.scss`, ostatné v `frontend/src/designs/<id>.scss` (prvá časť farby, písma, grafika, `--hall-*`; druhá `html[data-design='…'] .trieda`), spoločné mixiny `designs/_mixins.scss`.
- **Každý dizajn okrem `dusk` je samostatný súbor `design-<id>.css`** aj so svojimi písmami (`angular.json` → `styles`, `inject: false`): web stiahne len ten svoj. Do stránky ho dá SSI (`design-ssi.mjs`), pri skúšaní `core/design.ts` (vzhľad prepne až po načítaní), `/dizajn` načíta všetky kvôli kartám.
- Komponenty používajú len tokeny, nikdy názov dizajnu. Pravidlo pre triedu z jednej stránky vždy zúž rodičom (`.pillars .pillar` – samotné `.pillar` rozhodilo aj zástavy v Sieni).
- Grafika: `tools/background/designs.py` (hero, krajina, náhľad karty; stredoveké v `medieval.py`), `tools/background/ornaments.py` (rámy a deliče `throne`, `moonlit`, `wildwood`), `tools/hall/scenes.py` (Sieň slávy) → `frontend/public/img/designs/<id>/`. Meň skript, nie SVG. `dusk` ostáva v `generate.py` a `tools/hall/tournament.py`.
- Texty: `pages/design/texts.ts`.

## Nový dizajn
id do `DESIGNS` v `core/design.ts`, `kingdom/models.py` a `scripts/instance.mjs` (+ migrácia volieb), `designs/<id>.scss` a jeho písma v `angular.json`, tokeny (so všetkými `--art-*` vrátane mapy `--art-map` z `tools/overview/maps.py`, `--portrait-shape` a `--hall-*`), grafika, texty SK/CZ/EN.

## Kontrola
`--text-mute` min. 4,5 : 1 na `--bg` aj `--bg-raised`. `DESIGN=<id>` berú `tools/e2e/run.sh`, `tools/a11y/audit.sh` aj `tools/screenshots/shoot.sh`. Po zásahu do spoločných štýlov over aj `dusk`: na 1035 sa nesmie nič zmeniť.
