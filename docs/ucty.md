# Hráčske účty (prihlásenie cez Discord alebo menom v hre)

_Detail k `CLAUDE.md` (sekcia Hráčske účty). Prečítaj pred prácou na prihlásení, `/account`, `/players`, mene v hre, superadminovi, marchoch, KvK prihláškach, vyhodnocovaní, priestupkoch, fóre, sieni slávy alebo osobných údajoch hráčov. Pravidlá z `CLAUDE.md` platia aj tu. Súbor opisuje dnešný stav; keď sa niečo zmení, prepíš bod, nepridávaj ďalší (história je v gite a v `docs/backlog.md`)._

## Pravidlá pre všetko nižšie
- **Oprávnenia API:** DRF má predvolene `AllowAny`, prístup stráži každý view sám. **Nový endpoint = riadok v `backend/accounts/test_permissions.py`** (`MATRIX`, verejný do `PUBLIC` s dôvodom), inak test zlyhá. Test volá každý endpoint pod `/api/` za každú rolu (aj čakajúci, zrušené schválenie, superuser len v DB).
- **Osobné údaje nikdy do gitu:** `export_snapshot` maže tabuľky `accounts_*` a používateľov `discord_*` aj s ich admin logom. Nové osobné dáta patria do appky `accounts`. Zmena poľa, viditeľnosti, cookie, tretej strany alebo doby uchovania = uprav stránku Ochrana údajov (CLAUDE.md → Obsah).
- DRF používa iba `SessionAuthentication` + CSRF (hlavička `X-CSRFToken`), Basic auth je zámerne vypnutá. Session cookie musí ostať **SameSite=Lax** (návrat z discord.com).
- Ostatným sa ukazuje najprv meno v hre, Discord meno je záloha. Časy sú v `KINGDOM_ZONE` (`core/kingdom-zone.ts`).
- Stránky účtov sú prerendrovaný shell, `noindex`, mimo sitemap; API sa volá len v prehliadači. Zoznamy sa po návrate na kartu obnovia samy (`shared/reload-on-return.ts`, najviac raz za 15 s).
- **Neuložené zmeny:** formulár sa zaregistruje v `UnsavedWork` (`core/unsaved.ts`), route dostane `leaveUnsaved` – odchod, prepnutie záložky aj zatvorenie karty sa opýta. `/account`, `/kvk` a `/evaluation` majú vlastný `leave-guard.ts`; stránku importuje len ako typ, inak by sa dostala do úvodného bundlu.
- Skúšanie: `tools/screenshots/shoot.sh --player --marches` (ukážkové marche, `SAMPLE_BUILDS` v príkaze `test_session`), `--player --new` (neschválený hráč + dialóg podmienok), `tools/a11y/audit.sh --superuser --marches PAGES=/kvk`.
- Playwright WebKit nevykreslí otvorený `<dialog>` do screenshotu – dialógy pozeraj v Chromiu.

## Prihlásenie cez Discord
- OAuth2 authorization code, scope **iba `identify`** (ID, meno, avatar; žiadny e-mail ani servery). Kód `accounts/discord_oauth.py`, `accounts/views.py`, na webe `Auth` (`core/auth.ts`).
- `DISCORD_CLIENT_ID` a `DISCORD_CLIENT_SECRET` iba v `.env`. Bez nich zmizne len Discord tlačidlo, `login_enabled` je vždy `true`. Na server patria až po nasadení stránky Ochrana údajov.
- `Player` je 1:1 na `auth.User` `discord_<id>` (nepoužiteľné heslo). Páruje sa podľa `Player.discord_id`, nie podľa mena používateľa. Meno a avatar sa obnovia pri každom prihlásení. Zablokovanie = v Users admin vypnúť „aktívny“.
- API `/api/auth/`:
  - `discord/login/?next=` → `discord/callback/`. `state` je jednorazový a overí sa skôr, než ide čokoľvek na Discord; limit 20/h na IP (IP podľa `DJANGO_NUM_PROXIES`, na serveri 2 = nginx + HTTPS proxy).
  - `me/` (GET, PATCH, DELETE), `logout/`, `terms/`, `local/…` (nižšie).
  - `next` je iba cesta na tomto webe, inak `/account`. Chyba alebo zrušenie → `?login=error|cancelled` na `next` len pre `/account`, `/kvk` a `/reminders` (tie to vysvetlia), inak na `/account?next=…`.
- **Zmazanie účtu** (`Player.delete_account()`; `/account` aj admin, staff a superuser 403) zmaže aj záznamy admin histórie o hráčovi a jeho riadok v zverejnenom prehľade acclaimu – obsahujú jeho meno alebo údaje.
- **Hlavička:** slot účtu má pevnú šírku vo všetkých stavoch (40 px, od 1100 px 132 px) a je v HTML vždy, aj prázdny. Po odpovedi `me/` sa hlavička nesmie pohnúť.

