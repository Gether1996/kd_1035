# Odporúčania pre Gethera

Stav k **10. 10. 2026** (v1.6.3, po 6. kole agentov). Kritik v 5. aj 6. kole uviedol, že web je funkčne viac-menej hotový. Toto je zoznam vecí, ktoré už nevyrieši kód, ale ty – zoradené podľa dôležitosti. Podrobnosti a technické poznámky sú v [`backlog.md`](backlog.md) (časť „Čaká na Gethera“).

## 1. Nasadenie na kd1035.eu (bez toho hráči nič neuvidia)

1. **Server, DNS a HTTPS:** DNS pre `kd1035.eu` aj `www`, Caddy s `X-Forwarded-Proto`, **bez prístupového logu** (stránka Ochrana údajov sľubuje, že IP neukladáme). Postup: README → Doména kd1035.eu.
2. **Produkčný `.env`** (`.env.production` na tvojom PC): pred spustením v Discord Developer Portáli **Reset Secret** a **Reset Token** bota – staré sa objavili v histórii chatu. Nové hodnoty daj do `.env` na serveri aj lokálne, na serveri aj `DISCORD_ADMIN_IDS` a silné `DJANGO_SUPERUSER_PASSWORD` (hash dev hesla je v snapshote v gite).
3. **Nasadenie:** `git pull && docker compose up -d --build`. Migrácie (18:00 pripomienky, Karuak Ceremony, Tipy a triky, vedenie) prebehnú samy.

## 2. Nastavenia v produkčnom admine

