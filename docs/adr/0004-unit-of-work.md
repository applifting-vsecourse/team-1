# ADR-0004: Transakci a zámek akce otevírá service přes `UnitOfWork`, rozhodnutí jsou v `domain/`

- **Stav:** navrženo v PR [#993](https://github.com/applifting-vsecourse/team-1/pull/993) (přijato jeho sloučením)
- **Datum:** 2. 12. 2026 (review [#935, BE-4](https://github.com/applifting-vsecourse/team-1/issues/935), issue [#986](https://github.com/applifting-vsecourse/team-1/issues/986))
- **Kde v kódu:** `apps/backend/src/core/prisma/unit-of-work.ts`; první převedená metoda je zrušení termínu (`TermStatusService.cancelTerm`, `domain/term-cancellation.ts`)
- **Pravidlo:** [`.claude/rules/backend.md`](../../.claude/rules/backend.md), [`apps/backend/src/modules/README.md`](../../apps/backend/src/modules/README.md)

## Kontext

Podle pravidel modulů sahá na Prismu jen repository a service Prismu nezná. Rozhodnutí, která musí běžet pod zámkem akce ([ADR-0001](0001-zamek-akce.md)), ale skončila v repository, protože tam žije `$transaction` se zámkem. Review [#935](https://github.com/applifting-vsecourse/team-1/issues/935) našlo v repositories 119 vyhozených HTTP výjimek. `term-status.repository.ts` má přes 1 200 řádků a jen `changeTerms` 372. Pravidlo zahrabané v repository se snadno přehlédne (dvě chybějící kontroly z BE-1 jsou právě tam) a otestovat jde jen proti databázi.

## Rozhodnutí

Hranice transakce se posouvá z repository do service:

- `UnitOfWork.forEvent(eventId, work)` v `core/prisma` otevře `$transaction`, zamkne akci stejným dotazem jako dosud a pustí `work(tx)`. Výjimka kdekoli ve `work` transakci vrátí.
- Service v ní pustí „načíst → rozhodnout → uložit“. `tx` je pro ni neprůhledný typ `Transaction`, dotaz přes něj neudělá, takže Prismu nezná dál.
- Repository metody berou `tx` (z něj `prismaTransaction(tx)` udělá Prisma klienta) a jen čtou nebo zapisují. `AppException` nevyhazují.
- Rozhodnutí (kontroly, přechody, co se zapíše, komu jde upozornění a e-mail) jsou čisté funkce v `domain/` s unit testy bez databáze.

Převádí se postupně. Starší metody rozhodují ve vlastní `$transaction` dál, nová rozhodnutí se do nich ale nepřidávají. Review hlásí novou výjimku nebo nové rozhodnutí v repository jako WARNING.

## Zvažované alternativy a proč zamítnuté

1. **Nechat transakci v repository a rozhodnutí předat jako callback.** Doložené v kódu: `TermStatusRepository.changeStatus(command, decide)` takhle funguje od US-28. Je to krok správným směrem, ale repository dál určuje, co načte a co zapíše, skládá historii a upozornění. Rozhodnutí se pak testuje přes repository, ne samo.
2. **Předávat do service otevřeně `Prisma.TransactionClient`, případně v ní volat `$transaction`** (rekonstruováno). Je to nejmenší změna, ale service by mohla dělat dotazy přímo a pravidlo „service nezná Prismu“ by padlo.
3. **Implicitní transakce přes kontext požadavku (CLS, např. `@nestjs-cls/transactional`)** (rekonstruováno). Repository by `tx` nedostávala v parametru. Přibyla by ale závislost a skrytá magie. Kód už předává `tx` explicitně (`emailJobs.enqueue(tx, …)`, `releaseAssignments(tx, …)`, `notifications.create(tx, …)`).
4. **Převést rovnou `changeTerms`**, jak navrhovalo review. Zamítnuté kvůli souběhu: v době rozhodnutí ji měnil otevřený PR [#902](https://github.com/applifting-vsecourse/team-1/pull/902) a opravy BE-1. Jako první příklad posloužilo zrušení termínu.

## Důsledky a cena

- Na čas převodu žijí v kódu dva vzory vedle sebe. Kdo sahá na starou metodu, musí poznat, který platí.
- Metody repository uvnitř unit of work mají parametr `tx` navíc a přetypování přes `prismaTransaction` je jediné místo, kde typ „lže“.
- Unit test service potřebuje falešný `UnitOfWork` (stačí `forEvent: (id, work) => work(tx)`).
- Zámek drží service po celou dobu načtení, rozhodnutí i zápisu, stejně jako dřív repository. Délka transakce se nemění.
- Rozhodnutí se testují bez databáze a pravidla (např. D-137 z BE-1) mají jedno místo v `domain/`.
