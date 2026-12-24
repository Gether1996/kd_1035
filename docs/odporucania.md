# Odporúčania pre Gethera

Stav k **23. 12. 2026** (v1.77.5). Oba weby bežia: kd1035.eu a kd2492.eu. Toto je zoznam vecí, ktoré nevyrieši kód, ale ty – podľa dôležitosti. Technické poznámky sú v [`backlog.md`](backlog.md).

Nová verzia sa nasadzuje v **oboch** priečinkoch na serveri: `git pull && docker compose up -d --build`. Po nasadení v1.88.1 sa **nevracaj na staršiu verziu**: premenované návody by sa skryli. Ak by to bolo nutné, najprv obnov zálohu spred nasadenia (`restore_db`).

## 1. Nastavenia, ktoré ešte chýbajú

- **Vymeniť tajné hodnoty z času nastavovania** (oba weby): v Discord Developer Portáli Reset Secret a Reset Token bota, nové webhooky, na 1035 aj heslo admina. Nové hodnoty len do `.env` na serveri, potom `docker compose up -d`.
- **Tlačidlo Schváliť v správe o novom hráčovi:** v `.env` daného webu `DISCORD_PUBLIC_KEY` (aplikácia → General Information → Public Key), nasadiť a potom tam nastaviť Interactions Endpoint URL `https://<doména>/api/discord/interactions/`. Bez toho má správa len odkaz na Hráčov.
- **Bot KD 2492:** pozvať na server, kde sú aj hráči, a na `/reminders` poslať skúšobnú správu. Webhooky kanálov (`DISCORD_WEBHOOK_URL`, `DISCORD_HALL_WEBHOOK_URL`) zo servera 2492, nikdy z 1035.
- **Admin KD 2492:** odkazy na Discord a Facebook, začiatok KvK, pravidlá priestupkov (kým ich nezmeníš, platia tresty z 1035).
- **Vedenie 1035 – „na čo sa obrátiť“:** krátky text pre Methiu, seba a Hefariona v SK aj CZ. Kým chýba, riadok sa neukazuje.

## 2. Čo sa oplatí raz skontrolovať

- **Zálohy mimo servera:** sú len na tom istom disku ako web. Občas ich stiahni (`scp -r`) a kópie po 8 týždňoch zmaž.
- **Nepravidelné eventy** (Silk Road, Shadow Legion, Karuak…): pred každým konaním nastaviť termín v `/calendar`.
- **Kalendár v mobile:** odber `https://<doména>/api/calendar.ics` v Google Kalendári a na iPhone, čas jedného eventu (00:00 UTC = 01:00 v zime, 02:00 v lete).
- **Fotky, texty a tipy z hry** môžeš dodať len ty – web si fakty nevymýšľa.

## 3. Rozhodnutia, ktoré čakajú na teba