## Účet bez Discordu
- Gether 17. 10. 2026: „lokálna registrácia, len meno v hre + heslo“, bez e-mailu (žiadny SMTP, žiadna tretia strana). Kód `accounts/local_auth.py`, formulár `pages/account/local-login.ts` na `/account`.
- `Player.discord_id` je `null` (`Player.local`), `login` = meno v hre cez `login_key()` (NFKC + casefold, unikátne), používateľ `local_<hex>`, `remind_discord=False`. Meno v hre je prihlasovacie meno: mení sa len na `/account` alebo v admine a posunie `login` (prihláška na KvK ho hráčovi bez Discordu nemení). Meno iného hráča, aj s Discordom, API odmietne (`name_taken`).
- API `/api/auth/local/`: `signup/`, `login/`, `reset/`, `password/`. Anonymné POST overujú CSRF samy (trieda `Csrf`).
- **Proti botom:** najviac `PENDING_CAP` (10) neschválených z posledných `PENDING_WINDOW` (14 dní) – potom 409 `full`; opustené účty tak registráciu natrvalo nezavrú. `SignupThrottle` 3/h (počíta sa až pri vytvorení účtu), `SignupNameThrottle` 20/h (premenovanie hráča bez Discordu `RenameThrottle` tiež 20/h) (spomalí hádanie, kto má účet), `SignInThrottle` 30/h, nginx `kd_login`, skryté pole `website`, `elapsed` ≥ 3 s. **Nikdy automatické schválenie** (ani pri `auto_approve`), nikdy admin práva.
- **Zabudnuté heslo:** superadmin na `/players` klikne „Kód na nové heslo“ (`POST /api/kvk/reviewers/<id>/reset-code/`; v DB iba sha256, platí 3 dni, raz) a pošle ho hráčovi. Čakajúceho hráča bez Discordu môže zmazať (`DELETE /api/kvk/reviewers/<id>/delete/`).
- **Rovnaké väzby ako Discord** (Gether: „všetko naviazané a prepojené“) – všetko ide cez `Player`. Rozdiely: žiadne správy bota (pripomienky a budíky 403, web to vysvetlí a ponúkne prepojenie), čakajúcemu nesľubujeme správu (`marches.pending.textLocal`), nemá tlačidlo Kontaktovať.
- **Prepojenie s Discordom:** `/api/auth/discord/login/?link=1` → `link_player` dá tomu istému hráčovi Discord ID, zapne správy, zmaže heslo aj kód (`?login=linked`). Ak má Discord účet vlastného hráča, nič sa nezlúči (`?login=taken`).

## Meno v hre, power a profil (`/account`)
- **Meno v hre je povinné** (Gether 11. 10. 2026: „pri prvom prihlásení urobme toto povinné … alebo svieti červený výkričník s preklikom“): hráča bez neho pošle prihlásenie na `/account?name=1&next=` (`ask_for_name()`). Zmeniť sa dá, zmazať nie. **Governor ID je zrušené** (Gether 8. 10. 2026, nevracať).
- **Jazyk** `Player.lang` (Gether 17. 10. 2026: „vybrať preferovaný jazyk …, podľa toho web a Discord notifikácie“): nový hráč má jazyk webu, z ktorého prišiel. Mení ho `/account` alebo prepínač v hlavičke (`Auth.followLang`), nikdy samotná návšteva inej verzie webu. `App` po prvej odpovedi `me/` prepne web celým načítaním – router navigácia počas hydratácie nedobehla. Povolené sú len jazyky daného KD.
- **Power** (Gether 14. 10. 2026: „to isté ako vo vyhodnocovaní“) = `PlayerEvaluation.power` v miliónoch: jedno číslo, píše ho hráč aj vedenie, zmena ide do histórie. Nepovinná, len sa pripomína. Vstup `shared/power.ts` (101,5 aj 101 500 000).
- **Zámok power** (Gether 18. 11. 2026: „aby sme to vedeli zastaviť a ľudia si nevedia meniť power“): `PlayerSettings.power_locked`, prepínač na `/players`, `PUT /api/kvk/reviewers/power-lock/`. Hráč dostane 400 `power_locked` a nič sa mu nepripomína; vyhodnocovanie zapisuje ďalej.
- **Údaje z hry** (`#game-stats`, 10. 11. 2026): `Player.vip` (1–19, 20 = SVIP), `kill_points`, `highest_acclaim` (Gether: „miesto deaths daj najvyšší acclaim“ – deads nevracať), `stats_updated_at`. Polia berú aj 8.8B / 350k (`shared/game-number.ts`). Vidí ich len hráč a superadmin v admine.
- Profil má **jedno Uložiť**, ktoré svieti len pri zmene (Gether 12. 11. 2026: „jedno tlačidlo uložiť, ktoré sa rozsvieti pri nejakej zmene“); jazyk sa ukladá hneď klikom. `Auth.saveProfile` pošle len zmenené polia, aby nezmenená power nešla do histórie.
- **Červený „!“ v hlavičke** (`Auth.needsAttention`): chýba meno v hre, power, dotazník ku KvK, alebo superadminovi `ops` (worker, záloha, správy do kanála).
- **Súhlas s podmienkami** (Gether 12. 10. 2026: „keď odsúhlasí, ulož to do DB“): dialóg `shared/terms-gate.ts`, `POST /api/auth/terms/` uloží `terms_version` = `TERMS_VERSION` a `terms_accepted_at`. Bez súhlasu API marche ani prihlášky neprijme (403 `terms`); mazanie a preusporiadanie súhlas nepotrebujú. Esc dialóg nezavrie, na Podmienkach a Ochrane údajov sa skryje. Zmena podmienok = dátum v `terms.ts` **aj** `TERMS_VERSION`. Cookie lišta nie je.

