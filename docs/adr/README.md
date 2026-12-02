# Architektonická rozhodnutí (ADR)

Technická rozhodnutí, která nejvíc určují backend. Každé má kontext, rozhodnutí, zavrhnuté alternativy a cenu, kterou za ně platíme (šablona Michaela Nygarda, [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)).

Produktová a byznys rozhodnutí jsou v [registru rozhodnutí](../rozhodnuti/README.md). Tady jsou jen ta, která volí mezi technickými řešeními. Alternativa označená jako **rekonstruovaná** v dokumentaci, issues ani PR doložená není. Je to varianta, která se v praxi nabízí, a důvod jejího zamítnutí je dopsaný dodatečně.

| ADR                                            | Rozhodnutí                                                                            | Stav     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- | -------- |
| [0001](0001-zamek-akce.md)                     | Kapacitu hlídá zámek akce (`SELECT … FOR UPDATE`)                                     | přijato  |
| [0002](0002-organizationid-v-kazde-tabulce.md) | Každá tabulka s daty organizace má vlastní `organizationId`                           | přijato  |
| [0003](0003-fronta-e-mailu.md)                 | E-maily z hromadných akcí jdou přes frontu v databázi (outbox)                        | přijato  |
| [0004](0004-unit-of-work.md)                   | Transakci a zámek akce otevírá service přes `UnitOfWork`, rozhodnutí jsou v `domain/` | navrženo |

## Nové ADR

Soubor `NNNN-kratky-nazev.md` s dalším číslem a oddíly **Kontext**, **Rozhodnutí**, **Zvažované alternativy a proč zamítnuté** a **Důsledky a cena**. Přijaté ADR se nepřepisuje. Když se rozhodnutí změní, vznikne nové ADR a staré dostane stav „nahrazeno ADR-NNNN“.
