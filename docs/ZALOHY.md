# Zálohy a obnova databáze

Přijatelná ztráta dat je nejvýše den, v týdnu otevření přihlášek nejvýše hodina ([D-329](rozhodnuti/README.md#d-329), [US-76](https://github.com/applifting-vsecourse/team-1/issues/76)). Úložiště a dobu uchování určuje [D-398](rozhodnuti/README.md#d-398). Zálohuje se nasazená aplikace (staging), kterou bereme jako produkci.

## Jak to funguje

K databázi stagingu se zvenku nepřipojíme, proto zálohuje backend (`apps/backend/src/core/backup`), minutu po startu a pak každých 30 minut:

1. vytvoří dump celé databáze (`pg_dump` 17),
2. zašifruje ho veřejným klíčem (GPG), protože obsahuje osobní a zdravotní údaje účastníků; otevře ho jen soukromý klíč týmu, který na serveru není; nezašifrovaný se na disk neukládá,
3. nahraje ho do Backblaze B2 jako `recent/togena-<čas UTC>.dump.gpg`; první zálohu každého dne (UTC) uloží také jako `daily/togena-<datum>.dump.gpg`.

Selhání aplikaci neovlivní. Zapíše se do logu, do Sentry a do heartbeatu. Bez nastavení (lokálně, v testech) se nezálohuje.

Půlhodinové zálohy (`recent/`) se uchovávají 3 dny, denní (`daily/`) 30 dní. Maže je pravidlo životního cyklu v úložišti, ne backend. Údaje smazané v aplikaci proto v zálohách zůstávají ještě nejvýš 30 dní.

## Zapnutí

1. **Úložiště.** V Backblaze B2 (region **EU Central**, **bez platební karty**) založte soukromý bucket a nastavte mu vlastní Lifecycle Rules:

   | Prefix    | Skrýt po nahrání | Smazat po skrytí |
   | --------- | ---------------- | ---------------- |
   | `recent/` | 2 dny            | 1 den            |
   | `daily/`  | 29 dní           | 1 den            |

   V Caps & Alerts nastavte denní limity na 0 USD a zapněte upozornění. Klíč (Application Key) vytvořte s právem Read and Write **jen pro tento bucket**.

2. **Klíč k šifrování.** Jednou, na svém počítači:

   ```sh
   read -rs BACKUP_PASSPHRASE && export BACKUP_PASSPHRASE # nové dlouhé heslo ze správce hesel
   gpg --batch --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" --quick-generate-key "Togena zálohy" default default never
   gpg --armor --batch --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" --export-secret-keys "Togena zálohy" > togena-zalohy-soukromy.asc
   gpg --export "Togena zálohy" | base64 | tr -d '\n' # hodnota BACKUP_PUBLIC_KEY
   ```

   Soubor `togena-zalohy-soukromy.asc` a heslo uložte do týmového správce hesel a soubor pak smažte. **Bez soukromého klíče a hesla jsou zálohy nečitelné.** Do GitHubu ani do image nepatří.

3. **GitHub Secrets** (Settings → Secrets and variables → Actions):

   | Secret                        | Hodnota                                                                |
   | ----------------------------- | ---------------------------------------------------------------------- |
   | `BACKUP_PUBLIC_KEY`           | veřejný klíč v Base64 z kroku 2                                        |
   | `BACKUP_S3_ENDPOINT`          | endpoint z detailu bucketu, `https://s3.eu-central-….backblazeb2.com`  |
   | `BACKUP_S3_BUCKET`            | název bucketu                                                          |
   | `BACKUP_S3_ACCESS_KEY_ID`     | keyID klíče                                                            |
   | `BACKUP_S3_SECRET_ACCESS_KEY` | applicationKey klíče                                                   |
   | `BACKUP_HEARTBEAT_URL`        | volitelný heartbeat v Better Stacku ([`MONITORING.md`](MONITORING.md)) |

   Hodnoty se při sestavení vloží do image backendu, stejně jako klíč k Resendu. Kdo má přístup do registru kurzu, může je přečíst: zálohy neotevře, ale mohl by je smazat. Klíč k úložišti proto platí jen pro tento bucket.

4. **Nasazení.** Actions → Build & Deploy → Run workflow. Nové hodnoty platí až po nasazení.
5. **Ověření.** Do pár minut po nasazení přibude v bucketu soubor v `recent/` i `daily/`. Jeden stáhněte a obnovte podle [Zkoušky obnovy](#zkouška-obnovy). Když nic nepřibude, podívejte se do logu backendu na „Database backup failed“.

## Volba úložiště

Podmínka je provoz zcela zdarma. Stav k 30. 12. 2026 podle dokumentace poskytovatelů, nahrání do B2 na stagingu ověřeno 1. 1. 2027.

- **Backblaze B2 (zvoleno, D-398):** [10 GB zdarma a platební metodu při založení nevyžaduje](https://www.backblaze.com/blog/free-isnt-always-free-a-guide-to-free-cloud-tiers/), [data v Amsterdamu](https://www.backblaze.com/docs/cloud-storage-data-regions), [mazání podle stáří i složky](https://www.backblaze.com/docs/cloud-storage-lifecycle-rules).
- **Cloudflare R2:** 10 GB zdarma, ale [využití nad ně se účtuje](https://developers.cloudflare.com/r2/pricing/) a tvrdý limit útraty [pro R2 není](https://developers.cloudflare.com/billing/manage/budget-alerts/).
- **Supabase:** zdarma jen [1 GB a po týdnu nečinnosti se projekt pozastaví](https://supabase.com/pricing), soubory podle stáří [mazat neumí](https://supabase.com/docs/guides/storage/s3/compatibility).

V úložišti je najednou zhruba 220 záloh, do 10 GB se tedy vejdou, dokud má jedna do **40 MB**. První záloha stagingu má 5,6 MB; fotky akcí (do 2 MB) a účtenky (do 5 MB za kus) jsou uložené v databázi a zálohu zvětšují. Až se velikost přiblíží 40 MB, zkraťte uchování `recent/`; kartu nezadávejte.

## Obnova

Potřebujete Docker, `gpg`, AWS CLI, soukromý klíč s heslem ze správce hesel (`gpg --batch --import togena-zalohy-soukromy.asc`, heslo do `BACKUP_PASSPHRASE`) a přístup do bucketu i k cílové databázi. K databázi stagingu se zvenku nedostaneme, obnovu do ní proto musí spustit správci kurzu. Obnova **nahradí celé schéma `public`**: vše zapsané po vytvoření zálohy se ztratí. Obnovujte stejným uživatelem, pod kterým běží aplikace (a který schéma `public` vlastní): záloha nenese vlastníky ani práva, po obnově jiným uživatelem by aplikace k datům nesměla.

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
   pnpm db:restore togena-<čas>.dump.gpg
   ```

   Zeptá se na adresu cílové databáze a heslo ke klíči a před přepsáním chce napsat název databáze. Běží to v jedné transakci: při chybě zůstane databáze beze změny. Skript se připojuje z kontejneru, `localhost` proto neznamená váš počítač; pro lokální databázi v Dockeru použijte adresu jejího kontejneru (`docker inspect`).

5. **Než spustíte backend**, projděte:
   - **E-maily ve frontě:** `SELECT id, template, recipient, "createdAt" FROM email_job WHERE status = 'PENDING';`. Backend je po startu odešle, i když mohly po vytvoření zálohy už odejít. Porovnejte s logem Resendu a odeslané smažte.
   - **Variabilní symboly:** čísla přihlášek pokračují od stavu v záloze, takže nová přihláška může dostat číslo, které už někdo dostal e-mailem. Podle logu Resendu zjistěte nejvyšší odeslané a posuňte řadu nad něj: `SELECT setval(pg_get_serial_sequence('application', 'number'), <nejvyšší odeslané číslo>);`
   - **Čísla faktur:** i ta pokračují od stavu v záloze, takže by se číslo už vystavené faktury použilo znovu. Podle odeslaných faktur zjistěte poslední pořadové číslo v roce a nastavte ho: `INSERT INTO invoice_counter (year, "lastNumber") VALUES (<rok>, <poslední číslo>) ON CONFLICT (year) DO UPDATE SET "lastNumber" = EXCLUDED."lastNumber";`
   - **Naplánované spuštění přihlášek:** `SELECT id, name, "scheduledRegistrationAt" FROM event WHERE "scheduledRegistrationAt" IS NOT NULL AND "registrationLaunchedAt" IS NULL;`. Backend hned po startu otevře přihlášky všem akcím, kterým čas uplynul, a vypnout to nejde. Pokud organizace mohla plán po záloze změnit, ověřte ho s ní; do té doby ho zrušte: `UPDATE event SET "scheduledRegistrationAt" = NULL WHERE id = '<id>';`
   - **Přihlášky a platby po záloze:** organizace je musí zapsat znovu. Dejte jim vědět, od kterého času data chybí.
6. Spusťte backend s `PAYMENT_REMINDER_INTERVAL_MS=0` a `WAITLIST_EXPIRY_INTERVAL_MS=0` (přes správce hostingu). Jinak pár sekund po startu pošle upomínky i tomu, kdo zaplatil po záloze, a zruší náhradníky, kteří místo mezitím potvrdili. Backend sám doplní chybějící migrace. Zkontrolujte `/api/health/ready`, přihlášení organizátora, seznam přihlášek a platby.
7. Až organizace doplní platby a potvrzení z doby po záloze, obě proměnné odeberte a backend restartujte.

## Zkouška obnovy

Do prázdného jednorázového Postgresu, nikdy do sdílené databáze. Zálohu stáhněte z Backblaze (Browse Files):

```sh
pnpm db:restore-test ~/Downloads/daily_togena-<datum>.dump.gpg
```

Příkaz se zeptá na heslo ke klíči, spustí dočasnou databázi, obnoví do ní zálohu, vypíše počty tabulek, řádků a migrací a databázi zase smaže. Potřebuje Docker, `gpg` a naimportovaný soukromý klíč. Staženou zálohu pak smažte, jsou v ní osobní údaje.

Zkoušku opakujte po zapnutí záloh a pak před každým otevřením přihlášek.

| Datum        | Kde             | Výsledek                                                                                                                                                                                                                                                          |
| ------------ | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14. 12. 2026 | lokálně         | Data ze seedu (749 řádků ve všech tabulkách): po obnově shodný obsah i sekvence, `prisma migrate status` bez chybějících migrací. Chyba uprostřed obnovy i špatné heslo nechaly cílovou databázi beze změny.                                                      |
| 30. 12. 2026 | lokálně (Linux) | Aktuální `main` (77 migrací), data ze seedu (785 řádků): po obnově shodný obsah i sekvence, `prisma migrate status` bez chybějících migrací. Špatné heslo ani useknutá záloha cílovou databázi nezměnily.                                                         |
| 1. 1. 2027   | lokálně (Linux) | První záloha stagingu z Backblaze (5,6 MB), zašifrovaná veřejným klíčem: obnova prošla, 51 tabulek, 21 753 řádků, 2 180 přihlášek, 3 469 plateb a všech 80 migrací nasazené verze. Obsah jsme se stagingem neporovnávali, do jeho databáze se zvenku nedostaneme. |
