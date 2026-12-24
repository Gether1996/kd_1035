# Nástroje (`/nastroje`)

Gether 23. 12. 2026: „sprav na to nejakú sekciu tools, časom tam môžeme pridávať toho asi viac.“

## Pridať nástroj
1. Stránka `/nastroje/<slug>`: route v `app.routes.ts` (`loadComponent`), `Page` + `FIXED_PATHS` v `core/i18n/i18n.ts`, `STATIC_PAGES` v `backend/guides/views.py`, `PUBLIC` v `tools/e2e/tests/pages.ts`.
2. Texty SK/CZ/EN vo vlastnom `texts.ts` vrátane `seo` (stránka volá `Seo.set()`), nie v slovníkoch (bundle). `app-page-header` s `[compact]="true"`.
3. Riadok v `pages/tools/tools-page.ts` a jeho texty; `isNew` má len posledný väčší. Hľadanie: `shared/site-search/site-search.ts`.
4. Výpočet oddelene od komponentu (`model.ts`) s testom na overené čísla. Stav v adrese, aby sa dal poslať odkazom.
5. Pod nástrojom zdroje a čo výpočet zanedbáva. Cudzí nástroj nekopírujeme: vlastný kód, čísla s uvedením autora.

**Nástroj býva len v `/nastroje`** (Gether 24. 12. 2026): iná stránka má naň iba tlačidlo. Z návodov a z `/o-nas` sa vo v1.85.0 presunuli Crystal Tech (`pages/crystal-tech/`), Nájdi pár (`pages/finder/`), Čo môžem postaviť (`pages/builder/`; detaily všetkých troch v `docs/navody.md`) a Kalkulačka migrácie (`pages/passports/`; sila sa zámerne neukladá do adresy). Tlačidlá na `/navody` majú staré kotvy `#najdi-par` a `#co-mozem-postavit`, `/o-nas#migracia` ostáva.

Spoločné diely v `pages/tools/`: `toolPage(page, texts)` (omrvinky + SEO), `toolAddress()` (stav v adrese pri textových políčkach: uloží o 300 ms, aby prechod stránky nezjedol ťuknutie na tlačidlo, a vlastná adresa neprepíše rozpísané), `<app-tool-share>` (Kopírovať odkaz), `_tool.scss`. Každé políčko aj `<select>` potrebuje `typedEarly('<id>', '<predvoľba>')`, inak hydratácia zmaže, čo hráč stihol vybrať. Predvoľba `<select>`, ktorá nie je prvá možnosť, potrebuje aj `[attr.selected]` – samotné `[selected]` sa do prerenderu nedostane a stránka na chvíľu ukáže prvú. Stav, ktorý závisí od adresy, viaž cez `[attr.data-…]` alebo `[class.x]`, nie `[class]="…"` – hydratácia prerendrovanej stránky nechá pri `[class]` starú triedu (zdieľaný odkaz mal farby predvoľby; e2e „a shared address of a tool“).

## Hlavy na skilly (`/nastroje/hlavy`, `pages/heads/`)
Cena patrí poradiu vylepšenia, nie skillu: legendárny spolu 690, epický 440 (`COSTS` v `model.ts`; Heaven Guardian 16. 12. 2026, Packsify 3. 12. 2026). Ukazujeme len presný najlepší a najhorší prípad – šance hra nezverejňuje, priemer nevymýšľame. Bez 10 sôch na získanie a sôch na hviezdy. Adresa `?n=5111&t=5511&h=300&r=epic` (0 = zamknutý skill).

## Ktorý armament je lepší (`/nastroje/armamenty`, `pages/armaments/`)
Bonusy (útok, obrana, zdravie, all damage) prepočítané na % útoku podľa Davorovho **Stats Weighting** (codexhelper.com/tools/davor_toolkit, odčítané 24. 12. 2026): `PAIRS` v `model.ts` má pre každý pár jeho najdrahší a najlacnejší (Budget) set – poradie čísel `[zdravie, obrana, útok]` = koľko % sa vyrovná 1 % all damage. Pozor pri odčítaní: stránka po kliknutí na set chvíľu ukazuje predošlý, čakaj aspoň 0,7 s. Test stráži zhodu s `pages/skins/model.ts`. Zámerne bez inscriptions a bez tvrdenia „o X % silnejší“ (kritik), rozdiel pod 0,2 = nastejno; na celé hodnotenie odkazujeme na Davorov Score my Armaments. Adresa `?p=<pár>&a=2.5__1.8&b=…&s=budget`.