## Superadmin, schvaľovanie a stránka Hráči
- **Superadmin** = Discord ID v `DISCORD_ADMIN_IDS` (`.env`) alebo heslo admina z `.env`. Príznak v DB bez dokladu v session neplatí (`accounts/guard.py`, `SUPERUSER_GUARD`); odobratie ID z `.env` práva hneď zoberie. Nové heslo admina stačí zmeniť v `.env` a spustiť `docker compose up -d`: `ensure_superuser` ho pri štarte zapíše do databázy a staré prihlásenia heslom tým skončia (len v produkcii). Na `/account` má odkaz Administrácia.
- **Schvaľovanie** (Gether 12. 10. 2026: „nového užívateľa budem musieť ja ako superadmin schváliť“): `Player.approved`; `Player.may_post` = schválený alebo superuser. **Neschválený nerobí s marchmi nič** (Gether 14. 10. 2026: „nesmie ani marche vidieť, ani editovať, ani nič ohľadom marchov“): marche a prihlášky 403 `not_approved`, `GET /api/kvk/` mu prihlášky nevráti, Marche nemá v menu, web ukáže `shared/pending-approval.ts`.
- **Zrušené schválenie:** dáta ostanú v DB, ale nevidí ich nikto (Gether 20. 10. 2026: „nech to nevidí vôbec nikto ani superadmin, až keď ich znova schválim“; `models.APPROVED`). Výnimka: Odhad acclaimu má pre superadmina voľbu „Aj neschválení“. Vypne aj R4, vyhodnocovanie a priestupky; prepínače ostanú uložené a nové schválenie ich vráti.
- **Správa superadminovi o novom hráčovi** (`accounts/newcomers.py`, worker): počká na meno v hre, najviac `NAME_GRACE` (15 min). Hráča si najprv „vezme“ (`announced`), pri výpadku Discordu ho vráti; bez bota ho len označí. Ručne vytvorený hráč v dev DB nech má `announced=True`, inak príde správa Getherovi.
- **Tlačidlo Schváliť v Discorde** (Gether 20. 10. 2026: „do discord správy pridať button ‚schváliť‘“; `accounts/discord_interactions.py`, `/api/discord/interactions/`): Ed25519 podpis cez `DISCORD_PUBLIC_KEY` (zlý alebo starší ako 5 min 401, bez kľúča 404 a v správe je len odkaz). Schváli len ID z `DISCORD_ADMIN_IDS`. `custom_id` je podpísaný `DJANGO_SECRET_KEY`, takže tlačidlo z dev PC produkčného hráča neschváli. Poradie nastavenia: kľúč do `.env`, nasadiť, až potom Interactions Endpoint URL v Developer Portáli. Dev `.env` je bez kľúča.
- **Správa schválenému hráčovi:** `approval_changed()` nastaví `welcome_due`, worker pošle raz s odkazom na `/marches`. Nie pri `auto_approve`, bez Discordu ani s vypnutými správami (`remind_discord`).
- **Automatické schvaľovanie** (`PlayerSettings.auto_approve`, `PUT /api/kvk/reviewers/auto-approve/`; Gether 12. 10. 2026: „dočasne to chcem nechať otvorené a časom zavriem“): len noví hráči z Discordu a bez správy; čakajúcich ani vrátených nemení. Každé prostredie má vlastný stav (snapshot tabuľku maže).
- **Stránka `/players`** (Gether 20. 10. 2026; len superadmin; `pages/players/`, texty mimo slovníkov; `/account#hraci` presmeruje): `GET /api/kvk/reviewers/`, `PATCH /api/kvk/reviewers/<id>/` s `approved`, `reviewer`, `evaluation_settings`, `violations_manager`, `inactive`. Čakajúci sú vždy hore; prepnutý riadok neodskočí, kým sa nezmení filter; `issues` = počet červených marchov.
- **Neaktívny** (Gether 20. 10. 2026: „zneviditeľním určitých hráčov v zozname“) hráča skryje **len v tomto zozname** a vynechá z „Bez prihlášky“ na `/kvk`. Schválenie, R4, marche ani správy nemení.
- **R4** = `Player.kvk_reviewer`, platí len schválenému (`private_images.can_review`): vidí všetky prihlášky, marche a Top 5 equip.

## Marche (`/marches`)
- **Záložky** (Gether 27. 10. 2026: „prázdne /marches mi dá moje marche“): bez parametra **Prehľad marchov** (vlastné, `pages/account/marches.ts`), `?tab=account` **Prehľad účtu**, `?tab=players` alebo `?player=` **Marche hráčov** (`pages/players-marches/`). Staré `?tab=overview` a `?tab=moje` presmerujú, správy bota ich ešte môžu mať.
- `March` a `KvkSignup` dedia `ArmyFields`; výbavu overuje `BuildSerializer` (`accounts/army.py`), `current_of()` mu dá uložený stav. Najviac `MAX_MARCHES` 10 (Gether 12. 10. 2026). Typy: pechota, jazda, lukostrelci, leadership, siege (`engineering`), garrison, rally (`conquering`); **zber a barbari zrušené** (Gether 11. 10. 2026).
- **Žiadne screenshoty** (Gether 12. 10. 2026: „žiadne screenshoty a všetko sa dá naklikať“ – nevracať). Zvyšky súborov v `PRIVATE_MEDIA_ROOT` maže denný `sweep_files` (`accounts/cleanup.py`).
- **API:** `/api/me/marches/` (GET, POST, PATCH `{public}`), `/api/me/marches/<id>/`, `/api/me/marches/order/` (`{ids}` = všetky vlastné presne raz, inak 400 a nič sa nepohne), `/api/marches/` (marche hráčov).
- **Kto vidí** (Gether 11. 10. 2026: „checkbox či pre všetkých alebo len pre R4“, „len prihlásení, nie verejnosť“): `Player.marches_public`, predvolene nie. Schválený hráč vidí vlastné a verejné marche schválených, R4 a superadmin všetkých schválených.

### Editor
- `shared/march-fields.ts`: najprv typ, až potom commanderi (Gether 13. 10. 2026: „najskôr meta jazda, potom jazda, potom leadership a potom zvyšok“ – `pickerGroups()`). Skilly = štyri číslice 1–5, `5555` = expertise. Commander môže byť v marchi len raz: výber toho z druhého miesta ich vymení aj so skillmi (API `secondary: same`, starší uložený march ostáva).
- `pages/players-marches/build-editor.ts` (`BuildEditor`), otvorí sa hneď po uložení nového marchu: výbava 8 slotov s crit a iconic I–V (nový zlatý kus má iconic I, Gether 13. 10. 2026), armamenty, bonusy ATK/DEF/HP/All DMG s jedným desatinným miestom. ATK, DEF a HP server vyžaduje pri uložení výbavy, prázdne All DMG = 0.
- **Armamenty ako v hre** (Gether 1. 11. 2026: „tak isto ako je v hre, tú grafiku vyberania armamentu“): koleso podľa `ARMAMENT_WHEEL` v `core/armory.ts`. Ikony sú **naše** (`scripts/build-icons.mjs`), nie grafika Lilith.
- **Inscriptions:** najviac 2 na armament, spolu 8 (Gether 12. 10. 2026), z nich najviac 1 zlatá alebo modrá (`MAX_RARE_PER_PIECE`, Gether 3. 11. 2026; jedno pravidlo `rare_excess()` v `guides/armory.py`). Len inscriptions zvolenej formácie a common. Počty farieb ráta server z naklikaných; starší march bez naklikaných si drží zadané počty. `manage.py count_rare_excess` vypíše staré porušenia.
- Neuložené zmeny (`BuildEditor.dirty`) sa porovnávajú v tvare, ktorý posiela Uložiť, takže nedotknutý editor sa nepýta. Druhý Esc v Chrome a gesto späť v Androide zatvoria dialóg bez `cancel` – preto sa znova otvorí s otázkou.
- Na mobile sa počas písania v hľadaní skryje pás Uložiť / Zrušiť, inak klávesnica zakryje nájdené predmety.

