# Zálohy a obnova databáze

Přijatelná ztráta dat je nejvýše den, v týdnu otevření přihlášek nejvýše hodina ([D-329](rozhodnuti/README.md#d-329), [US-76](https://github.com/applifting-vsecourse/team-1/issues/76)). Zálohuje se jen produkce, staging ne ([D-350](rozhodnuti/README.md#d-350)).

> **Stav:** workflow je v repu, ale **nezálohuje, dokud nevznikne produkce a někdo nedoplní úložiště a GitHub Secrets** (viz [Zapnutí](#zapnutí)). Do té doby každý běh skončí varováním „Zálohy nejsou nastavené“.

## Jak to funguje

`.github/workflows/db-backup.yml` každých 30 minut:

1. vytvoří dump celé databáze (`pg_dump` z image `postgres:17-alpine`),
2. zašifruje ho heslem (GPG, AES-256) — záloha obsahuje osobní a zdravotní údaje účastníků,
3. nahraje ho do S3 kompatibilního úložiště mimo server aplikace jako `recent/togena-<čas UTC>.dump.gpg`; první zálohu každého dne (UTC) uloží také jako `daily/togena-<datum>.dump.gpg`.

Interval je celoročně stejný, takže se kvůli týdnu otevření přihlášek nic nepřepíná. 30 minut místo hodiny je rezerva: GitHub plánované běhy zpožďuje a občas některý vynechá.

Půlhodinové zálohy (`recent/`) se uchovávají 3 dny, denní (`daily/`) 30 dní, aby se vešly do úložiště zdarma. Maže je pravidlo životního cyklu v úložišti, ne workflow. Údaje smazané v aplikaci proto v zálohách zůstávají ještě nejvýš 30 dní.

## Zapnutí

Kroky pro člověka, repo je udělat neumí:

1. **Přístup k databázi zvenku.** Od správce produkční databáze je potřeba adresa `postgresql://…`, na kterou se připojí GitHub Actions. Pokud ji nedá, tento workflow použít nejde a zálohy musí běžet na jeho straně (například plánované zálohy databáze v Coolify do S3).
2. **Úložiště.** Backblaze B2 ([proč](#volba-úložiště)), **bez zadání platební karty**. Při registraci zvolte region **EU Central**, později změnit nejde. Založte soukromý bucket a nastavte mu vlastní Lifecycle Rules:

   | Prefix    | Skrýt po nahrání | Smazat po skrytí |
   | --------- | ---------------- | ---------------- |
   | `recent/` | 2 dny            | 1 den            |
   | `daily/`  | 29 dní           | 1 den            |

   Prefix platí od kořene bucketu, proto má `BACKUP_S3_URI` být bez složky. V Caps & Alerts nastavte denní limity na 0 USD a zapněte upozornění. Klíč (Application Key) vytvořte s právem Read and Write jen pro tento bucket.

3. **GitHub Secrets** (Settings → Secrets and variables → Actions):

   | Secret                        | Hodnota                                                               |
   | ----------------------------- | --------------------------------------------------------------------- |
   | `BACKUP_DATABASE_URL`         | adresa z kroku 1, bez `?schema=…`; server nejvýš pg17                 |
   | `BACKUP_PASSPHRASE`           | dlouhé náhodné heslo (`openssl rand -base64 32`)                      |
   | `BACKUP_S3_URI`               | `s3://<bucket>`, bez složky                                           |
   | `BACKUP_S3_ENDPOINT`          | endpoint z detailu bucketu, `https://s3.eu-central-….backblazeb2.com` |
   | `BACKUP_S3_ACCESS_KEY_ID`     | keyID klíče z kroku 2                                                 |
   | `BACKUP_S3_SECRET_ACCESS_KEY` | applicationKey klíče z kroku 2                                        |
   | `BACKUP_S3_REGION`            | část endpointu `eu-central-…`                                         |
   | `BACKUP_HEARTBEAT_URL`        | volitelný heartbeat v Better Stacku (perioda 30 minut)                |

   Heslo `BACKUP_PASSPHRASE` uložte i mimo GitHub (správce hesel tech leada). Secret zpětně přečíst nejde a **bez hesla jsou zálohy nečitelné**.

4. **Ověření.** Actions → Database backup → Run workflow. V bucketu musí přibýt soubor; ten rovnou obnovte lokálně podle [Zkoušky obnovy](#zkouška-obnovy).
5. **Hlídání.** V Better Stacku založte heartbeat „Zálohy databáze“ (perioda 30 minut, tolerance 30 minut) a jeho URL uložte do `BACKUP_HEARTBEAT_URL`. Bez něj se o vynechaných bězích nikdo nedozví. GitHub navíc plánované workflow ve veřejném repu po 60 dnech bez aktivity vypne.

## Volba úložiště

Podmínka je provoz zcela zdarma. Stav k 30. 12. 2026 podle dokumentace poskytovatelů, nahrání do B2 jsme zatím nevyzkoušeli.

- **Backblaze B2 (doporučeno):** [10 GB zdarma a platební metodu při založení nevyžaduje](https://www.backblaze.com/blog/free-isnt-always-free-a-guide-to-free-cloud-tiers/), [data v Amsterdamu](https://www.backblaze.com/docs/cloud-storage-data-regions), [mazání podle stáří i složky](https://www.backblaze.com/docs/cloud-storage-lifecycle-rules).
- **Cloudflare R2:** 10 GB zdarma, ale [využití nad ně se účtuje](https://developers.cloudflare.com/r2/pricing/) a tvrdý limit útraty [pro R2 není](https://developers.cloudflare.com/billing/manage/budget-alerts/).
- **Supabase:** zdarma jen [1 GB a po týdnu nečinnosti se projekt pozastaví](https://supabase.com/pricing), soubory podle stáří [mazat neumí](https://supabase.com/docs/guides/storage/s3/compatibility).

V úložišti je najednou zhruba 220 záloh, do 10 GB se tedy vejdou, dokud má jedna do **40 MB**. Záloha ukázkových dat má 60 kB, ale fotky akcí (do 2 MB) a účtenky (do 5 MB za kus) jsou uložené v databázi a zálohu zvětšují. Až se velikost přiblíží 40 MB, zkraťte uchování `recent/` nebo prodlužte interval mimo týden otevření přihlášek; kartu nezadávejte. Workflow běží zdarma, repo je veřejné.

## Obnova

Potřebujete Docker, `gpg`, AWS CLI, heslo `BACKUP_PASSPHRASE` a přístup do bucketu i k cílové databázi. Obnova **nahradí celé schéma `public`**: vše zapsané po vytvoření zálohy se ztratí. Obnovujte stejným uživatelem, pod kterým běží aplikace (a který schéma `public` vlastní): záloha nenese vlastníky ani práva, po obnově jiným uživatelem by aplikace k datům nesměla.

1. **Zastavte backend** (umí to správce hostingu), aby během obnovy nevznikaly nové zápisy a neodcházely e-maily.
2. Vyberte a stáhněte zálohu (čas v názvu je UTC):

   ```sh
   aws s3 ls s3://<bucket>/recent/ --endpoint-url <endpoint> # starší než 3 dny: daily/
   aws s3 cp s3://<bucket>/recent/togena-<čas>.dump.gpg . --endpoint-url <endpoint>
   ```

3. Aktuální stav si před přepsáním uložte, ať se k němu dá vrátit:

   ```sh
   read -rs BACKUP_PASSPHRASE && export BACKUP_PASSPHRASE
   BACKUP_DATABASE_URL='<cílová databáze>' scripts/db-backup.sh "pred-obnovou-$(date -u +%Y-%m-%dT%H%M%SZ).dump.gpg"
   ```

4. Obnovte:

   ```sh
   RESTORE_DATABASE_URL='<cílová databáze>' scripts/db-restore.sh togena-<čas>.dump.gpg
   ```

   Běží to v jedné transakci: při chybě zůstane databáze beze změny. Skript se připojuje z kontejneru, `localhost` proto neznamená váš počítač; pro lokální databázi v Dockeru použijte adresu jejího kontejneru jako ve [Zkoušce obnovy](#zkouška-obnovy).

5. **Než spustíte backend**, projděte:
   - **E-maily ve frontě:** `SELECT id, template, recipient, "createdAt" FROM email_job WHERE status = 'PENDING';`. Backend je po startu odešle, i když mohly po vytvoření zálohy už odejít. Porovnejte s logem Resendu a odeslané smažte.
   - **Variabilní symboly:** čísla přihlášek pokračují od stavu v záloze, takže nová přihláška může dostat číslo, které už někdo dostal e-mailem. Podle logu Resendu zjistěte nejvyšší odeslané a posuňte řadu nad něj: `SELECT setval(pg_get_serial_sequence('application', 'number'), <nejvyšší odeslané číslo>);`
   - **Čísla faktur:** i ta pokračují od stavu v záloze, takže by se číslo už vystavené faktury použilo znovu. Podle odeslaných faktur zjistěte poslední pořadové číslo v roce a nastavte ho: `INSERT INTO invoice_counter (year, "lastNumber") VALUES (<rok>, <poslední číslo>) ON CONFLICT (year) DO UPDATE SET "lastNumber" = EXCLUDED."lastNumber";`
   - **Naplánované spuštění přihlášek:** `SELECT id, name, "scheduledRegistrationAt" FROM event WHERE "scheduledRegistrationAt" IS NOT NULL AND "registrationLaunchedAt" IS NULL;`. Backend hned po startu otevře přihlášky všem akcím, kterým čas uplynul, a vypnout to nejde. Pokud organizace mohla plán po záloze změnit, ověřte ho s ní; do té doby ho zrušte: `UPDATE event SET "scheduledRegistrationAt" = NULL WHERE id = '<id>';`
   - **Přihlášky a platby po záloze:** organizace je musí zapsat znovu. Dejte jim vědět, od kterého času data chybí.
6. Spusťte backend s `PAYMENT_REMINDER_INTERVAL_MS=0` a `WAITLIST_EXPIRY_INTERVAL_MS=0` (přes správce hostingu). Jinak pár sekund po startu pošle upomínky i tomu, kdo zaplatil po záloze, a zruší náhradníky, kteří místo mezitím potvrdili. Backend sám doplní chybějící migrace. Zkontrolujte `/api/health/ready`, přihlášení organizátora, seznam přihlášek a platby.
7. Až organizace doplní platby a potvrzení z doby po záloze, obě proměnné odeberte a backend restartujte.

## Zkouška obnovy

Do prázdného jednorázového Postgresu, nikdy do sdílené databáze:

```sh
docker run -d --name togena-restore-test -e POSTGRES_PASSWORD=test postgres:17-alpine
ip=$(docker inspect -f '{{.NetworkSettings.Networks.bridge.IPAddress}}' togena-restore-test)
RESTORE_DATABASE_URL="postgresql://postgres:test@$ip:5432/postgres" scripts/db-restore.sh <záloha>
docker exec togena-restore-test psql -U postgres -c 'SELECT count(*) FROM application'
docker rm -f togena-restore-test
```

Zkoušku opakujte po zapnutí záloh a pak před každým otevřením přihlášek.

| Datum        | Kde             | Výsledek                                                                                                                                                                                                     |
| ------------ | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 14. 12. 2026 | lokálně         | Data ze seedu (749 řádků ve všech tabulkách): po obnově shodný obsah i sekvence, `prisma migrate status` bez chybějících migrací. Chyba uprostřed obnovy i špatné heslo nechaly cílovou databázi beze změny. |
| 30. 12. 2026 | lokálně (Linux) | Aktuální `main` (77 migrací), data ze seedu (785 řádků): po obnově shodný obsah i sekvence, `prisma migrate status` bez chybějících migrací. Špatné heslo ani useknutá záloha cílovou databázi nezměnily.    |
