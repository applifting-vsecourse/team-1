# ADR-0002: Každá tabulka s daty organizace má vlastní `organizationId`

- **Stav:** přijato
- **Datum:** 16. 10. 2026 (fáze 0, US-71, [#98](https://github.com/applifting-vsecourse/team-1/pull/98))
- **Kde v kódu:** `apps/backend/prisma/schema.prisma`, `OrganizationAccessService` (`shared/organization-access`)
- **Popis v dokumentaci:** [PROJEKT.md §7](../PROJEKT.md#7-datový-model-us-71), [US-10](https://github.com/applifting-vsecourse/team-1/issues/10)

## Kontext

Aplikaci používá víc organizací v jedné databázi. Organizátor smí vidět a měnit jen akce, pokoje, přihlášky a platby svých organizací. Cizí záznam vrací 403 bez obsahu (US-10). Jeden uživatel přitom běžně působí ve více organizacích a výchozí přehled spojuje akce všech jeho členství.

Data organizace tvoří hlubokou hierarchii: akce, termín, pokoj, přihláška, přihláška v termínu, platba, program, doprava atd. Vlastník záznamu je obvykle o několik vazeb výš.

## Rozhodnutí

Každá tabulka s daty organizace má přímý sloupec `organizationId`, i když by šel odvodit přes rodiče. Izolace je pak v každém dotazu jeden filtr (`where: { id, organizationId }`), včetně vnořených id. Přístup ověřuje jen `OrganizationAccessService` (`assertCanAccessEvent`, `getOrganizationIds`) a nikdo ho nepíše sám. Kritérium US-71 to připravilo pro US-10: „Každá entita s daty organizace má vazbu na organizaci.“

Dnes nese `organizationId` 23 z 33 modelů. Bez něj jsou tabulky BetterAuth (`User`, `Session`, `Account`, `Verification`), `Organization` sama a tabulky vázané na uživatele nebo na jeden řádek rodiče (`Notification`, `LastOpenedEvent`, `EventPhoto`, `EventPostTerm`, `EventPostRead`).

## Zvažované alternativy a proč zamítnuté

U žádné alternativy se v dokumentaci nezachovalo, proč byla zamítnutá. Body níže jsou rekonstruované, tedy alternativy, které se v praxi pro takovou aplikaci nabízejí.

1. **Organizace jen u akce, ostatní tabulky přes vazby** (rekonstruováno). Žádná duplicita a nic, co by se mohlo rozejít. Každý dotaz na platbu nebo pokoj by ale musel filtrovat přes `applicationTerm.term.event.organizationId` a zapomenutá vazba by znamenala únik dat. Důvod, který je v PROJEKT.md, mluví proti tomu: „izolace je pak jeden filtr“.
2. **Row-Level Security v Postgresu** (rekonstruováno). Izolaci by vynucovala databáze, ne každý dotaz. Prisma ale sdílí pool spojení, takže by každá transakce musela nastavit identitu (`SET LOCAL`). Politika by musela pracovat se seznamem organizací uživatele a testovat by se dala hůř. Pro školní tým se stackem ze starteru ([D-021](../rozhodnuti/README.md#d-021)) je to infrastruktura navíc.
3. **Schéma nebo databáze pro každou organizaci** (rekonstruováno). Uživatel ve více organizacích by viděl spojený přehled jen dotazem přes víc schémat. Veřejný katalog akcí jde napříč organizacemi a migrace by se pouštěly N krát.

## Důsledky a cena

- Sloupec je denormalizovaný. Databáze nehlídá, že `term.organizationId` odpovídá `event.organizationId` (žádný složený cizí klíč ani `CHECK`). Správnou hodnotu musí zapsat každý zápis.
- Každý nový dotaz musí filtr obsahovat. Hlídá to review (BLOCKER v [`.claude/agents/reviewer.md`](../../.claude/agents/reviewer.md)) a testy na 401/403. Review [#935](https://github.com/applifting-vsecourse/team-1/issues/935) prošlo všechny chráněné endpointy a izolace držela.
- Nová tabulka s daty organizace potřebuje `organizationId`, jinak se izolace rozbije potichu.
- Sloupec je v každém řádku navíc a dotazy podle něj potřebují index (dnes 18 indexů v `schema.prisma` začíná `organizationId`).