### Katalóg a výber commanderov
- **Katalóg** (Gether 12. 10. 2026: „mať v databáze všetky equipy, všetky typy formácií a ich inscriptions“) sú dáta v kóde `backend/guides/armory.json`, zapisuje ich `manage.py fetch_armory` (codexhelper.com, meta-rok.com), web číta `GET /api/armory/`. Nie je v mesačnej `kd-meta-update` – pri novom predmete treba príkaz spustiť.
- **Iba formácie s ikonou** (Double Line, Line, Staggered a Testudo ju nemajú – Gether). Wedge, Pincer a Delta majú dve sady inscriptions, ale sú to stále jedna formácia (Gether); druhú sadu Delty drží `KNOWN` vo `fetch_armory`, kým ju meta-rok.com nemá.
- **Commanderi** `backend/guides/roster.py` (Gether 11. 10. 2026: „všetkých zo season 1 2 3 4, okrem zlatých kľúčov a gathering commanderov“): `ROSTER` + commanderi z návodov − `EXCLUDED`. `GET /api/commanders/marches/` vracia `name`, `icon`, `pick`, `troop`, `meta`; `pick: false` sa neponúka, ale starý march si ho drží. **Charles Martel a Pelagius ostávajú vonku** – Gether 11. 10. 2026 výnimku nechce.
- Nový commander z mesačnej aktualizácie potrebuje riadok v `TROOPS` (stráži test) a v `frontend/src/app/pages/skins/roster.ts`. Portréty: `manage.py fetch_commander_icons --roster`. „Nájdi pár“ na `/guides` ostáva len meta (`core/hidden-commanders.ts`).

### Karta marchu
- `shared/march-build.ts` (`MarchBuild`) je jediná karta všade. Gether 12. 10. 2026: „nech to nevyzerá ako meta-rok“, „čo najmenej textu“, „rozmiestnenie equipu ako v hre“, „crit a iconic presne ako v hre“ (`shared/gear-grid.ts`).
- Crit ikona všetkých kusov = **typ marchu** (Gether: „krity podľa typu marchu“; `marchTroop()`, rally a garrison podľa jednotiek, ktorým výbava dáva najviac). Dosiahnuté sety píše `shared/set-bonuses.ts`.
- **Predvolene kompaktná** (Gether 13. 10. 2026: „skryť všetky %, … malé tlačidlo detail ukáže všetko“). Vlastný march má na širšej karte bonusy armamentov ako pruhy aj bez Detailu (`shared/stat-bars.ts`).
- Prázdna výbava alebo armamenty (Gether 12. 10. 2026: „daj červeným“; `emptyParts()`) majú na vlastnej karte a v editore červené odkazy. Ostatní hráči nič červené nevidia.
- Karty sú v stĺpcoch podľa šírky (Gether: „na ultrawide aj 3–5 stĺpcov“, „nemusí byť roztiahnuté na celú obrazovku“).
- **Zápis, ktorý najprv číta riadok** (`march`, `signup`, fórum, eventy, poznámky), má `@writes_in_turn` (`config/api.py`): celý beží v jednej transakcii so zámkom, inak PATCH vrátil march, ktorý druhá karta medzitým zmazala. Nie na pohľady, ktoré volajú Discord alebo spracúvajú súbor.
- **Marche hráčov:** karty sú zatvorené (Gether 11. 10. 2026: „spraviť otváracie, rolovacie“), zoradenie Najnovšie / Počet marchov / Meno, superadmin aj Najviac chýb. Typ a commander (`?cmd=`) musí spĺňať ten istý march. `?player=<id>` ukáže jedného hráča; koho návštevník nevidí, o tom dostane len vetu bez mena. **Porovnať s mojím** (`compare-dialog.ts`, pravidlá `compare.ts`, texty mimo slovníkov): dva marche v stĺpcoch, bez bodov, víťaza a chýb pre vyhodnocovanie; výbava oboch sa ráta pre jednotky marchu druhého hráča, doplnky nemajú poradie, dialóg drží stav z otvorenia.

### Prehľad účtu
- `account-overview.ts`, Gether 22. 12. 2026: „taký riadny showcase všetkého, čo mám“, „ten, čím sa má človek pýšiť“. VIP, power, KP, najvyšší acclaim a všetky marche v rovnomerných radoch (`columns.ts`: 7 = 4 + 3, nie 6 + 1).
- **Nevracať:** pás trofejí, commanderov s expertise a najlepšie kúsky („toto daj preč“) ani farbu a ikonu podľa typu jednotiek („netreba typ jednotiek, to všetci poznajú podľa commanderov“).
- **Obrázok na pochválenie** kreslí canvas v prehliadači hráča (`showcase-dialog.ts`, `showcase-image.ts`), nič nejde na server. Nový prvok karty doplň aj do obrázka.
- Pozadie je mapa dizajnu `--art-map` zo skriptov `tools/overview/war_map.py` a `tools/overview/maps.py` – meň skript, nie SVG. Vrstva siaha nad záložky, preto má `pointer-events: none` (inak sa zo záložky nedá odísť).

