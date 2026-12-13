# Ověření náporu při otevření přihlášek

## Opakování měření

S nainstalovanými závislostmi a běžícím lokálním PostgreSQL spusťte z kořene repozitáře:

```sh
pnpm backend docker:up:wait
pnpm backend benchmark:applications
```

Příkaz sestaví backend a založí jednorázovou databázi z migrací. Výchozí připojení používá lokální databázi `postgres` na `127.0.0.1:5433` s vývojovým účtem z Docker Compose. Pro jiný lokální port nebo účet nastavte `BENCHMARK_POSTGRES_URL` na URL lokálního PostgreSQL s databází `postgres` a právem `CREATEDB`. Skript nemá parametr pro cílovou adresu API. Spouští vlastní instanci na náhodném portu na `127.0.0.1`, s konzolovým doručováním e-mailů a s vypnutým limitem pro jedinou testovací IP. Po dokončeném běhu, i když některá kontrola selže, skript instanci zastaví a jednorázovou databázi smaže.

### Co benchmark ověřuje

- 50 dávek po 10 souběžných HTTP POST požadavcích, každá dávka se spouští v sekundovém intervalu bez čekání na odpovědi předchozí dávky. Všech 500 platných přihlášek má vlastní syntetická data. Všechny míří do jednoho termínu, který má 37 míst v ženské a 43 v mužské kapacitě.
- Všech 500 požadavků musí začít během 60 sekund a vrátit HTTP 201. Odpověď se musí shodovat s právě jednou uloženou přihláškou, jejím číslem, termínem a rozhodnutím.
- Podle pravidla [US-27](https://github.com/applifting-vsecourse/team-1/issues/27) musí potvrzení v každé kapacitě dostat první uložené přihlášky v serverovém pořadí a další musí skončit mezi náhradníky. Skript řadí podle `submittedAt` s `number` při shodě času, ověřuje rostoucí čísla a kontroluje každý uložený a vrácený stav. Podle [ADR 0001](../../../docs/adr/0001-zamek-akce.md) backend přiděluje `submittedAt` uvnitř transakce po získání zámku akce. První middleware místní instance navíc očísluje jednotlivé požadavky po úplném přijetí těla, před validací. Pro diagnostiku skript počítá počet různých pozic vůči uloženému pořadí a počet rozhodnutí, která by se při vstupním pořadí změnila. Kritérium pořadí se vyhodnocuje od okamžiku přijetí podle ADR.
- Latence běží od zahájení volání `fetch` do načtení a zpracování JSON odpovědi s výsledkem vyhodnocení. Výstup uvádí p50, p95 a nejpomalejší odpověď. Limit 3 000 ms platí pro maximum. Měření počítá s lokálním HTTP a skutečnou transakcí v PostgreSQL. Výsledky popisují tento běh bez prohlížeče, veřejné sítě nebo externího poskytovatele e-mailů.

## Naměřený výsledek

Běh 11. 12. 2026 na lokálním Linuxu (AMD Ryzen 7 9800X3D, benchmark a API omezené na tři logická CPU, Node.js 24.22.2 a PostgreSQL 17).

| Kontrola                                                    |           Výsledek |
| ----------------------------------------------------------- | -----------------: |
| Zahájené požadavky                                          |    500 za 49,000 s |
| HTTP 201 a shodný uložený záznam                            |          500 z 500 |
| Potvrzené / mezi náhradníky                                 |           80 / 420 |
| Shoda uložené alokace s pořadím dle ADR a stavem v odpovědi |          500 z 500 |
| Rozdílné pozice při porovnání s dočtením HTTP těla          |                289 |
| Jiná rozhodnutí při řazení podle dočtení HTTP těla          |                  0 |
| p50 / p95 / maximum                                         | 129 / 502 / 706 ms |

## Výpadek při otevření přihlášek

HTTP 429 značí překročení limitu odeslání. Z jedné IP adresy lze odeslat nejvýše 100 přihlášek za minutu a 500 za hodinu, z jednoho e-mailu nejvýše 10 za hodinu. Samotná odpověď 429 neznamená výpadek.

Role týmu jsou uvedené v [projektovém dokumentu](../../../docs/PROJEKT.md#3-tým).

1. Organizátor oznámí tech leadovi a product managerovi čas prvního selhání, dotčenou akci, termín a příznak. Tech lead ověří [dostupnost API a databáze](../../../docs/MONITORING.md#endpointy-backendu) a v logu odliší odmítnutá podání od zpožděného odeslání e-mailu. Pokud problém vyžaduje zásah do infrastruktury spravované kurzem, předá ho jejímu správci.
2. Product manager s organizátorem domluví čas další zprávy. Organizátor přestane šířit přihlašovací odkaz a zveřejní pokyn vyčkat ve stejném kanálu, kterým odkaz rozesílal. Pokud je nutné zastavit příjem i u lidí s odkazem, tech lead požádá správce prostředí o zásah a ověří jeho účinek, než organizátor oznámí zastavení příjmu. Pozastavení v aplikaci je zatím ve výhledu ([D-082](../../../docs/PROJEKT.md#5-klíčová-pravidla-z-akceptačních-kritérií)).
3. První zpráva může znít „Při přihlašování na [akci] dochází od [čas] k výpadku. Vyčkejte prosím s odesíláním a neposílejte již odeslanou přihlášku znovu, dokud neověříme přijaté přihlášky. Další zprávu zveřejníme v [čas].“ U nejasného výsledku organizátor soukromě ověří záznam v seznamu přihlášek. Údaje z přihlášek nepatří do veřejných oznámení.
4. Po opravě tech lead zkontroluje přijaté záznamy, pořadí podle serveru a případná zpožděná potvrzení. Organizátor ověří seznam a kapacitu termínu. S product managerem stanoví čas obnovení a zveřejní jej ve stejném kanálu. Pokud byl příjem technicky zastaven, tech lead se správcem obnoví a ověří jeho dostupnost před opětovným šířením odkazu. Přihlašovatele s uloženou přihláškou ujistí, že ji mají evidovanou. K opakování vyzve ty, u kterých po ověření podání chybí.
