# Známé věci: nehlásit jako nový nález

Před během obnovte: `gh issue list --state open --limit 300` a `gh pr list`. Stav k 31. 12. 2026.

**Rozdělané nebo naplánované**

- Texty: #1472 detail přihlášky, #1473 platby, #1474 seznam přihlášek. Tlačítka: #1480 (PR #1502), #1481, ještě nehotové. Opakované údaje v dialozích: #1459.
- Platby: #1262 převod platby při změně termínu a zápočet přeplatku, #1311 a #497 kdo zrušil platbu, #247 vratky při zrušení termínu, #1436 storno poplatky, #43 automatické načítání z banky.
- Přihláška: #5 za jinou osobu, #7 nezletilí a zákonný zástupce, #19 vlastní otázky, #49 slevy, #90 příplatky, #366 filtrování v katalogu.
- Platební údaje účastníka: #289, #320.
- Drobné nálezy z review: #1372, #1375, #1391, #1465.

- Další otevřené: #1520 náhradníci a termín v potvrzení, #1420, #1148, #707, #708, #127, #496, #320; PR #1500 storno poplatky, #1503, #1536, #1538, #1462, refaktory #1524 a #1531.
- Texty #1472, #1473 a #1474 už jsou v auditované verzi hotové, nález k nim je přípustný.

**Platná rozhodnutí** (`docs/rozhodnuti/README.md`)

- Přihláška: D-009, D-012, D-045, D-118 rozepsaná přihláška, D-129 odkaz po odeslání, D-137 začatý termín, D-094 obsazenost se veřejně neukazuje.
- Platby: D-051, D-087, D-099, D-102, D-119 oprava platby, D-149 dialog zápisu, D-154, D-180, D-273, D-339, D-341, D-353, D-363, D-364.
- Obecné: D-198 „Jméno +N“, D-358 překročení hodnoty, D-395, D-399.

Nález proti platnému rozhodnutí je přípustný jen s novým důkazem z průchodu (agent kvůli němu selhal nebo bloudil). Označte ho „proti D-xxx“, rozhodne PM.

**Rozhodnuto po pilotu** (PM, 1. 1. 2027, `out/rozhodnuti.md`)

- Nechat, jak je, nehlásit znovu: N01, N03, N04, N06, N08, N13, N14.
- Opravují #1547 až #1553.