## Čo je na marchi zle (červený rám)
- Jedno pravidlo: `march_checker()` v `accounts/pair_check.py` vracia `PROBLEMS`, na webe `marchHasProblem()` (`core/kvk-api.ts`). Z neho je rám karty, „Na opravu“ na `/marches`, `/account` a `/players` aj správa bota.
  - `pair_problem` (`solo`, `unknown`; `pair_hint.swap` = hodnotí sa opačné poradie) a `formation_problem` len pri typoch, ktoré sa počítajú;
  - `stats_problem` (bonus nad stropom), `gear_problem` (chýba výbava alebo armamenty) a `inscription_problem` (dve zlaté alebo modré) pri každom type.
- **Vidí to iba hráč pri svojich marchoch a superadmin**; pri KvK prihláške bonusy a inscriptions aj R4.
- **Hráč nikdy nedostane body, tabuľku párov ani iných partnerov** (Gether 14. 10. 2026: „nie, len čo je zlé“) – ani v API, ani v správe bota.
- **Strop bonusov** (Gether 19. 10. 2026: „14 % atk, def, HP a 8 % all dmg, akonáhle niekto prekročí, červené upozornenie“): `ARMAMENT_CAPS`. HP a All DMG sa **delia o 4 armamenty** (Gether 22. 12. 2026: každý dá 3,5 % HP alebo 2 % All DMG, nikdy nie 14 a 8 naraz; `SHARED_ARMAMENTS`, `PER_ARMAMENT`). Zmena = `pair_check.py` **aj** `core/kvk-api.ts`. Vyššia hodnota sa uloží, vyhodnocovanie ju zníži na možné.
- **Upozorniť hráčov na chyby** (Gether 14. 10. 2026: „hromadné odoslanie discord správy … kde je chyba a čo by mal zmeniť, s linkom“; len superadmin, na `/players` a `/marches`): `shared/march-notices.ts`, `GET/POST /api/marches/notices/`, `accounts/notices.py`. Náhľad ukáže presný text; hráč s vypnutými správami sa vybrať nedá, už upozornený na to isté (`fingerprint`) je odškrtnutý. Worker marche tesne pred odoslaním znova skontroluje a nikdy neposiela dvakrát. Záznamy `MarchNotice` 30 dní.
- `/api/auth/me/` počet chýb zámerne nevracia (volá sa na každej stránke) – `/account` si načíta vlastné marche.

## Prihlášky na KvK (`/kvk`)
- Stránka sa volá „KvK rally / garrison“ (Gether 3. 11. 2026: „nech to neriešia obyčajní hráči“). **Žiadne kolá, termín ani nadpis prihlasovania** (Gether 11. 10. 2026: „nech to nemusia rally a garrisoni vypĺňať každé jedno KvK“, 20. 10. 2026: „nesluzi to na nic“). Prihláška platí, kým ju nezruší hráč alebo superadmin, alebo kým hráč nezmaže účet.
- `KvkSignup`: rola rally / garrison, `slot` 1/2 (Gether 22. 10. 2026: „každému hráčovi 2x rally a 2x garrison“), typ jazda / pechota / lukostrelci (povinný), armáda **presne ako march** (Gether 12. 10. 2026) a poznámka. Po zrušení prvej sa druhá posunie na jej miesto, nech prvú zmaže ktokoľvek (signál `_second_signup_moves_up`).
- **API:** `GET /api/kvk/`; `/api/kvk/signup/` – PUT formulár, PATCH výbava, DELETE `?role=&slot=&id=`. Web posiela `id` zobrazenej prihlášky; ak je na tom mieste medzitým iná, 409 `moved` (dvojklik alebo druhá karta nesmú zmazať ani prepísať posunutú). Vedenie: `GET /api/kvk/signups/`, superadmin `DELETE /api/kvk/signups/<id>/`.
- **Dotazník** (Gether 20. 10. 2026: „Koľko dávam do KvK“, „Kedy som online“; „čisto LEN pri vypĺňaní prihlášky“): `budget` (jedna zo 4, Kč orientačne natvrdo v i18n) a `online` (viac z `KVK_ONLINE`). **Jeden pre všetky prihlášky hráča** („jeden dotazník sa ráta potom k obom možnostiam“), uloženie ho zapíše do každej. Chýba → `kvk_survey_missing` a červený „!“. Vidí ho hráč, R4 a superadmin.
- **Z marchu:** vo formulári Vyplniť z marchu (`pages/kvk/from-march.ts`), v editore Načítať z marchu (`BuildEditor.sources`). Je to jednorazová kópia, neskoršia zmena marchu prihlášku nemení.
- **Rozpísaný formulár** (`KvkForm.dirty`): prepnutie roly, prihlášky ani záložky nič nezahodí a nepýta sa – formulár pod zoznamom ostáva na stránke skrytý. Pýta sa až odchod zo stránky.
- **Zoznam Prihlášky** (`?tab=signups`, R4 a superadmin; `pages/kvk/kvk-signups.ts`): **jedna karta na hráča** (Gether 11. 10. 2026: „zlúčme to do jedného kontajnera“), zatvorené karty (Gether 20. 10. 2026). Filtre rola, jednotky, commander, online (`?online=`), počty rátajú hráčov, nie prihlášky. `?player=` otvorí kartu a raz k nej odroluje, nie pri späť/dopredu.
- Nad zoznamom **Top 5 podľa výbavy** pre každý typ jednotiek (Gether 23. a 29. 10. 2026; `pages/kvk/top.ts`), bez páru a skillov. Pod ním „Bez prihlášky“ (`unsigned`) – týmto hráčom sa nič neposiela.
- **Kto je kedy online:** zbalená tabuľka hráčov podľa času z dotazníka a roly; sleduje filter commandera a jednotiek, klik na číslo nastaví rolu a čas. „Nikto“ = medzera, „Na zavolanie“ nikdy; koľko hráčov dotazník nemá, je pod ňou.
- **Kopírovať pre Discord** (`pages/kvk/roster-text.ts`): presne to, čo ukazujú filtre – meno v hre, commanderi, formácia. Nikdy poznámky, Discord meno, bonusy ani dotazník (časy online v texte čakajú na Gethera). Markdown a `@` hráčov sú ošetrené, aby nikoho neoznačili; časti po 1900 znakov.

