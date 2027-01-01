# Monitoring

Jak poznáme, že staging (https://team-1.vsepractical.applifting.dev) nefunguje, dřív než uživatel. Monitoring má tři díly:

| Díl                                          | Nástroj                      | Issue |
| -------------------------------------------- | ---------------------------- | ----- |
| Dostupnost, plánované úlohy, stavová stránka | Better Stack Uptime (zdarma) | #1140 |
| Chyby a výkon                                | Sentry                       | #1141 |
| Logy s ID požadavku                          | logy kurzu + `nestjs-pino`   | #1142 |

## Endpointy backendu

Veřejné, bez přihlášení a bez rate limitu; odpovědi se necachují.

| Endpoint                | Odpověď                                                                                                  | Kdo ho volá                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `GET /api/health`       | 200 `{ status: "ok", version, uptimeSeconds }`                                                           | healthcheck kontejneru, monitor |
| `GET /api/health/ready` | 200 `{ status: "ok", database: "up" }`, při výpadku databáze 503 `{ status: "error", database: "down" }` | monitor Better Stacku           |

- `version` je commit, ze kterého se image postavil (`CI_COMMIT_SHA` z `deploy.yml`); lokálně `local`. Podle něj ověříte, že deploy doběhl.
- `/api/health` říká jen „proces běží“. Healthcheck kontejneru (`docker-compose.yml`) volá schválně tenhle, ne `/ready`: výpadek databáze nemá restartovat backend.
- Databáze, která neodpoví do 3 s, se počítá jako nedostupná.

Postup při incidentu najdete v příručce [Výpadek při otevření přihlášek](../apps/backend/benchmarks/README.md#výpadek-při-otevření-přihlášek).

## Better Stack

Bezplatný plán: 10 monitorů, heartbeaty, 1 veřejná stavová stránka, kontrola po 3 minutách, upozornění e-mailem a do Slacku. Účet je týmový; přístupy má tech lead.

### Monitory

| Monitor            | Typ                        | Nastavení                                                                                      |
| ------------------ | -------------------------- | ---------------------------------------------------------------------------------------------- |
| Frontend           | URL je dostupná            | `https://team-1.vsepractical.applifting.dev`                                                   |
| Backend a databáze | Klíčové slovo v odpovědi   | `https://team-1.vsepractical.applifting.dev/api/health/ready`, klíčové slovo `"database":"up"` |
| SSL certifikát     | volba u monitoru frontendu | upozornit 14 dní před vypršením                                                                |
| Rušení náhradníků  | Heartbeat                  | perioda 1 h, tolerance 15 min (viz níže)                                                       |
| Zálohy databáze    | Heartbeat                  | perioda 30 min, tolerance 15 min                                                               |

U každého monitoru: kontrola po 3 minutách, ověření z víc regionů, incident až po potvrzení z druhého regionu (méně planých poplachů).

### Heartbeat plánované úlohy

Backend jednou za hodinu ruší náhradníky v termínech, které už začaly (`WaitlistExpiryScheduler`). Běží na časovači uvnitř procesu: když se zasekne, backend dál odpovídá a uptime monitor nic nepozná. Proto úloha po každém běhu pošle ping:

- úspěšný běh → `GET <WAITLIST_EXPIRY_HEARTBEAT_URL>`
- chyba → `GET <WAITLIST_EXPIRY_HEARTBEAT_URL>/fail` (Better Stack hned otevře incident)
- žádný ping déle než perioda + tolerance → incident

Bez proměnné (lokálně, v testech) se nic neposílá; nedostupný Better Stack běh úlohy neshodí.

Stejně hlásí každý běh i zálohování databáze (`DatabaseBackupScheduler`, `BACKUP_HEARTBEAT_URL`, viz [`ZALOHY.md`](ZALOHY.md)).

### Stavová stránka

Veřejná stránka Better Stacku s monitory Frontend a Backend a databáze (heartbeat je interní). Ukazuje historii dostupnosti za 90 dní a probíhající incidenty.

### Upozornění

E-mail všem členům týmu v Better Stacku, volitelně týmový Slack. Incident potvrdí (acknowledge) ten, kdo ho řeší, aby upozornění nechodila dál.

### Nastavení od nuly

1. Založte účet na betterstack.com (týmový e-mail) a pozvěte členy týmu.
2. Vytvořte monitory podle tabulky výše.
3. Vytvořte heartbeat „Rušení náhradníků“ a jeho URL uložte do GitHub Secret `WAITLIST_EXPIRY_HEARTBEAT_URL` (Settings → Secrets and variables → Actions).
4. Spusťte workflow Build & Deploy (nebo počkejte na merge do `main`): `deploy.yml` URL předá do image backendu. Do 5 minut po startu by měl heartbeat přijmout první ping.
5. Vytvořte stavovou stránku a přidejte na ni oba veřejné monitory.

## Sentry

Chyby a výkon backendu i frontendu. Organizace `togena` na https://togena.sentry.io, data v regionu **EU (Frankfurt)**. Bezplatný plán Developer: cca 5 000 chyb měsíčně, tracing, 1 uživatel.

| Projekt           | Co hlásí                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| `togena-server`   | neošetřené výjimky a odpovědi 5xx (`HttpErrorFilter`), trace požadavků včetně dotazů do databáze |
| `togena-frontend` | neošetřené chyby, pády vykreslení, navigace (TanStack Router), replay kolem chyby                |

- Každá událost nese `release` = commit z `main` a `environment` (`staging`). Trace z frontendu pokračuje v backendu (hlavičky `sentry-trace` a `baggage` jdou jen na naše API).
- Očekávané chyby se nehlásí: 4xx z backendu (`AppException`, validace, příliš velké tělo požadavku) a na frontendu 4xx z API a chybějící oprávnění (`ForbiddenError`). Je to aplikace, která odpovídá podle návrhu.
- **Source mapy** se nahrávají při deployi (`SENTRY_AUTH_TOKEN` jako BuildKit secret, do image se nedostane). Frontend je veřejně neservíruje, stack trace v Sentry ukazuje původní TypeScript.
- **Vzorkování trace:** lokálně 100 %, v produkci 20 % (`SENTRY_TRACES_SAMPLE_RATE` / `VITE_SENTRY_TRACES_SAMPLE_RATE`, při deployi jako build arg v `deploy.yml`). Trace se posílají jako celé transakce (`traceLifecycle: "static"`), aby jimi prošlo čištění dat; SDK 11 by jinak posílalo spany průběžně a bez čištění.
- **Upozornění:** oba projekty mají výchozí pravidlo „Send a notification for high priority issues“ — e-mail členům organizace při novém issue s vysokou prioritou (Sentry → Alerts).
- **Testovací chyba:** přihlášený admin zavolá `POST /api/monitoring/test-error` (např. ze Swaggeru `/api/docs`); v Sentry se objeví „Sentry test error <čas>“. Ostatní dostanou 403.

### Co se do Sentry posílá a co ne

Aplikace zpracovává osobní a zdravotní údaje účastníků, často dětí. Proto:

- **Neposílá se:** tělo požadavku a odpovědi, hlavičky, cookies, query string (magic-link tokeny), parametry dotazů do databáze, lokální proměnné, e-mail, jméno ani IP uživatele (`dataCollection` v `shared/monitoring/sentry-options.ts` a `config/sentry.ts`; `scrubEvent` jako pojistka).
- **Tokeny veřejných odkazů** (odkaz akce, odkaz na podanou přihlášku, reset hesla) se v URL nahrazují textem `[token]` — v událostech, transakcích, breadcrumbs, parametrech route i v replay (`shared/monitoring/redact.ts`, `config/redact.ts`).
- **Posílá se:** chyba se stack tracem, metoda a URL bez query a bez tokenů, název route (šablona, např. `/apply/confirmation/$accessToken`), časy, ID uživatele.
- **Replay** jen kolem chyby (běžné relace se nenahrávají), všechny texty a vstupy maskované, obrázky a média blokované. Maskují se i atributy `href` (odkazy `mailto:` a `tel:`), `aria-label`, `title`, `alt` a `placeholder`.
- **Kliknutí v breadcrumbs** se zapisují jen jako cesta prvků (tag, ID, třídy), bez atributů jako `aria-label` se jménem účastníka.
- **User agent a IP** se ze spanů odstraňují.

### Nastavení od nuly

1. V Sentry (region EU) projekty `togena-server` (platforma Nest.js) a `togena-frontend` (React).
2. GitHub Secrets: `SENTRY_DSN` (DSN `togena-server`), `VITE_SENTRY_DSN` (DSN `togena-frontend`), `SENTRY_AUTH_TOKEN` (Organization Token: Settings → Auth Tokens).
3. Deploy; pak jako admin `POST /api/monitoring/test-error` a zkontrolovat, že issue má čitelný stack trace.
4. Lokálně: DSN do `apps/backend/.env` (`SENTRY_DSN`) a `apps/frontend/.env` (`VITE_SENTRY_DSN`); bez nich je Sentry vypnuté.

## Logy

Backend loguje přes `nestjs-pino` (`shared/logging/`): na stagingu jako JSON (jeden řádek = jeden záznam), lokálně čitelně. Logy stagingu jsou na https://logs.vsepractical.applifting.dev (login `team-1`, heslo má tech lead).

- **ID požadavku:** každý požadavek (i BetterAuth `/api/auth/*`) dostane ID — převezme hlavičku `x-request-id`, pokud je bezpečná (písmena, číslice, `. _ : -`, nejvýš 128 znaků), jinak vygeneruje UUID. ID se vrací v hlavičce odpovědi `x-request-id`, je v každém řádku logu toho požadavku (`reqId`) a jako tag `request_id` u chyby v Sentry.
- **Co se loguje:** dokončený požadavek jako metoda, URL bez query, status a čas (`"msg":"request completed"`); zprávy aplikace (`Logger`) s kontextem a `reqId`.
- **Co se neloguje:** hlavičky (cookies, `authorization`, `set-cookie`), tělo požadavku, query string (magic-link tokeny), tokeny veřejných odkazů v cestě (např. `/api/public/applications/[token]`) a volání `/api/health*` od monitoru.
- **Úroveň:** `LOG_LEVEL` (výchozí `info`; `debug` pro hledání chyby).

### Dohledání požadavku

1. ID vezměte z chyby v Sentry (tag `request_id`), od uživatele (hlavička `x-request-id` v nástrojích prohlížeče, záložka Network) nebo ze svého `curl -i`.
2. V logu stagingu hledejte `"reqId":"<ID>"` — dostanete všechny řádky toho požadavku včetně chyby a výsledného statusu.

## Když něco spadne

1. **Co přesně nefunguje?** Stavová stránka nebo incident v Better Stacku: frontend, backend, databáze, nebo jen heartbeat.
2. **Běží nová verze?** `GET /api/health` → `version` porovnejte s posledním commitem v `main` a s během workflow Build & Deploy v GitHub Actions.
3. **Chyby:** Sentry → Issues, filtr `release` na nasazený commit — stack trace, route, kolik uživatelů chyba zasáhla.
4. **Logy:** https://logs.vsepractical.applifting.dev (login `team-1`, heslo má tech lead) — chyby startu, migrací, spojení s databází; konkrétní požadavek podle `reqId` (viz Logy).
5. **Databáze:** `/api/health/ready` vrací `"database":"down"` → zkontrolujte databázi v Admineru (https://db.vsepractical.applifting.dev). Prostředí spravuje kurz; výpadek databáze nebo serveru hlaste správcům kurzu.
6. **Heartbeat:** pokud backend běží, ale monitor hlásí výpadek, zkontrolujte log úlohy. `Waitlist expiry failed` znamená selhání celé úlohy, `Could not cancel application …` selhání u konkrétní přihlášky. Při `Heartbeat failed: TimeoutError` monitor neodpověděl do 5 s; při jiném názvu chyby za `Heartbeat failed:` ověřte dostupnost monitoru a nastavení URL včetně `https://`. Při `Heartbeat answered <status>` monitor odpověděl chybovým HTTP stavem.
7. Do incidentu v Better Stacku zapište příčinu a řešení; po vyřešení ho uzavřete.

Výpadek během otevření přihlášek (kdo co oznamuje a kdy) řeší příručka [Výpadek při otevření přihlášek](../apps/backend/benchmarks/README.md#výpadek-při-otevření-přihlášek).
