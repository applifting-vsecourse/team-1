# ADR-0001: Kapacitu hlídá zámek akce (`SELECT … FOR UPDATE`)

- **Stav:** přijato
- **Datum:** 21. 10. 2026 (zámek termínů, US-27, [#129](https://github.com/applifting-vsecourse/team-1/pull/129)), 23. 10. 2026 (rozšířeno na zámek akce, US-14, [#140](https://github.com/applifting-vsecourse/team-1/pull/140))
- **Kde v kódu:** `ApplicationsRepository.saveEvaluated`, `TermStatusRepository.changeStatus`, zápisy pokojů a rozdělení do pokojů, `UnitOfWork.forEvent` od [#993](https://github.com/applifting-vsecourse/team-1/pull/993) ([ADR-0004](0004-unit-of-work.md))
- **Popis v dokumentaci:** [PROJEKT.md §8, „Souběh“](../PROJEKT.md#backend-nestjs)

## Kontext

Přihlášku dostane potvrzenou jen ten, pro koho v termínu zbývá volné lůžko jeho pohlaví (nebo místo ve společném pokoji). Kapacita se počítá z pokojů termínu, režimu pokojů a potvrzených přihlášek. Ve chvíli otevření přihlášek přijde mnoho odeslání na tytéž poslední lůžka současně. Dvě transakce, které si obě přečtou „zbývá 1 lůžko“ a obě zapíšou potvrzení, termín přeplní.

Kapacitu mění i jiné zápisy než přihlášky: úprava pokojů, změna režimu pokojů a vyhodnocování, ruční změna stavu, změna termínů nebo zrušení termínu. Na přeplnění stačí, aby kterýkoli z nich proběhl souběžně s vyhodnocením.

## Rozhodnutí

Každý zápis, který mění kapacitu nebo z ní vychází, běží v jedné transakci a jako první zamkne řádek akce (`SELECT id FROM event WHERE id = … FOR UPDATE`). Odeslání přihlášky potom zamkne ještě vybrané termíny, seřazené podle `id` kvůli deadlockům, a změna stavu zamkne řádek přihlášky kvůli souběhu s platbami (D-077). Až potom se čte obsazenost, rozhoduje a zapisuje. Čas přijetí (`submittedAt`) se bere až po získání zámku, takže odpovídá pořadí vyhodnocení.

Zámek je na úrovni akce, ne termínu. Změna pokojů nebo režimu se týká všech termínů akce a jeden zámek je jednodušší hlídat.

Souběh ověřují integrační testy proti skutečnému Postgresu, například 12 souběžných odeslání na poslední lůžka a 6 stejných odeslání najednou (`submit-application.int-spec.ts`).

## Zvažované alternativy a proč zamítnuté

1. **Zamykat jen vybrané termíny** (první verze, US-27, #129). Doložené: v US-14 (#140) se ukázalo, že zápisy pokojů a změna režimu mění kapacitu bez zámku termínu. Proto „zápisy pokojů a vyhodnocení přihlášek sdílejí transakční zámek akce“. Zámek termínů zůstal jen jako druhý krok odeslání.
2. **Zámek v procesu backendu (mutex).** Doložené částečně: `KeyedMutex` v `ApplicationsService.submit` řadí odeslání jedné akce za sebe, aby odmítnuté odeslání nezanechalo účet bez přihlášky ([D-045](../rozhodnuti/README.md#d-045)). D-045 sám uvádí omezení: platí jen pro jednu instanci backendu a při více instancích je potřeba zámek v databázi. Kapacitu proto hlídá databáze, ne mutex.
3. **Úroveň izolace `SERIALIZABLE` s opakováním transakce** (rekonstruováno, v dokumentaci není). Postgres by souběžný zápis odmítl chybou serializace. Každé volání by ale muselo mít smyčku opakování, kterou interaktivní transakce Prismy samy nedělají. V den otevření přihlášek by se konflikty opakovaly právě na nejžádanějších termínech.
4. **Optimistické zamykání (sloupec verze na termínu)** (rekonstruováno). Potřebuje změnu schématu a opakování stejně jako bod 3 a při náporu na jeden termín vede k řadě neúspěšných pokusů.
5. **Omezení v databázi (CHECK nebo trigger na počet potvrzených)** (rekonstruováno). Kapacita závisí na pohlaví, režimu pokojů, přistýlkách a pokojích termínu a počítá se v doméně (`domain/capacity.ts`). Jako jednoduché omezení se zapsat nedá a pravidla by byla na dvou místech.

## Důsledky a cena

- Všechny zápisy jedné akce jdou za sebou. Propustnost při náporu na jednu akci omezuje délka transakce. Proto do ní nepatří nic pomalého (e-maily jdou přes frontu, [ADR-0003](0003-fronta-e-mailu.md)).
- Zámek je dobrovolný. Zápis, který na něj zapomene, není chráněný a nic ho nezastaví. Příklad z review [#935](https://github.com/applifting-vsecourse/team-1/issues/935): uvolněná lůžka se doplňují až po commitu, mimo zámek.
- Pořadí zámků musí být všude stejné (akce, termíny, přihláška), jinak hrozí deadlock.
- Do BE-4 ([ADR-0004](0004-unit-of-work.md)) stál zámek i rozhodnutí uvnitř repository. Každá repository opakovala stejný dotaz a rozhodnutí šla testovat jen proti databázi.
- Akce s mnoha termíny se zamyká celá, i když se zápis týká jen jednoho termínu. Při současném počtu přihlášek na akci je to v pořádku.