## Vyhodnocovanie KvK (`/evaluation`)
Gether 13. 10. 2026: Excel „KVK Requirements“ na webe, „nie 1:1 kópia, vylepši to“, „najdôležitejšia je power – kto má 100 M, nemôže mať len 2–3 marche“.

### Prístup a API
- **Odhad acclaimu** (bez query) a **Premenné** (`?tab=settings`): superadmin a schválení hráči s „Vyh. nastavenia“ (`Player.evaluation_settings`). Hráč s prepínačom vidí a mení len schválených.
- **Požadovaný acclaim** (`?tab=overview`): **každý schválený hráč** (Gether 23. 10. 2026: „spoj požadovaný acclaim do schválený“ – samostatný prepínač nevracať).
- **Top 5 equip** (`?tab=equipment`): R4 a superadmin.
- `/api/evaluation/` + `settings/`, `players/`, `players/<id>/`, `overview/`, `equipment/`, `changes/` (`accounts/evaluation_views.py`). Premenné, páry aj formácie sa ukladajú nad verziou z GET; medzitým zmenené inde = 409 `stale`.
- Kód `pages/evaluation/`: výpočet beží v prehliadači (`scoring.ts`), predvolené hodnoty s pôvodom sú v `settings.ts`, texty v `texts.ts` (mimo slovníkov kvôli bundlu). Premenné sú JSON v `EvaluationSettings`, údaje hráča v `PlayerEvaluation`.

### Skóre marchu
- March = (výbava × 0,75 + armamenty × 0,25) × pár / 100 × skilly. **100 bodov** = „všetko lvl 5 iconic, crit, maximálne staty na armamentoch a 4 zlaté inscripty“ (Gether 3. 11. 2026); armamenty nikdy nemajú viac ako 100.
- **Výbava** sa ráta z kusov (rarita, crit, iconic), kalibrované na tiery Excelu. **Bonusy armamentov:** 100 % = ATK + DEF + lepší z HP a All DMG na strope (nie súčet všetkých štyroch). Kľúče `combatMax` a `inscMax` v `settings.ts` výpočet nečíta.
- **Inscriptions po armamentoch** (Gether: „4 zlaté a 3 biele … stále maximum 100“): zlatá alebo modrá + biela, spolu najviac najvyšší tier. Tier list `DEFAULT_INSCRIPTIONS`: S 50 / A 40 / B 30 / C 20 / D 5 (Slim: „Charge je na úrovni zlatej“).
- **Páry sú tabuľka v DB** `guides.CommanderPair` (Gether: „json na commanderov nie je dobré riešenie, … databázovo“) – mení sa v Premenných alebo v Django admine bez deployu. Každé poradie je vlastný riadok (Slim: „achilles ivan je lepší ivan achilles“). Pár mimo tabuľky, s 0 bodmi alebo bez sekundárneho sa **nehodnotí** a nezaberie miesto.
- **Formácie commanderov** `guides.CommanderFormation` (Slim: „nastaviť každého commandera, akú má mať formáciu“), najviac 2 na commandera; march v inej formácii, než má jeho primárny, má armamenty × `formations.wrong` (0,8).
- **Skilly:** 0,3 + 0,7 × pripravenosť^1,5, oba commanderi rovnako (Slim: „váha primary/secondary je zlá“). `pairs.from5511` = commanderi, ktorí majú takmer plné body už od 5511 (Ivar 91 %).
- Počíta sa **X najsilnejších** marchov (predvolene 5) započítaných typov, nie prvých v poradí hráča (Gether 16. 10. 2026: „berme prvých 5 najsilnejších“). Typy a počet sú v Premenných, server ich číta cez `pair_check.counting()`.

### Požadovaný acclaim
- Gether 23.–26. 10. 2026: „power a počet marchov bol najdôležitejší faktor“, „čo najviac fér, kľudne všetko prepíš“. Výpočet (`evaluate`): `acclaim.benchmark` (5,6 M) × (power / ref. power)^1,35 × (marche / max)^0,8 × kvalita ±20 % + prirážka; potom T4 −11 %, ručná úprava, minimum 200 000.
- **Prečo krivky:** nafitované na výsledky KvK 57 hráčov. Súčet skóre, váhy aj priamka power vychádzali nespravodlivo (kvalita dobehla chýbajúce marche, slabí hráči dostali nesplniteľné číslo) – nevracať.
- **Odporúčaná power** je jedno číslo na počet marchov (66 / 72 / 82 / 93 / 105 M), **rovnaké pre všetkých** (Gether 26. 10. 2026: „pre počet marchov mal byť rovnaký“). V tabuľke je power, na ktorú stačia započítané marche (Gether: „na 3 marche nemá mať odporúčanú power 104“). Jej ručná úprava je zrušená (Gether 3. 11. 2026: „zavadza“); stĺpec `power_bonus` ostal, web ho nečíta.
- Chýbajúce marche, ktoré očakáva power hráča, sa rátajú – vysoká power s málo marchmi je chyba hráča.
- **Prirážka** `power.excess`: 100 000 za každý milión nad odporúčanú (Methiu 4. 11. 2026: „malá penalizace … není likvidační“), × `power.missed` 2 pri zaškrtnutom „Nesplnil“ (`missed_last`); to hráči nevidia.
- **Prepínač „Rátať s power“** (Gether 13. 10. 2026: „checkbox na rátanie s power a bez neho“). Pozor: Zverejniť pošle to, čo prepínač ukazuje – vypnutý dá hráčom čísla bez power. Hráč bez zadanej power sa ráta s odporúčanou.
- **Ručná úprava** `acclaim_bonus` (Gether 1. 11. 2026: „flat 2 M acclaim navyše alebo menej“) sa pripočíta po T4. Hráč ju samostatne nevidí.
- **Aktuálny acclaim** `current_acclaim` (Gether a Slim 30. 11. 2026: „koľko má kto splnené percentuálne“): stĺpec Splnené, červená pod 100 %, zelená od 100 % (`donePercent`, `doneColour` v `overview.ts`). Vidia ho aj hráči („to je motivačné“) a je živý, nie z času zverejnenia; 0 = palec dole.