- **Eventy rotácie** (MGE, Ark of Osiris, Wheel, Hunt for History, Holy Knight's Treasure, More Than Gems, 20 GH…): skontrolovať dátumy, zapnúť, nechať „zobraziť na webe“. Bez nich sú kalendár, Najbližšie eventy na úvode, odber kalendára aj pripomienky prázdne.
- **Nepravidelné eventy** (Silk Road, Shadow Legion, Karuak Boss, Karuak Ceremony, Alliance Mobilization): pred každým konaním nastaviť termín – v admine alebo priamo v `/kalendar`.
- **Discord webhook** `DISCORD_WEBHOOK_URL` (+ voliteľne `DISCORD_EVENT_ROLE_ID`) iba na serveri, nikdy v dev `.env`.
- **Vedenie – „na čo sa obrátiť“:** krátky text pre Methiu, seba a Hefariona v SK aj CZ (Aliancia → vedenie). Kým chýba, riadok sa neukazuje.
- **Prepojiť eventy s návodmi** (pole „návod“ pri evente) – potom má návod kartu „V kalendári“ a správy odkaz na návod.

## 3. Raz vyskúšať po nasadení

- **Pripomienky:** na `/pripomienky` kliknúť „Poslať skúšobnú správu“ (SK aj CZ).
- **Kalendár v mobile:** odber `https://kd1035.eu/api/calendar.ics` v Google Kalendári (Iné kalendáre → Z URL) a na iPhone; stiahnuť `.ics` jedného eventu a overiť čas (00:00 UTC = 02:00 v lete, 01:00 v zime).
- **Náhľady na Discorde:** vložiť do kanála odkaz na návod a na event z kalendára (vždy čerstvý odkaz – Discord náhľady cachuje).

## 4. Obsah, ktorý môžeš dodať len ty

- **Fotky a texty o kráľovstve** na promo stránky (úvod, O nás) – web podľa pravidiel nevymýšľa fakty, preto sú tam zatiaľ krátke placeholdery.
- **Ďalšie tipy a triky** z hry (ako trik s fortmi) – stačí mi ich napísať, alebo ich pridaj ako ručný návod v admine.

## 5. Rozhodnutia, ktoré čakajú na teba

- **Priestupok zmazaný uprostred série strikov:** keď hráč porušuje pravidlá tak často, že sa strike nestihne vynulovať, a prvý priestupok série je starší než „Uchovať priestupky“ (predvolene 365 dní), worker ho zmaže a z 3. striku sa stane 2. S predvolenými pravidlami treba rok bez prestávky, s krátkym uchovávaním stačia týždne. Oprava = priestupky platnej série nemazať, kým strike platí, čiže ich uchovať dlhšie, než dnes sľubuje Ochrana údajov (zmena textu a dátumu) – áno/nie.
- **Discord odpovie 500/502/504 na správu do kanála:** dnes sa posiela znova (`docs/eventy.md`), lebo väčšinou neprešla. Zriedka však prejsť mohla a @everyone by prišlo dvakrát. Druhá možnosť je neopakovať ju, potom sa však správa pri výpadku Discordu stratí. Odporúčame nechať tak – áno/nie.
- **Predvolené tresty priestupkov na novom webe:** `/priestupky` na KD 2492 hneď od začiatku ukazuje hráčom tresty podľa 1035 (1. strike týždeň kick z aliancie, 2. dva týždne, 3. zero), aj keď ich tam vedenie nenastavilo. Odporúčame na nových weboch začať bez trestov (hráč uvidí „pravidlá ešte nie sú nastavené“) a tieto len ponúknuť pri úprave – áno/nie. Dovtedy ich uprav v Správe na `/priestupky`.
- **CI pre KD 2492:** workflow ho len zostaví. Autopilot do `.github/` nesiaha – navrhuje pridať po builde krátku kontrolu HTML (`lang="en"`, žiadne `/cz`, žiadne „1035“) – áno/nie.
- **Staré záznamy v histórii adminu** o poznámkach k eventom a archívoch Siene slávy (spred v1.76.7) môžu obsahovať mená hráčov, vidíš ich len ty. Nové už nevznikajú; staré môže zmazať migrácia – áno/nie.
- **Týždenný prehľad eventov na Discorde** (napr. pondelok 9:00) – áno/nie.
- **Discord Scheduled Events** (eventy priamo v Discord serveri) – áno/nie; treba `DISCORD_GUILD_ID` a právo Manage Events.
- **Stav migrácie na webe** (otvorená / po dohode / zatvorená) – iba ak ho vedenie bude udržiavať aktuálny.
- **Text prevádzkovateľa** na stránke Ochrana údajov („Gether, R4 kráľovstva 1035, kontakt cez Discord“) – potvrdiť alebo upraviť.
- **Repo:** zvážiť vrátenie GitHub repa na privátne (snapshot databázy je v gite).
- **Tlačidlo Schváliť v Discorde** (v1.36.0): do produkčného `.env` pridaj `DISCORD_PUBLIC_KEY` (Developer Portál → aplikácia → General Information → Public Key), nasaď a potom v tom istom mieste nastav Interactions Endpoint URL `https://kd1035.eu/api/discord/interactions/`. Kým to nie je, správa má len odkaz na zoznam Hráči.
- **Pred najbližším nasadením** zálohuj produkčnú databázu (`docker compose exec -u app worker python manage.py backup_db`): migrácia `accounts/0055` (4. 11. 2026, tvoje áno) natrvalo zmaže nepoužívané `KvkSettings`, `Player.evaluator`, `Player.evaluation_overview` a `PlayerEvaluation.acclaim`.

## 6. Riziká a údržba

- **Zálohy:** worker zálohuje každých 7 dní a necháva 8 posledných. Kópie mimo servera maž po 8 týždňoch – sľubuje to stránka Ochrana údajov.
- **Mesačná aktualizácia návodov** beží ako naplánovaná úloha na tomto PC (7. deň v mesiaci 18:00) – len keď je Claude appka otvorená. Na druhom PC ju nezakladaj.
- **Pravidlá hry sa menia:** termíny eventov (rokcentral/codexhelper sú len odhad) a triky over v hre, keď si nie si istý.
- **Ďalšie kolo agentov** (ak budeš chcieť): schválené, ale nepostavené sú vyhľadávanie v návodoch a herné hodiny UTC s odpočtom do resetu v kalendári. Väčší prínos však teraz prinesie nasadenie a zapnutie eventov než nové funkcie.