- **Aktuálny acclaim po KvK (po 9. 1. 2027):** hodnoty z tohto KvK ostanú pri hráčoch, kým ich niekto neprepíše. Zmazať ich pred ďalším KvK jedným tlačidlom, alebo nechať?
- **Yi To, alebo Yi Do?** Weby aj Davor píšu Yi To, Chadski už aj Yi Do. Ako sa volá v hre? Kým to nepotvrdíš, ostáva Yi To (premenovanie mení aj uložené marche hráčov).
- **Heslo admina sa od v1.88.5 mení len v `.env`** (po `docker compose up -d` sa zapíše do databázy; zmenu len v admine ďalší štart prepíše). `.env.example` (riadky 23–24) a CLAUDE.md (Superadmin je len Gether) ešte hovoria meniť oboje – vety treba skrátiť (autopilot `.env*` ani pravidlá nemení).
- **Pravidlo v CLAUDE.md o Ochrane údajov** hovorí len o `sk.ts` a `cs.ts`. Stránka je aj v `en.ts` a KD 2492 ukazuje iba tú – doplniť do pravidla aj `en.ts`? (Autopilot pravidlá nemení.)
- **Ďalšie zastarané vety, ktoré autopilot meniť nesmie** (24. 12. 2026): `.env.example` riadok 70 (bez Discord kľúčov zmizne len tlačidlo Discordu, prihlásenie menom a heslom ostáva) a 77 (pripomienky sa vyberajú na `/reminders`, nie `/account`); CLAUDE.md, Náhľady odkazov (texty sú v `instances/<id>/site.json` → `seo`, konštanta `SITE_META` už nie je); `.claude/agents/kd-smoke-test.md` riadky 74 a 78 skúšajú staré adresy `/cz/o-nas` a `/navody/…`, preto by zdravý web vyhlásil za pokazený – patria tam `/cz/about` a `/guides/<kategória>/<slug>`.
- **Priestupok zmazaný uprostred série strikov:** keď hráč porušuje pravidlá tak často, že sa strike nestihne vynulovať, a prvý priestupok série je starší než „Uchovať priestupky“ (predvolene 365 dní), worker ho zmaže a z 3. striku sa stane 2. S predvolenými pravidlami treba rok bez prestávky, s krátkym uchovávaním stačia týždne. Oprava = priestupky platnej série nemazať, kým strike platí, čiže ich uchovať dlhšie, než dnes sľubuje Ochrana údajov (zmena textu a dátumu) – áno/nie.
- **Discord odpovie 500/502/504 na správu do kanála:** dnes sa posiela znova (`docs/eventy.md`), lebo väčšinou neprešla. Zriedka však prejsť mohla a @everyone by prišlo dvakrát. Druhá možnosť je neopakovať ju, potom sa však správa pri výpadku Discordu stratí. Odporúčame nechať tak – áno/nie.
- **Predvolené tresty priestupkov na novom webe:** `/violations` na KD 2492 hneď od začiatku ukazuje hráčom tresty podľa 1035 (1. strike týždeň kick z aliancie, 2. dva týždne, 3. zero), aj keď ich tam vedenie nenastavilo. Odporúčame na nových weboch začať bez trestov (hráč uvidí „pravidlá ešte nie sú nastavené“) a tieto len ponúknuť pri úprave – áno/nie. Dovtedy ich uprav v Správe na `/violations`.
- **CI pre KD 2492:** workflow ho len zostaví. Autopilot do `.github/` nesiaha – navrhuje pridať po builde krátku kontrolu HTML (`lang="en"`, žiadne `/cz`, žiadne „1035“) – áno/nie.
- **Staré záznamy v histórii adminu** o poznámkach k eventom a archívoch Siene slávy (spred v1.76.7) môžu obsahovať mená hráčov, vidíš ich len ty. Nové už nevznikajú; staré môže zmazať migrácia – áno/nie.
- **Priestupky hráča so zrušeným schválením:** tabuľa `/violations` ho ukazuje ďalej (meno, strike, trest), hoci v ostatných zoznamoch pre hráčov nie je. Nechať, alebo skryť, kým nebude znova schválený?
- **Týždenný prehľad eventov:** automaticky na Discord (napr. pondelok 9:00), ako tlačidlo „Skopírovať týždeň“ do aliančnej pošty (len pre superadmina), alebo vôbec?
- **Čas pri krátkom jednorazovom evente** (napr. 20:00 na hodinu): v kalendári ho dnes vidno až v detaile, čas ukazujú len krátke nepravidelné eventy (`docs/eventy.md`). Ukázať ho aj pri jednorazových?
- **Discord Scheduled Events** (eventy priamo v Discord serveri) – áno/nie; treba `DISCORD_GUILD_ID` a právo Manage Events.
- **Stav migrácie na webe** (otvorená / po dohode / zatvorená) – iba ak ho vedenie bude udržiavať aktuálny.
- **Text prevádzkovateľa** na stránke Ochrana údajov („Gether, R4 kráľovstva 1035, kontakt cez Discord“) – potvrdiť alebo upraviť.
- **Repo:** zvážiť vrátenie GitHub repa na privátne (snapshot databázy je v gite).

## 4. Riziká a údržba

- **Zálohy:** worker zálohuje každých 7 dní a necháva 8 posledných. Kópie mimo servera maž po 8 týždňoch – sľubuje to stránka Ochrana údajov.
- **Mesačná aktualizácia návodov** beží ako naplánovaná úloha na tomto PC (7. deň v mesiaci 18:00) – len keď je Claude appka otvorená. Na druhom PC ju nezakladaj.
- **Pravidlá hry sa menia:** termíny eventov (rokcentral/codexhelper sú len odhad) a triky over v hre, keď si nie si istý.
- **Autopilot** (`/autopilot`) hľadá a opravuje chyby, kým ho nezastavíš. Na server nesiaha – hráči zmeny uvidia až po nasadení.