### Zverejnenie, tabuľka, história
- **Zverejnenie** (Gether 14. 10. 2026: „čisto výsledná tabuľka na prehľad pre hráčov, nič editovateľné“): odhad sa ráta z dát, ktoré hráči nesmú dostať (páry, premenné), preto tlačidlo uloží hotové riadky do `EvaluationSettings.overview`. Pred uložením stránka načíta čerstvé dáta; ak sa čísla líšia od obrazovky, nezverejní nič. Zmena premenných sa hráčom prejaví až novým zverejnením. Hráči vidia aj power a odporúčanú power ostatných.
- **Rýchle filtre** `?f=fix|nopower|over|missed`. „Na opravu“ sa ráta z tabuľky a neuložených Premenných (`marchToFix`: pár, formácia, strop, inscriptions), preto sa môže líšiť od `/marches` – prázdnu výbavu neráta.
- **Zámerne nie sú:** skóre ako stĺpec (Slim: „interný počet“ – je v detaile riadku), progres a fond FBP (Gether: „daj preč“), súčet acclaimu (Gether: „to ma nezaujíma“).
- Bez rolovania do strany: pri užšom obsahu je hráč karta (container query `ev-results`). Vysvetlivky „i“ sú `tip.ts`.
- **História** `EvaluationChange` (`accounts/evaluation_history.py`; Gether 24. 10. 2026: „históriu len pre mňa“ – vidí ju len superadmin): premenné, páry, formácie, údaje hráča (aj power, ktorú si zmenil sám) a zverejnenia; 180 dní.
- **Top 5 equip** (Gether 19. 10. 2026: „chcem vedieť, kto sa hodí najviac na rally / garrison“; `equipment.ts`): najlepší kus každého slotu zo všetkých marchov a prihlášok hráča, alebo celá výbava jedného marchu, keď má viac (set by sa skladaním rozbil); formácia z marchu s najlepšími armamentmi. API neposiela páry, power ani acclaim.
- **Preklik** `?player=<id>` medzi `/marches`, `/evaluation` a `/kvk` je len filter toho, čo API návštevníkovi dá; odkaz sa ukáže podľa `Auth.canEvaluate`.

## Priestupky (`/violations`)
- Gether 18. 11. 2026: „pridávanie priestupkov … s nejakým časom a stupňovaním a časovým resetom, všetko dynamické a nastaviteľné“; striky („prvý priestupok 1 týždeň kick z Ali, druhý kumulatívny 2 týždne, tretí zero, ale po skončení priestupku sa to resetuje za X času“). Kód `accounts/violations.py`, `pages/violations/`.
- `Violation` = hráč, deň, dôvod, kto pridal; len schválenému hráčovi, nie do budúcnosti, ten istý deň a dôvod len raz (400 `twice` – dvaja správcovia naraz). **Strike sa neukladá**, počíta ho `standing()` (za posledným strikom ostáva posledný): priestupok do konca trestu + `reset_days` je ďalší strike, neskorší znova prvý. Dlhší bežiaci trest beží ďalej aj po novom striku. Zmena pravidiel preto platí hneď aj spätne.
- **Pravidlá** `ViolationSettings` (striky s trestom v dňoch, 0 = bez času; `reset_days`, `keep_days`, popis) mení **len superadmin**. `keep_days` (365) nesmie byť kratšie ako najdlhší trest + reset; staršie priestupky maže worker denne.
- **Prehľad** pre každého schváleného: `GET /api/violations/board/` **bez dôvodov**. **Správa** (`?tab=manage`): superadmin a schválení hráči s prepínačom „Priestupky“ (`Player.violations_manager`) – `/api/violations/`, `/api/violations/<id>/`; `/api/violations/settings/` zapisuje len superadmin.

## Fórum (`/forum`)
- Gether 25. 10. 2026: „spoločná inkognito roomka … nikto nevedel, kto čo pridal“, „nech tam nie je spam“. V menu len pre prihlásených, čítať a písať môže cez odkaz ktokoľvek. Kód `accounts/forum_views.py` (`/api/forum/`, `/api/forum/<id>/`, `/api/forum/posts/<id>/`), `pages/forum/`, vlákno `?thread=<id>`.
- **Anonymita:** `ForumThread` a `ForumPost` nemajú väzbu na hráča (stráži test), len text, čas a číslo „Anonym N“. Vlastné správy, číslo vo vlákne, lajky a čas poslednej správy pozná iba podpísaná cookie (názov KD + `_forum`, neprihlásený `_forum_guest`; 90 dní, viazaná na používateľa). Iný prehliadač = nový anonym. Zmazanie účtu príspevky nezmaže.
- **Pod menom** (Gether 12. 11. 2026: „by default píše človek anonymne, ale vie si prepnúť togglom“): jediná výnimka, `ForumPost.signed_by`. Len pre `may_post`, po načítaní stránky vždy vypnuté. Taká správa má alias 0, aby neprezradila, ktorý Anonym N je ten istý hráč. Neprihlásený dostane meno bez avatara – jeho URL obsahuje Discord ID.
- **Kto maže a upravuje** (Gether 25. 10. 2026): správu jej autor, vlákno zakladateľ, superadmin všetko (bez toho, aby videl autora). Upravuje len autor, podpísanú správu len kým je schválený (`may_post`). Pripína len superadmin. Django admin fórum zámerne nemá.
- **Spam:** 5 min medzi správami (superadmin bez pauzy), `website` a `elapsed` ako pri registrácii, `ForumIpThrottle` 20/h, `LikeThrottle` 120/h, `EditThrottle` 120/h (úpravy a mazanie, superadmin bez limitu), neprihlásený bez odkazov aj pri úprave, na celé fórum `BUSY_POSTS` a `BUSY_THREADS` za hodinu. IP je len v pamäti. Zmena = Ochrana údajov, časť Bez prihlásenia.
- Vlákno sa pýta každých 10 s, zoznam 30 s, počet nových pri „Fórum“ v menu každú minútu (`core/forum-unread.ts`; prečítané drží len prehliadač). Chat nemá vlastný scroll, pole na písanie je `sticky` dole a na mobile sa posunie nad klávesnicu (`keepVisible`).

