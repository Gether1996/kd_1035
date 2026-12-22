# Dizajny webu

Gether 21. 12. 2026: „nech mám prepínanie na iný dizajn … 4 nové designy, čo sa týka pozadí, farieb, štýlov“. Jeden kód, päť vzhľadov, všetky tmavé; vyberá superadmin na **`/dizajn`** (menu účtu).

| id | Svet | Farby a tvary | Sieň slávy |
|---|---|---|---|
| `dusk` | pôvodný 1035: hrad za súmraku | navy + zlatá, Cinzel | rytiersky turnaj |
| `fjord` | severská noc: polárna žiara, drevená sieň, lode | ľadová modrá, Metamorphous | snem na snehu, lode, stena štítov, runové kamene |
| `oasis` | púšť pri západe slnka: kupoly, palmy | slivka + šafran, Yeseva One, oblúky | karavána, pavilóny, kupolové náhrobky |
| `jade` | hory v hmle: pagoda, červené slnko | nefrit + rumelka, Marcellus, text vľavo | cisársky dvor, lampióny, zástavy ako zvitky |
| `siege` | horiaca pevnosť, trebuchety | sadze + žeravá oranžová, Big Shoulders, skosené rohy | vojnový tábor, roztrhané zástavy |

## Ako to funguje
- **Vyskúšať** = len v prehliadači toho, kto skúša (localStorage `kd1035.design`, `core/design.ts`), dole lišta „Skúšaš dizajn…“ (`shared/design-bar.ts`). **Zapnúť pre všetkých** = `PUT /api/design/` (iba superadmin) → `SiteSettings.design` v DB a súbor `uploads/site/design`.
- nginx ten súbor vloží do `<html data-design="…">` každej stránky cez SSI (`location = /_design`, značky pridáva `scripts/design-ssi.mjs` po `ng build`), takže nič neprebliká a netreba nový build. Chýbajúci súbor alebo vypnutý backend = predvolený dizajn balíka. `entrypoint.sh` súbor pri štarte obnoví z DB (`write_design`). `ng serve` nemá nginx, pýta sa API.
- **Predvolený dizajn KD** je `design` v `instances/<id>/site.json` (chýba = `dusk`); voľba superadmina má prednosť.

## Kde čo je
- Tokeny a tvary: `frontend/src/designs.scss` (prvá časť farby, písma, grafika, `--hall-*`; druhá `html[data-design='…'] .trieda`). Komponenty používajú len tokeny, nikdy názov dizajnu. Pravidlo pre triedu z jednej stránky vždy zúž rodičom (`.pillars .pillar` – samotné `.pillar` rozhodilo aj zástavy v Sieni).
- Grafika: `tools/background/designs.py` (hero, krajina, náhľad karty), `tools/hall/scenes.py` (Sieň slávy) → `frontend/public/img/designs/<id>/`. Meň skript, nie SVG. `dusk` ostáva v `generate.py` a `tools/hall/tournament.py`.
- Texty: `pages/design/texts.ts`.

## Nový dizajn
id do `DESIGNS` v `core/design.ts`, `kingdom/models.py` a `scripts/instance.mjs`, blok tokenov (so všetkými `--art-*` vrátane mapy `--art-map` z `tools/overview/maps.py`, `--portrait-shape` a `--hall-*`), grafika, texty SK/CZ/EN.

## Kontrola
`--text-mute` min. 4,5 : 1 na `--bg` aj `--bg-raised`. `DESIGN=<id>` berú `tools/e2e/run.sh`, `tools/a11y/audit.sh` aj `tools/screenshots/shoot.sh`. Po zásahu do spoločných štýlov over aj `dusk`: na 1035 sa nesmie nič zmeniť.
