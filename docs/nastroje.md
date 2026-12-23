# Nástroje (`/nastroje`)

Gether 23. 12. 2026: „sprav na to nejakú sekciu tools, časom tam môžeme pridávať toho asi viac.“

## Pridať nástroj
1. Stránka `/nastroje/<slug>`: route v `app.routes.ts` (`loadComponent`), `Page` + `FIXED_PATHS` v `core/i18n/i18n.ts`, `STATIC_PAGES` v `backend/guides/views.py`, `PUBLIC` v `tools/e2e/tests/pages.ts`.
2. Texty SK/CZ/EN vo vlastnom `texts.ts` vrátane `seo` (stránka volá `Seo.set()`), nie v slovníkoch (bundle). `app-page-header` s `[compact]="true"`.
3. Riadok v `pages/tools/tools-page.ts` a jeho texty; `isNew` má len posledný väčší. Hľadanie: `shared/site-search/site-search.ts`.
4. Výpočet oddelene od komponentu (`model.ts`) s testom na overené čísla. Stav v adrese, aby sa dal poslať odkazom.
5. Pod nástrojom zdroje a čo výpočet zanedbáva. Cudzí nástroj nekopírujeme: vlastný kód, čísla s uvedením autora.

## Porovnanie skinov mesta (`/nastroje/skiny`, `pages/skins/`)
Podľa **City Skin Comparatora 1.1 od Davora** (offline HTML, buymeacoffee.com/davorrok; nesťahovali sme ho). Výsledky jeho nástroja sme odčítali z videí ROK with Cao (`DAKSCQxr7jQ`) a WarDaddyChadski (`L78-bErtMXg`, `AZXfP7u2XoM`) a model na ne napasovali.

- **March:** efekt skinu = `1 + hodnota × percento`, zlepšenie = pomer efektov B a A. `worth` = o koľko % pomôže 1 % útoku / obrany / zdravia. Sedí na Davorove výsledky do 0,2 bodu (`model.spec.ts`).
- **Celá zostava:** vážený súčet, váha jazda 1 : pechota 0,744 : lukostrelci 0,661 (napasované na jeho „Overall“, do 0,3 bodu).
- **`measured`** páry sú napasované na zverejnené výsledky. **`estimated`** („≈“) majú pomer obrany a zdravia k útoku zo Stats Weighting (codexhelper.com/tools/davor_toolkit, tabuľka armamentov, 11/2026) a priemernú úroveň typu jednotiek (`LEVEL`). Zdravie pechoty a lukostrelcov je vždy z týchto pomerov, vo videách nebolo.
- **Predpoklady:** pole v KvK, plná legendárna výbava Iconic I bez talentov, Crystal Tech, VIP 17, bežné jednotky. Rally a garrison nie.
- **Aktualizácia:** nový skin = riadok v `SKINS` (`from` = deň Zenithu, `future` = ešte neohlásený), po Zenithe zmaž `from`; nový pár = riadok v `PAIRS`. Karta „Nový nástroj“ v `shared/featured-guide.ts` je navrchu kvôli Zenithu 27. 12. 2026, neskôr ju daj pod návody alebo preč.
- Runy (Davorov „Rune Check“) zatiaľ nemáme – chýbajú overené hodnoty.