## Sieň slávy (`/hall-of-fame`)
- Gether 28. 10. 2026: „kde budú určití naši hráči vyznamenaní“. Kód `accounts/hall.py`, model `HallEntry`, `pages/hall/`. **Len pre schválených hráčov**, aj položka v hlavnom menu a upútavka `pages/home/hall-teaser/` („uvidia to len prihlásení a overení“). Upravuje superadmin na `?tab=edit`.
- **Vzhľad** je rytiersky turnaj (Gether 28. 10. 2026, vybraný z 10 návrhov) – `tools/hall/tournament.py`, `hall-tournament.scss`; to je `dusk`, ostatné dizajny majú scény z `tools/hall/scenes.py` a tokeny `--hall-*` (`docs/dizajny.md`). Pozadie je celá stránka („splývalo by to“). Klauni sú z `tools/hall/cutout.py`, zdrojový obrázok nie je v gite. Aréna a kolonáda sú zrušené, nevracať.
- **Kategórie a miesta** (`PLACES`): Ničiteľ pevností 5, Top KP 5, Najlepšia výbava 3, zero 3, maskoti 2, ostatné 1 (Gether: „vždy bude len 1 top hráč za kategóriu“). KvK Leader má v kóde `diplomat`. Zero sú tri **rovnocenné** náhrobky bez poradia („nech je to equal“). Zástava s najviac menami stojí v strede (Gether 29. 10. 2026; `centreOut`).
- **Bez dôvodov** (Gether 7. 11. 2026: „dať preč dôvody“); stĺpce `note_sk` a `note_cs` ostali. `count` je voľný text; KP sa ukazuje ako v hre „2.3B“ (Gether; `shortKp`), pevnosti bez slova „pevností“.
- Nová kategória = choice v modeli (migrácia), `PLACES`, `HONOURS` a `HALL_ICONS` v `hall-data.ts`, texty vo všetkých jazykoch.
- **Zmenené inde:** editor posiela pri mieste, fotke a najlepšej výbave `?seen=<version>` (z `GET /api/hall/`, len superadmin); iná verzia = 409 `changed` a editor načíta aktuálny stav. Bez `seen` (skill) sa zapíše tak, ako príde.
- **API:** `GET /api/hall/`, `PUT|DELETE /api/hall/<kategória>/<miesto>/`, `POST|DELETE /api/hall/<kategória>/<miesto>/photo/`, `PUT /api/hall/<kategória>/` = celý rebríček naraz, fotku presunie `photo_from` (používa ho skill `/prepis-top-forty`). GET potrebuje schváleného hráča – admin prihlásený heslom bez hráča dostane 403.
- **Fotky sú osobné údaje:** `PRIVATE_MEDIA_ROOT/hall`, nikdy `MEDIA_ROOT` ani git; WebP bez EXIF, servírujú sa len schváleným. Zmažú sa s miestom aj s účtom, sú v `_private.tar.gz` týždennej zálohy. Maskoti a zero fotku nemajú.
- **Týždeň Ničiteľov pevností** (Gether 7. 11. 2026: „zverejniť posledný týždeň na Discord … @everyone … disabluj edit top fortov, kým sa neuloží do archívu“, „akýkoľvek počet up to 5“): `HallFortsWeek`, `PUT /api/hall/forts/week/` (pondelok – nedeľa), `POST /api/hall/forts/publish/`, `POST /api/hall/forts/archive/`.
  - Zverejní sa raz cez `DISCORD_HALL_WEBHOOK_URL` ako jedna karta („prví traja vedľa seba a 4, 5 pod nimi“), **nikdy nie s fotkou siene** (nie sú verejné). Potom každý zápis do `forts` vráti 409 `published`, kým sa neuloží do archívu; ten kategóriu vyprázdni a odomkne.
  - Editor posiela, čo ukazuje (`seen`); medzitým zmenené = 409 `changed`. Po 502 s `uncertain` sa pozri do kanála, správa mohla odísť.
- **Najlepšia výbava** (`equipment`, 3. 11. 2026): miesto = typ jednotiek (pechota, jazda, lukostrelci – `EQUIPMENT_TROOPS`), nie poradie. Editor ju naplní tlačidlom Načítať z Top 5 equip (`equipment-winners.ts`). Hráči dostanú len mená a typ, nikdy body ani výbavu.
- **Sieň legiend** (`HallArchive`, `HallArchiveEntry`, 3. 11. 2026): superadmin uloží sieň pred prepísaním; `/api/hall/archive/`, `/api/hall/archive/<id>/` (PATCH názov a dni, Gether 16. 11. 2026). Len mená a počty, **bez fotky a väzby na účet** – ostanú aj po zmazaní účtu, kým archív nezmaže superadmin (Ochrana údajov to hovorí).

## Reakcie na obrázky
- Gether 4. 11. 2026: „likes a srdiečka, hráči budú môcť pridávať“, „mne ako superadminovi daj možnosť pozrieť si, kto tie reakcie dal“. `accounts.Reaction` (jedna z každej na hráča, druhý klik ju zruší), `GET/POST /api/reactions/<target>/` (`accounts/reaction_views.py`), web `pages/home/intro/reactions.ts`.
- Ciele sú len z `reaction_targets()` (`joke` v balíku KD). Počty vidí každý, mená (`who`) iba superadmin. Zmažú sa s účtom.