## Materiály na výbavu (`/nastroje/materialy`, `pages/materials/`)
Počíta rovnako ako skill `/mats-count` (test na Getherov batoh z 9. 11. 2026 = 155): 4 : 1 len v rámci typu, truhla na výber = ktorýkoľvek typ svojej farby, žiadna sa nepoužije dvakrát; rozdelenie truhiel (`spare` v `model.ts`) je presné, nie odhad. **Zoznam kusov** `items.ts` je vygenerovaný z Codex Helpera (refining-awakening) a GachaData (gear, gear_upgrades) a má len ceny, na ktorých sa zhodli oba (24. 12. 2026; Iconic II–V 244 z 244). Cena výroby 6 KvK zbraní a prilieb chýba – GachaData má dve rôzne (Hammer 10/70/10 a 20/110/20) – hráč ju zadá ručne; Iconic sa im počíta. Bez Iconic sú kosťové kusy (jeden zdroj), chýba Trial of the Lost Kingdom. Zlato za Iconic stupeň (20 mil.) má len Codex, preto ho neukazujeme. Adresa: `?l= i= e= b= c=` (počty od bielych, bodkou), `g=` kusy (`hope-cloak` = vyrobiť, `hope-cloak~14` = Iconic I → IV), `x=` vlastná cena.

## Na koľko fortov máš AP (`/nastroje/akcne-body`, `pages/ap/`)
AP + flašky + dopĺňanie (≈ 1 AP za 45 s, odhad hráčov, len kým ukazovateľ nie je plný) delené cenou fortu. Fort doma 150 (GachaData; s talentmi 140 podľa RoK Nut Academy), KvK 300 za spustenie aj pripojenie (Rise of Kingdoms Guides, GachaData) – hráč cenu prepíše. Kritik: hovoríme „AP vystačia na“, nikdy nie koľko fortov stihneš; bonus k dopĺňaniu zadá hráč (0), flašky z fortov nerátame. Adresa `?n=1000&p=2.3.1.1&d=5&b=10&f=300&t=40`.

## Porovnanie skinov mesta (`/nastroje/skiny`, `pages/skins/`)
Podľa **City Skin Comparatora 1.1 od Davora** (offline HTML, buymeacoffee.com/davorrok; nesťahovali sme ho). Výsledky jeho nástroja sme odčítali z videí ROK with Cao (`DAKSCQxr7jQ`) a WarDaddyChadski (`L78-bErtMXg`, `AZXfP7u2XoM`) a model na ne napasovali.

- **March:** efekt skinu = `1 + hodnota × percento`, zlepšenie = pomer efektov B a A. `worth` = o koľko % pomôže 1 % útoku / obrany / zdravia. Sedí na Davorove výsledky do 0,2 bodu (`model.spec.ts`).
- **Celá zostava:** vážený súčet, váha jazda 1 : pechota 0,744 : lukostrelci 0,661 (napasované na jeho „Overall“, do 0,3 bodu).
- **`measured`** páry sú napasované na zverejnené výsledky. **`estimated`** („≈“) majú pomer obrany a zdravia k útoku zo Stats Weighting (codexhelper.com/tools/davor_toolkit, tabuľka armamentov, 11/2026) a priemernú úroveň typu jednotiek (`LEVEL`). Zdravie pechoty a lukostrelcov je vždy z týchto pomerov, vo videách nebolo.
- **Ostatné páry** (24. 12. 2026, Gether: Caesar môže byť za kýmkoľvek): ľubovoľní dvaja commanderi (alebo jeden) z `roster.ts` = id `<typ>--<slug>--<slug>`, priemer typu jednotiek (`AVERAGE`) a „≈“ – čísla nevymýšľame. V zozname sú z nich len páry s Caesarom (`withCaesar`), iné prídu z vlastných marchov alebo z odkazu. Nový commander = riadok aj v `roster.ts` (kópia `_TROOPS` z `backend/guides/roster.py`, test ju nestráži), inak sa ukáže „Iný pár“. Keď Davor zverejní čísla s Caesarom, daj ich do `PAIRS` (`measured`/`estimated`) namiesto `withCaesar`. **Vyplniť z mojich marchov berie všetky marche** (Gether 24. 12. 2026): mix, rally, garrison a march bez typu idú podľa typu commanderov (`troopFor`), dvaja leadership = `mixed` (skin jedného typu pomôže tretinou), siege = `engineering` (pomáhajú len skiny pre všetky jednotky; pomer podľa Davorovho siege páru, úroveň a váhy 0,8 sú náš odhad). Rally a garrison sa rátajú ako pole, pod nástrojom to píšeme.
- **Predpoklady:** pole v KvK, plná legendárna výbava Iconic I bez talentov, Crystal Tech, VIP 17, bežné jednotky.
- **Aktualizácia:** nový skin = riadok v `SKINS` (`from` = deň Zenithu, `future` = ešte neohlásený), po Zenithe zmaž `from`; nový pár = riadok v `PAIRS`. Karta „Nový nástroj“ v `shared/featured-guide.ts` je navrchu kvôli Zenithu 27. 12. 2026, neskôr ju daj pod návody alebo preč.
- Runy (Davorov „Rune Check“) zatiaľ nemáme – chýbajú overené hodnoty.
