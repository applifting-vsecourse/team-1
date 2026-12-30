# Otevřené otázky

> Generováno z [`otazky.yaml`](otazky.yaml) (`python generate.py`). Needituj, měň YAML.

**43 neuzavřených** otázek, **97 uzavřených**.

## Role

| Role | Popis | Kdo |
| --- | --- | --- |
| `pm` | product manager | Adam |
| `tech-lead` | tech lead | Honza |
| `design` | design | Kuba |
| `qa` | QA | Petr |
| `po` | product owner, za klienta | Tomáš |

## Kdo má tah

### `pm` (Adam): 8

| ID | Otázka | Dotčené US | Priorita | Proč |
| --- | --- | --- | --- | --- |
| [Q-BEZ-01](#q-bez-01) | Jaké doklady zaměstnavatelé skutečně vyžadují a kdy a kým se mají vystavovat? | [#162](https://github.com/applifting-vsecourse/team-1/issues/162) | P3 | Nápad (label idea), není ve storkách ani v rozsahu sprintu. |
| [Q-BEZ-02](#q-bez-02) | Jaké doklady vyžadují zdravotní pojišťovny a liší se od dokladů pro zaměstnavatele (#162)? | [#163](https://github.com/applifting-vsecourse/team-1/issues/163) | P3 | Nápad (label idea), není ve storkách ani v rozsahu sprintu. |
| [Q-BEZ-03](#q-bez-03) | Kdo smí které zdravotní údaje vidět a zapisovat, jaké zákonné požadavky platí a má se to řešit jako jeden modul? | [#166](https://github.com/applifting-vsecourse/team-1/issues/166) | P3 | Nápad (label idea), není ve storkách ani v rozsahu sprintu. |
| [Q-NAS-19](#q-nas-19) | Který odkaz organizátor rozesílá zájemcům: přímo formulář /apply/<token>, nebo stránku akce /events/<token> s tlačítkem k přihlášce? | [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) | P3 | Obojí funguje; jde o doporučení v UI. |
| [Q-PLA-19](#q-pla-19) | Má přihlašovatel vidět zaplacenou částku u termínu, který je mezi náhradníky nebo zrušený (peníze zůstávají u termínu, D-088)? Vidí přihlašovatel i ponechanou částku (D-266)? | [#320](https://github.com/applifting-vsecourse/team-1/issues/320) | P3 | Ticket #320 je otevřený bez priority; D-070 řeší jen náhradníka bez platby. |
| [Q-PRI-25](#q-pri-25) | Co se stane s čekajícími žádostmi účastníků (odhláška, změna termínu), když organizátor vypne schvalování smazáním data? | [US-113](https://github.com/applifting-vsecourse/team-1/issues/206) | P3 | Vznikne až s PR #464 (D-107); okrajový případ. |
| [Q-UBY-06](#q-uby-06) | Jak má organizátor před spuštěním přihlášek předem připravit pokoje nebo konkrétní osoby (páry, rodiny), aby to nenarušilo vyhodnocení? | [US-38](https://github.com/applifting-vsecourse/team-1/issues/38) | P3 | PO řešení nechal na týmu; pro Sprint 4 stačí přiřazení při ručním vyhodnocení. |
| [Q-UCT-07](#q-uct-07) | Má nový magic link zneplatnit jen dříve vydané nepoužité odkazy, nebo i aktivní session? | [#127](https://github.com/applifting-vsecourse/team-1/issues/127) | P3 | Řešit až se zařadí #127 (idea bez priority). |

### `tech-lead` (Honza): 1

| ID | Otázka | Dotčené US | Priorita | Proč |
| --- | --- | --- | --- | --- |
| [Q-TEC-07](#q-tec-07) | Dopad zneplatnění magic linků na E2E (`magic-link.spec.ts`, `set-password.spec.ts`) a zápis pravidla do PROJEKT.md. | [#127](https://github.com/applifting-vsecourse/team-1/issues/127) | P3 | Navazuje na #127; technická část, nejde o rozhodnutí PM. |

### `design` (Kuba): 2

| ID | Otázka | Dotčené US | Priorita | Proč |
| --- | --- | --- | --- | --- |
| [Q-NAS-10](#q-nas-10) | Chybí mobilní rámec (360 px) pořadníku ve Figmě. Kdo ho dodá? | [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) | P3 | US-30 je hotová, mobil stojí na kartě seznamu přihlášek; nic neblokuje. |
| [Q-NAS-18](#q-nas-18) | Má sdílená veřejná hlavička dostat tlačítko „Přihlásit se“, jak ho kreslí rámce katalogu? Netýká se jen katalogu, ale i landingu a formuláře přihlášky. | [US-138 (#264)](https://github.com/applifting-vsecourse/team-1/issues/264) | P3 | Rámce katalogu hlavičku s tlačítkem kreslí, kód ne; nic neblokuje. |

### `qa` (Petr): 0

_Nic._

### `po` (Tomáš): 21

| ID | Otázka | Dotčené US | Priorita | Proč |
| --- | --- | --- | --- | --- |
| [Q-KOM-04](#q-kom-04) | Mají účastníci dostat upozornění, když se na nástěnce objeví něco nového? Je to MVP, nebo Nice to have? | [US-91](https://github.com/applifting-vsecourse/team-1/issues/91) | P2 | PO 11. 11. chce komunitu potvrzených účastníků (§4); ověřit na refinementu 17. 11. |
| [Q-UBY-09](#q-uby-09) | Které stavy přihlášky v termínu se při vyhodnocení přání spolubydlení počítají jako „jméno je v přihláškách termínu“ (potvrzení, K vyhodnocení, náhradníci, zrušení, archivace)? Má být přání na náhradníka „Nesplněno“ (osoba existuje, ale nemá pokoj), nebo „Nelze splnit“? | [#631](https://github.com/applifting-vsecourse/team-1/issues/631) | P2 | PR #683 je sloučené; do odpovědi platí nejkonzervativnější pravidlo (jen potvrzení a K vyhodnocení). |
| [Q-KOM-02](#q-kom-02) | Má být už v MVP, nebo stačí po spuštění přihlášek? | [US-58](https://github.com/applifting-vsecourse/team-1/issues/58) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-LOG-01](#q-log-01) | Které další dokumenty kromě bezinfekčnosti od účastníků potřebuješ? | [US-62](https://github.com/applifting-vsecourse/team-1/issues/62) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-LOG-07](#q-log-07) | Souhlasíš, že je řešíme až nakonec, případně napojením na externí služby? | [US-95](https://github.com/applifting-vsecourse/team-1/issues/95) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-NAS-02](#q-nas-02) | Jaké typy otázek potřebuješ? Má jít podrobný formulář přihlášky uložit jako šablonu pro další akce? Je to spíš MVP, nebo Nice to have? | [US-19](https://github.com/applifting-vsecourse/team-1/issues/19) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-NAS-17](#q-nas-17) | Má mít organizátor možnost veřejně zobrazovat kapacitu a obsazenost akce (například v katalogu)? | [US-123 (#216)](https://github.com/applifting-vsecourse/team-1/issues/216), [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) | P3 | Zatím platí D-094 (kapacita se nezveřejňuje); nic neblokuje. |
| [Q-NAS-20](#q-nas-20) | Co má kopírování pokojů udělat při shodě názvů a mezi termíny s jiným režimem pokojů: kopii odmítnout, kolidující pokoje přeskočit, nebo přejmenovat? | [US-100](https://github.com/applifting-vsecourse/team-1/issues/193) | P3 | Dnes se kopie odmítne; #373 je nice to have. |
| [Q-PLA-06](#q-pla-06) | Kdo ověří nárok na slevu (např. členství ve spolku)? | [US-49](https://github.com/applifting-vsecourse/team-1/issues/49) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PLA-08](#q-pla-08) | Má systém organizátora upozornit hned po první zmeškané splátce? | [US-89](https://github.com/applifting-vsecourse/team-1/issues/89) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PLA-09](#q-pla-09) | Jaké příplatky nabízíš? Vybírají se v přihlášce, nebo až po potvrzení? | [US-90](https://github.com/applifting-vsecourse/team-1/issues/90) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PLT-01](#q-plt-01) | Které části má mít každá akce vždy (přihláška, platby) a které si má organizátor zapínat podle potřeby? | [US-20](https://github.com/applifting-vsecourse/team-1/issues/20) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PLT-03](#q-plt-03) | Je v pořádku, že první ročník běží bez účtování, nebo je to nutnost? | [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PRE-03](#q-pre-03) | Které sestavy tiskneš nejčastěji kromě seznamu do autobusu? | [US-55](https://github.com/applifting-vsecourse/team-1/issues/55) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PRI-01](#q-pri-01) | Jaké výjimky dnes děláš (stálí účastníci, tým, sourozenci)? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | P3 | PM 31. 10.: otázka není prioritní a nebrání mergi #232. |
| [Q-PRI-09](#q-pri-09) | Používáš okna pro podání přihlášek podle věku či jiných údajů? | [US-87](https://github.com/applifting-vsecourse/team-1/issues/87) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-PRI-10](#q-pri-10) | Kdo je smí vidět, jak dlouho se uchovávají a má o záznamu účastník vědět? Potřebuješ to na kempu? | [US-88](https://github.com/applifting-vsecourse/team-1/issues/88) | P3 | GDPR má podle PO 28. 10. nízkou prioritu. |
| [Q-PRI-24](#q-pri-24) | Stačí, když organizátor při ručním přidání přihlášky v systému potvrdí, že souhlas přihlašovatele se zpracováním údajů získal, nebo je potřeba jiný doklad? | [US-83](https://github.com/applifting-vsecourse/team-1/issues/83) | P3 | Funkce je hotová (PR #344), jde jen o právní potvrzení; nic neblokuje. |
| [Q-TEC-01](#q-tec-01) | Kolik lidí loni podalo přihlášku v první hodině? Jak předejít selhání systému ten večer? | [US-74](https://github.com/applifting-vsecourse/team-1/issues/74) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-TEC-02](#q-tec-02) | Jakou ztrátu dat je PO ochoten unést (hodina, den)? | [US-76](https://github.com/applifting-vsecourse/team-1/issues/76) | P3 | Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí. |
| [Q-UCT-02](#q-uct-02) | Od kolika let může účastník podat přihlášku sám? Platí to pro všechny akce stejně, nebo si to nastaví organizátor? | [US-07](https://github.com/applifting-vsecourse/team-1/issues/7) | P3 | US-07 není v prioritách Sprintu 4 (PO 11. 11.). |

## Rozhodnuto, ale nezapsáno v dokumentaci

| ID | Otázka | Dotčené US | Rozhodnutí | Zapsat do |
| --- | --- | --- | --- | --- |
| [Q-PRI-07](#q-pri-07) | Ověřit u PO rozhodnutí D-100: dokud neběží storno podmínky, účastník si mění přihlášku, termíny i odhlášku bez schválení; schvaluje až organizátor po začátku storno podmínek. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.) | [US-84](https://github.com/applifting-vsecourse/team-1/issues/84) | [D-100](../rozhodnuti/README.md#d-100): Před začátkem storno podmínek si účastník mění přihlášku a termíny bez schválení | – |
| [Q-UBY-03](#q-uby-03) | Mají být zájmena v přihlášce jako nepovinné pole? Organizátor LARP tábora je plánuje do přihlášek přidat. | [US-38](https://github.com/applifting-vsecourse/team-1/issues/38) | [D-161](../rozhodnuti/README.md#d-161): Individuální ubytování: zobrazení, viditelnost a navazující story | – |
| [Q-PLT-07](#q-plt-07) | Co patří do admin portálu platformy kromě náhledu organizací a fakturace (deaktivace, audit log, statistiky, podpora)? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186) | [D-367](../rozhodnuti/README.md#d-367): Správce platformy: seznam a detail organizací jen pro čtení | – |
| [Q-PLT-08](#q-plt-08) | Má se organizacím jen vyúčtovat (přehled k ruční fakturaci, jak říká US-70), nebo má platforma faktury vystavovat a evidovat jejich úhradu? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) | [D-368](../rozhodnuti/README.md#d-368): Vyúčtování poplatku: fakturační údaje organizace a stav u akce | – |
| [Q-PLT-10](#q-plt-10) | Jak se řeší odběratel a plátce, tedy fakturační údaje organizace (IČO, adresa, DPH)? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186) | [D-368](../rozhodnuti/README.md#d-368): Vyúčtování poplatku: fakturační údaje organizace a stav u akce | – |
| [Q-PLT-12](#q-plt-12) | Smí správce platformy vidět osobní údaje účastníků, nebo jen agregáty? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186) | [D-367](../rozhodnuti/README.md#d-367): Správce platformy: seznam a detail organizací jen pro čtení | – |
| [Q-PLA-18](#q-pla-18) | Má systém při souhrnné platbě nabídnout započtení přeplatku jednoho termínu proti dluhu jiného termínu (organizátor potvrdí), nebo se přeplatek vždy vrací vratkou (D-088)? | [US-127](https://github.com/applifting-vsecourse/team-1/issues/220) | [D-362](../rozhodnuti/README.md#d-362): Přeplatek jednoho termínu může organizátor započíst proti dluhu jiného | – |
| [Q-UCT-11](#q-uct-11) | Jaké údaje o sobě navzájem uvidí potvrzení účastníci téže akce a jak se k tomu dává souhlas? | [US-92](https://github.com/applifting-vsecourse/team-1/issues/92) | [D-390](../rozhodnuti/README.md#d-390): Seznam účastníků a chat akce: oprávněný zájem, jen dospělí, modul Dokumenty a logistika | `docs/LEGAL.md`, `docs/PROJEKT.md` |
| [Q-UBY-07](#q-uby-07) | Ukazovat spolubydlícům v Moje přihláška celá jména, nebo jen křestní (GDPR)? | [US-144](https://github.com/applifting-vsecourse/team-1/issues/504) | [D-162](../rozhodnuti/README.md#d-162): Spolubydlící v Moje přihláška se zatím neukazují | – |
| [Q-PRI-26](#q-pri-26) | Které kroky a v jakém pořadí má přehled kroků po registraci ukazovat, kdy je „hotovo“ u stravování a zdraví a co s archivovanou přihláškou? | [US-149](https://github.com/applifting-vsecourse/team-1/issues/509) | [D-163](../rozhodnuti/README.md#d-163): Přehled kroků po registraci: pořadí a potvrzení bez omezení | – |
| [Q-UBY-08](#q-uby-08) | V jakém pořadí nabízet pokoje při přiřazení účastníka (pohlaví, volná lůžka)? | [#534](https://github.com/applifting-vsecourse/team-1/issues/534) | [D-165](../rozhodnuti/README.md#d-165): Řazení nabídky pokojů při přiřazení | – |

## Tickety k založení

_Nic._

## Podle epiců

### Epic: komunikace

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-KOM-04](#q-kom-04) | Mají účastníci dostat upozornění, když se na nástěnce objeví něco nového? Je to MVP, nebo Nice to have? | [US-91](https://github.com/applifting-vsecourse/team-1/issues/91) | otevřeno | P2 | `po` |
| [Q-KOM-02](#q-kom-02) | Má být už v MVP, nebo stačí po spuštění přihlášek? | [US-58](https://github.com/applifting-vsecourse/team-1/issues/58) | otevřeno | P3 | `po` |
| [Q-LOG-07](#q-log-07) | Souhlasíš, že je řešíme až nakonec, případně napojením na externí služby? | [US-95](https://github.com/applifting-vsecourse/team-1/issues/95) | otevřeno | P3 | `po` |

### Epic: moje přihláška

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-PRI-07](#q-pri-07) | Ověřit u PO rozhodnutí D-100: dokud neběží storno podmínky, účastník si mění přihlášku, termíny i odhlášku bez schválení; schvaluje až organizátor po začátku storno podmínek. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.) | [US-84](https://github.com/applifting-vsecourse/team-1/issues/84) | rozhodnuto, nezapsáno | P2 | `pm` |
| [Q-PRI-26](#q-pri-26) | Které kroky a v jakém pořadí má přehled kroků po registraci ukazovat, kdy je „hotovo“ u stravování a zdraví a co s archivovanou přihláškou? | [US-149](https://github.com/applifting-vsecourse/team-1/issues/509) | rozhodnuto, nezapsáno | P2 | `pm` |

### Epic: nastavení akce

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-NAS-02](#q-nas-02) | Jaké typy otázek potřebuješ? Má jít podrobný formulář přihlášky uložit jako šablonu pro další akce? Je to spíš MVP, nebo Nice to have? | [US-19](https://github.com/applifting-vsecourse/team-1/issues/19) | otevřeno | P3 | `po` |
| [Q-NAS-10](#q-nas-10) | Chybí mobilní rámec (360 px) pořadníku ve Figmě. Kdo ho dodá? | [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) | otevřeno | P3 | `design` |
| [Q-NAS-17](#q-nas-17) | Má mít organizátor možnost veřejně zobrazovat kapacitu a obsazenost akce (například v katalogu)? | [US-123 (#216)](https://github.com/applifting-vsecourse/team-1/issues/216), [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) | otevřeno | P3 | `po` |
| [Q-NAS-19](#q-nas-19) | Který odkaz organizátor rozesílá zájemcům: přímo formulář /apply/<token>, nebo stránku akce /events/<token> s tlačítkem k přihlášce? | [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) | otevřeno | P3 | `pm` |
| [Q-PLT-01](#q-plt-01) | Které části má mít každá akce vždy (přihláška, platby) a které si má organizátor zapínat podle potřeby? | [US-20](https://github.com/applifting-vsecourse/team-1/issues/20) | otevřeno | P3 | `po` |

### Epic: platby

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-BEZ-01](#q-bez-01) | Jaké doklady zaměstnavatelé skutečně vyžadují a kdy a kým se mají vystavovat? | [#162](https://github.com/applifting-vsecourse/team-1/issues/162) | otevřeno | P3 | `pm` |
| [Q-BEZ-02](#q-bez-02) | Jaké doklady vyžadují zdravotní pojišťovny a liší se od dokladů pro zaměstnavatele (#162)? | [#163](https://github.com/applifting-vsecourse/team-1/issues/163) | otevřeno | P3 | `pm` |
| [Q-PLA-08](#q-pla-08) | Má systém organizátora upozornit hned po první zmeškané splátce? | [US-89](https://github.com/applifting-vsecourse/team-1/issues/89) | otevřeno | P3 | `po` |
| [Q-PLA-18](#q-pla-18) | Má systém při souhrnné platbě nabídnout započtení přeplatku jednoho termínu proti dluhu jiného termínu (organizátor potvrdí), nebo se přeplatek vždy vrací vratkou (D-088)? | [US-127](https://github.com/applifting-vsecourse/team-1/issues/220) | rozhodnuto, nezapsáno | P3 | `po` |
| [Q-PLA-19](#q-pla-19) | Má přihlašovatel vidět zaplacenou částku u termínu, který je mezi náhradníky nebo zrušený (peníze zůstávají u termínu, D-088)? Vidí přihlašovatel i ponechanou částku (D-266)? | [#320](https://github.com/applifting-vsecourse/team-1/issues/320) | otevřeno | P3 | `pm` |
| [Q-PRI-25](#q-pri-25) | Co se stane s čekajícími žádostmi účastníků (odhláška, změna termínu), když organizátor vypne schvalování smazáním data? | [US-113](https://github.com/applifting-vsecourse/team-1/issues/206) | otevřeno | P3 | `pm` |

### Epic: platforma a web

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-NAS-18](#q-nas-18) | Má sdílená veřejná hlavička dostat tlačítko „Přihlásit se“, jak ho kreslí rámce katalogu? Netýká se jen katalogu, ale i landingu a formuláře přihlášky. | [US-138 (#264)](https://github.com/applifting-vsecourse/team-1/issues/264) | otevřeno | P3 | `design` |
| [Q-PLT-03](#q-plt-03) | Je v pořádku, že první ročník běží bez účtování, nebo je to nutnost? | [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) | otevřeno | P3 | `po` |
| [Q-PLT-07](#q-plt-07) | Co patří do admin portálu platformy kromě náhledu organizací a fakturace (deaktivace, audit log, statistiky, podpora)? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186) | rozhodnuto, nezapsáno | P3 | `pm` |
| [Q-PLT-08](#q-plt-08) | Má se organizacím jen vyúčtovat (přehled k ruční fakturaci, jak říká US-70), nebo má platforma faktury vystavovat a evidovat jejich úhradu? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) | rozhodnuto, nezapsáno | P3 | `pm` |
| [Q-PLT-10](#q-plt-10) | Jak se řeší odběratel a plátce, tedy fakturační údaje organizace (IČO, adresa, DPH)? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186) | rozhodnuto, nezapsáno | P3 | `pm` |
| [Q-PLT-12](#q-plt-12) | Smí správce platformy vidět osobní údaje účastníků, nebo jen agregáty? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186) | rozhodnuto, nezapsáno | P3 | `pm` |

### Epic: podání přihlášky

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-PLA-06](#q-pla-06) | Kdo ověří nárok na slevu (např. členství ve spolku)? | [US-49](https://github.com/applifting-vsecourse/team-1/issues/49) | otevřeno | P3 | `po` |
| [Q-PLA-09](#q-pla-09) | Jaké příplatky nabízíš? Vybírají se v přihlášce, nebo až po potvrzení? | [US-90](https://github.com/applifting-vsecourse/team-1/issues/90) | otevřeno | P3 | `po` |
| [Q-PRI-09](#q-pri-09) | Používáš okna pro podání přihlášek podle věku či jiných údajů? | [US-87](https://github.com/applifting-vsecourse/team-1/issues/87) | otevřeno | P3 | `po` |
| [Q-TEC-01](#q-tec-01) | Kolik lidí loni podalo přihlášku v první hodině? Jak předejít selhání systému ten večer? | [US-74](https://github.com/applifting-vsecourse/team-1/issues/74) | otevřeno | P3 | `po` |
| [Q-UCT-02](#q-uct-02) | Od kolika let může účastník podat přihlášku sám? Platí to pro všechny akce stejně, nebo si to nastaví organizátor? | [US-07](https://github.com/applifting-vsecourse/team-1/issues/7) | otevřeno | P3 | `po` |

### Epic: správa přihlášek

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-LOG-01](#q-log-01) | Které další dokumenty kromě bezinfekčnosti od účastníků potřebuješ? | [US-62](https://github.com/applifting-vsecourse/team-1/issues/62) | otevřeno | P3 | `po` |
| [Q-PRE-03](#q-pre-03) | Které sestavy tiskneš nejčastěji kromě seznamu do autobusu? | [US-55](https://github.com/applifting-vsecourse/team-1/issues/55) | otevřeno | P3 | `po` |
| [Q-PRI-01](#q-pri-01) | Jaké výjimky dnes děláš (stálí účastníci, tým, sourozenci)? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | otevřeno | P3 | `po` |
| [Q-PRI-10](#q-pri-10) | Kdo je smí vidět, jak dlouho se uchovávají a má o záznamu účastník vědět? Potřebuješ to na kempu? | [US-88](https://github.com/applifting-vsecourse/team-1/issues/88) | otevřeno | P3 | `po` |
| [Q-PRI-24](#q-pri-24) | Stačí, když organizátor při ručním přidání přihlášky v systému potvrdí, že souhlas přihlašovatele se zpracováním údajů získal, nebo je potřeba jiný doklad? | [US-83](https://github.com/applifting-vsecourse/team-1/issues/83) | otevřeno | P3 | `po` |

### Epic: stravování a zdraví

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-BEZ-03](#q-bez-03) | Kdo smí které zdravotní údaje vidět a zapisovat, jaké zákonné požadavky platí a má se to řešit jako jeden modul? | [#166](https://github.com/applifting-vsecourse/team-1/issues/166) | otevřeno | P3 | `pm` |

### Epic: technický základ

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-TEC-02](#q-tec-02) | Jakou ztrátu dat je PO ochoten unést (hodina, den)? | [US-76](https://github.com/applifting-vsecourse/team-1/issues/76) | otevřeno | P3 | `po` |
| [Q-TEC-07](#q-tec-07) | Dopad zneplatnění magic linků na E2E (`magic-link.spec.ts`, `set-password.spec.ts`) a zápis pravidla do PROJEKT.md. | [#127](https://github.com/applifting-vsecourse/team-1/issues/127) | otevřeno | P3 | `tech-lead` |

### Epic: ubytování

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-UBY-07](#q-uby-07) | Ukazovat spolubydlícům v Moje přihláška celá jména, nebo jen křestní (GDPR)? | [US-144](https://github.com/applifting-vsecourse/team-1/issues/504) | rozhodnuto, nezapsáno | P2 | `pm` |
| [Q-UBY-08](#q-uby-08) | V jakém pořadí nabízet pokoje při přiřazení účastníka (pohlaví, volná lůžka)? | [#534](https://github.com/applifting-vsecourse/team-1/issues/534) | rozhodnuto, nezapsáno | P2 | `pm` |
| [Q-UBY-09](#q-uby-09) | Které stavy přihlášky v termínu se při vyhodnocení přání spolubydlení počítají jako „jméno je v přihláškách termínu“ (potvrzení, K vyhodnocení, náhradníci, zrušení, archivace)? Má být přání na náhradníka „Nesplněno“ (osoba existuje, ale nemá pokoj), nebo „Nelze splnit“? | [#631](https://github.com/applifting-vsecourse/team-1/issues/631) | otevřeno | P2 | `po` |
| [Q-NAS-20](#q-nas-20) | Co má kopírování pokojů udělat při shodě názvů a mezi termíny s jiným režimem pokojů: kopii odmítnout, kolidující pokoje přeskočit, nebo přejmenovat? | [US-100](https://github.com/applifting-vsecourse/team-1/issues/193) | otevřeno | P3 | `po` |
| [Q-UBY-03](#q-uby-03) | Mají být zájmena v přihlášce jako nepovinné pole? Organizátor LARP tábora je plánuje do přihlášek přidat. | [US-38](https://github.com/applifting-vsecourse/team-1/issues/38) | rozhodnuto, nezapsáno | P3 | `pm` |
| [Q-UBY-06](#q-uby-06) | Jak má organizátor před spuštěním přihlášek předem připravit pokoje nebo konkrétní osoby (páry, rodiny), aby to nenarušilo vyhodnocení? | [US-38](https://github.com/applifting-vsecourse/team-1/issues/38) | otevřeno | P3 | `pm` |

### Epic: účty

| ID | Otázka | Dotčené US | Stav | Priorita | Čeká na |
| --- | --- | --- | --- | --- | --- |
| [Q-UCT-11](#q-uct-11) | Jaké údaje o sobě navzájem uvidí potvrzení účastníci téže akce a jak se k tomu dává souhlas? | [US-92](https://github.com/applifting-vsecourse/team-1/issues/92) | rozhodnuto, nezapsáno | P2 | `pm` |
| [Q-UCT-07](#q-uct-07) | Má nový magic link zneplatnit jen dříve vydané nepoužité odkazy, nebo i aktivní session? | [#127](https://github.com/applifting-vsecourse/team-1/issues/127) | otevřeno | P3 | `pm` |

## Uzavřeno

| ID | Otázka | Dotčené US | Důvod |
| --- | --- | --- | --- |
| [Q-PRI-02](#q-pri-02) | Ověřit u PO rozhodnutí D-099: lhůtu na zaplacení (výchozí 10 dní) si nastaví organizátor u akce; když se místo uvolní v okně „začátek termínu minus lhůta“, přihláška je rovnou po splatnosti a platba se urguje. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.) | [US-31](https://github.com/applifting-vsecourse/team-1/issues/31) | Organizátor si u akce nastaví lhůtu na zaplacení; výchozí je 10 dní od potvrzení. Když se místo uvolní v okně „začátek termínu minus lhůta“ (např. týden před akcí při lhůtě 10 dní), potvrzená přihláška se rovnou označí jako po splatnosti, aby se urgovala platba. PO potvrdil 4. 11. 2026; výhybku bez upomínky kryje ruční výzva (D-102). |
| [Q-PRI-03](#q-pri-03) | Platí pro změnu termínu stejné storno podmínky jako pro odhlášku (US-47)? | [US-32](https://github.com/applifting-vsecourse/team-1/issues/32) | Organizátor u akce napíše storno podmínky jako volný text (nejvýše 2000 znaků), jeden pro odhlášku i změnu termínu. Systém z nich nic nepočítá a nevytváří storno poplatky ani vratky (D-051). Od kdy změny schvaluje organizátor, řídí datum podle D-100, ne tento text. Výpočet storna je mimo MVP. |
| [Q-PRI-04](#q-pri-04) | Platí pravidlo „odhlášená přihláška se nepočítá do kontroly duplicity“ i pro termín zrušený organizátorem při vyhodnocení (stav „Zrušená“)? | [US-32](https://github.com/applifting-vsecourse/team-1/issues/32), [#160](https://github.com/applifting-vsecourse/team-1/issues/160) | Kód nepočítá zrušené termíny do kontroly duplicity (applications.repository.ts); D-045 beze změny. |
| [Q-PRI-05](#q-pri-05) | Vyhodnocuje se každý týden zvlášť? Navrhujeme ano. | [US-82](https://github.com/applifting-vsecourse/team-1/issues/82) | Board: „Akce = jeden celek s více termíny, každý termín se vyhodnocuje zvlášť.“ (PROJEKT.md §9). |
| [Q-PRI-06](#q-pri-06) | Ruční, nebo automatické schvalování přihlášek a e-mailů? | [US-82](https://github.com/applifting-vsecourse/team-1/issues/82) | PROJEKT.md §9, 23. 10.: organizátor si nastaví ruční, nebo automatické vyhodnocování. Zařazeno k US-82 jen kvůli epicu. |
| [Q-PRI-08](#q-pri-08) | Jak se účastník vrací do aplikace? (odpověď: nápady nechává PO na týmu) | [US-84](https://github.com/applifting-vsecourse/team-1/issues/84) | Status s PO 28. 10.: důvod k návratu účastníka (úprava přihlášky, platba, kontakt na organizátora), nápady nechává PO na týmu. Zařazeno k US-84 jen kvůli epicu. |
| [Q-PRI-11](#q-pri-11) | Má se formát data narození řídit jazykem aplikace, nebo jazykem systému (a co na jiných zařízeních)? | [#177](https://github.com/applifting-vsecourse/team-1/issues/177) | Formát data narození se řídí jazykem aplikace (cs / en-GB), D-075, PR #226. |
| [Q-NAS-01](#q-nas-01) | Vyhovuje to tak pro všechny akce, nebo má mít organizátor možnost přihlášky po naplnění úplně zavřít? | [US-18](https://github.com/applifting-vsecourse/team-1/issues/18) | Po naplnění jdou nové přihlášky mezi náhradníky; přihlášky jde kdykoli pozastavit (D-082), plánované uzavření řeší US-18. |
| [Q-NAS-03](#q-nas-03) | Stačí kopie celé akce, nebo chceš areál a formulář spravovat zvlášť (US-81)? Je to spíš MVP, nebo Nice to have? | [US-21](https://github.com/applifting-vsecourse/team-1/issues/21) | Stačí kopie celé akce z minulého ročníku. Samostatně ukládaný areál a šablona formuláře, které by se vybíraly při zakládání akce, se nedělají. |
| [Q-NAS-04](#q-nas-04) | Co všechno má přihlašovatel o akci vidět, než podá přihlášku? Má být stránka dostupná komukoliv, nebo jen přes odkaz od organizátora? | [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) | Každá akce s funkčním odkazem na přihlášku má stálou veřejnou stránku /events/<publicToken> bez přihlášení, i když není v katalogu; katalog na ni jen odkazuje. Akce bez funkčního odkazu a neznámý token vrací 404. Stránka ukazuje název, organizaci, místo, popis, termíny s cenami, kontakt a jednu fotku (do 2 MB, JPG nebo PNG podle obsahu, uložená v databázi); kapacitu ani obsazenost ne (D-094). Název akce se mění jen ve formuláři Veřejné údaje. |
| [Q-NAS-05](#q-nas-05) | Jaká pole veřejných údajů o akci (fotografie atd.) se mají zobrazovat na veřejné stránce? | [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) | Každá akce s funkčním odkazem na přihlášku má stálou veřejnou stránku /events/<publicToken> bez přihlášení, i když není v katalogu; katalog na ni jen odkazuje. Akce bez funkčního odkazu a neznámý token vrací 404. Stránka ukazuje název, organizaci, místo, popis, termíny s cenami, kontakt a jednu fotku (do 2 MB, JPG nebo PNG podle obsahu, uložená v databázi); kapacitu ani obsazenost ne (D-094). Název akce se mění jen ve formuláři Veřejné údaje. |
| [Q-NAS-06](#q-nas-06) | Stačí kopie celé akce, nebo chceš areál a formulář spravovat zvlášť a vybírat je při zakládání akce? **Duplicita s [Q-NAS-03](#q-nas-03).** | [US-81](https://github.com/applifting-vsecourse/team-1/issues/81) | Duplikát Q-NAS-03. |
| [Q-NAS-07](#q-nas-07) | Přidají se zkopírované pokoje k existujícím pokojům cílového termínu, nebo je nahradí? | [US-100](https://github.com/applifting-vsecourse/team-1/issues/193), [US-99](https://github.com/applifting-vsecourse/team-1/issues/192) | Organizátor zkopíruje pokoje z jiného termínu téže akce; má-li cílový termín pokoje, zvolí „přidat ke stávajícím“, nebo „nahradit“. Kopie je jednorázová, pokoje jsou pak nezávislé; kopíruje se název, kapacita, pohlaví a počet přistýlek (D-179). Zdroj s jiným režimem pokojů nejde zvolit; při „přidat“ se kopie s kolizí názvů odmítne celá. Po kopii jen toast. |
| [Q-UCT-01](#q-uct-01) | Mají e-maily chodit i samotnému účastníkovi, nebo jen přihlašovateli? Navrhujeme oběma. | [US-05](https://github.com/applifting-vsecourse/team-1/issues/5) | Všechny e-maily jdou přihlašovateli (KATALOG, D-034); PO 4. 11.: „E-maily: OK.“ |
| [Q-UCT-03](#q-uct-03) | Má si nová organizace založit svůj profil v systému sám, nebo mu ho připravíme my? | [US-08](https://github.com/applifting-vsecourse/team-1/issues/8) | Nepřímá odpověď: status s PO 28. 10. řadí „založení organizace formou self-onboardingu“ do odsouhlaseného rozsahu sprintu. |
| [Q-UCT-04](#q-uct-04) | Organizace: musí ji mít každý organizátor, nebo může pořádat akce sám? | [US-08](https://github.com/applifting-vsecourse/team-1/issues/8) | Organizátor se zaregistruje e-mailem a heslem, ověří e-mail odkazem (D-109) a založí organizaci bez schvalování správcem platformy; dokud nedoplní profil (kontaktní e-mail, telefon, bankovní účet), nezaloží akci. Každý organizátor patří do organizace. Účet přihlašovatele dál vzniká jen odesláním přihlášky. |
| [Q-UCT-05](#q-uct-05) | Potřebují lidé v administraci rozdílná oprávnění (např. pokladník jen platby), nebo pro začátek stačí, že všichni vidí všechno? | [US-11](https://github.com/applifting-vsecourse/team-1/issues/11) | Všichni členové organizace vidí vše (OrganizationMember bez role); role až s US-11. |
| [Q-UCT-06](#q-uct-06) | Zabírají členové organizačního týmu lůžka v kapacitě akce? Platí za účast? | [US-93](https://github.com/applifting-vsecourse/team-1/issues/93) | Členové organizačního týmu zabírají lůžka v kapacitě akce a lze je přiřadit na lůžko. Za účast neplatí, žádná platba se po nich neeviduje. |
| [Q-UCT-08](#q-uct-08) | Je pro klienta v pořádku, že obecná chybová hláška loginu zůstává bez nápovědy, jen s radou zkontrolovat e-mail z přihlášky? | [#187](https://github.com/applifting-vsecourse/team-1/issues/187) | Obecná hláška loginu zůstává (nesmí prozradit existenci účtu, US-02), doplní se nápověda u pole e-mail. |
| [Q-UCT-09](#q-uct-09) | Mají se v textech důsledně používat slova „přihlašovatel“ a „účastník“ podle slovníku, i když rodič rozdíl nepozná? | [#187](https://github.com/applifting-vsecourse/team-1/issues/187) | Slovník je závazný (D-032); zbylé texty v UI opraví úklid N-100. |
| [Q-PLA-01](#q-pla-01) | Vadí, že když přihlašovatel odešle formulář přihlášky za více účastníků, dostane každá přihláška v termínu vlastní variabilní symbol (účastník se dvěma termíny tedy platí dvě platby)? | [US-41](https://github.com/applifting-vsecourse/team-1/issues/41) | Rozhodnuto 21. 10.: jeden souhrnný e-mail, u každé přihlášky v termínu vlastní částka a variabilní symbol. Potvrzeno 28. 10. (platba se váže k termínu). |
| [Q-PLA-02](#q-pla-02) | Stačí nahrání výpisu, nebo čekáte, že si systém platby načte z bankovního účtu sám? U které banky máte bankovní účet a můžete nám k němu zřídit přístup pro čtení? Blokuje ready. | [US-43](https://github.com/applifting-vsecourse/team-1/issues/43) | Pro Sprint 4 stačí nahrát výpis v CSV z jedné banky (Fio) nebo v jednoduchém generickém formátu; formáty všech českých bank se nepodporují. Jednoznačné platby se spárují podle variabilního symbolu, nespárované vyřeší organizátor ručně a vidí důvod. Přímé napojení na banku je mimo sprint. |
| [Q-PLA-03](#q-pla-03) | Co po jediné výzvě k zaplacení bez reakce (výzva se neopakuje, D-102): jen označit pro telefonát (US-45), nebo má systém přihlášku po nějaké době sám zrušit? | [US-46](https://github.com/applifting-vsecourse/team-1/issues/46) | Po jediné výzvě se nic automaticky neruší: po lhůtě jen výzva (D-102, diagram životního cyklu); zrušení je na organizátorovi. |
| [Q-PLA-04](#q-pla-04) | Jak se počítá storno při odhlášce méně než 30 dní před akcí: procento z ceny, pevná částka, nebo podle toho, jestli se za účastníka najde náhradník? | [US-47](https://github.com/applifting-vsecourse/team-1/issues/47) | Organizátor u akce napíše storno podmínky jako volný text (nejvýše 2000 znaků), jeden pro odhlášku i změnu termínu. Systém z nich nic nepočítá a nevytváří storno poplatky ani vratky (D-051). Od kdy změny schvaluje organizátor, řídí datum podle D-100, ne tento text. Výpočet storna je mimo MVP. |
| [Q-PLA-05](#q-pla-05) | Doúčtovává pořadatel po akci? Rozpočítání výdaje mezi účastníky je samostatná otázka. | [US-48](https://github.com/applifting-vsecourse/team-1/issues/48) | US-48 (#48) uzavřena jako not planned 10. 10. 2026, mimo rozsah MVP. |
| [Q-PLA-07](#q-pla-07) | Má pořadatel účastníky ze zahraničí? | [US-50](https://github.com/applifting-vsecourse/team-1/issues/50) | US-50 (#50) uzavřena jako not planned 10. 10. 2026, platba kartou se nenabízí (D-002). |
| [Q-PLA-10](#q-pla-10) | Co s už zapsanými platbami a už vydanými variabilními symboly (migrace, nebo přepsání seedu)? | [#174](https://github.com/applifting-vsecourse/team-1/issues/174) | Rozhodnuto D-090 (stará platební data smazána, seed přepsán) a provedeno. |
| [Q-PLA-11](#q-pla-11) | K jaké přihlášce v termínu patří přeplatek a co se stane s platbou zrušeného termínu nebo náhradníka? | [#174](https://github.com/applifting-vsecourse/team-1/issues/174) | Platba na VS přihlášky v termínu bez dluhu (náhradník, zrušená, již zaplacená) se zapíše jako přeplatek té přihlášky v termínu. Nic se neodmítá. Přeplatek se nepřevádí na jinou přihlášku v termínu a vrací se vratkou. Platba zrušeného termínu nebo náhradníka zůstává u své přihlášky v termínu. |
| [Q-PLA-12](#q-pla-12) | Patří editace a doplnění platby do tohoto ticketu (dnes US-44 umí zápis a zrušení, ne úpravu)? | [#174](https://github.com/applifting-vsecourse/team-1/issues/174), [US-44](https://github.com/applifting-vsecourse/team-1/issues/44) | Editace a oprava zapsané platby nepatří do US-137, řeší ji US-112 (#205). PM 2026-11-01. |
| [Q-PLA-13](#q-pla-13) | Je ticket o platbě v termínu zařazen do dalšího sprintu? | [#174](https://github.com/applifting-vsecourse/team-1/issues/174) | US-137 (#174) je zařazena do aktuálního sprintu (PM 2026-11-01). |
| [Q-PLA-14](#q-pla-14) | Ověřit u PO pravidlo D-087: souhrnná platba se rozdělí od nejstaršího termínu, nedoplatek zůstane na nejpozdějším, přeplatek na poslední potvrzené přihlášce v termínu. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.) | [US-127](https://github.com/applifting-vsecourse/team-1/issues/220), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) | Platba na souhrnný VS se rozdělí na potvrzené přihlášky v termínu s dluhem, od nejstaršího data konání (shoda: podle `Term.number`), každou nejvýše do výše jejího dluhu. Nedoplatek zůstane na nejpozdějším termínu. Přeplatek se zapíše na poslední potvrzenou přihlášku v termínu v tomto pořadí (bez potvrzené na poslední přihlášku v termínu). |
| [Q-PLA-15](#q-pla-15) | Jak se opraví souhrnná platba rozdělená do víc řádků se společným `receiptId` (oprava částky nebo termínu v US-112)? | [US-112](https://github.com/applifting-vsecourse/team-1/issues/205), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) | Oprava zapsané platby nebo vratky stornuje celý původní příjem (všechny řádky se stejným receiptId) a v jedné transakci vytvoří náhradní příjem (correctsReceiptId); souhrnná platba se rozpočítá znovu podle D-087. Původní hodnoty zůstávají v historii jako opravené; vratku nelze opravit nad přeplatek. |
| [Q-PLA-16](#q-pla-16) | Vytvoří „označení vrácení“ v US-132 zápornou platbu na přihlášku v termínu (vratka z US-137), nebo je to samostatný příznak? | [US-132](https://github.com/applifting-vsecourse/team-1/issues/247), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) | Platba na souhrnný VS vytvoří víc řádků se stejným `receiptId`. Zrušení jednoho řádku zruší celou skupinu. Vratka se zadává přes `termId` (bez něj chyba) a je jeden záporný řádek na jedné přihlášce v termínu, omezený jejím přeplatkem. Zápis: cesta plateb přihlášky + volitelný `termId` (bez něj souhrn). |
| [Q-PLA-17](#q-pla-17) | Lhůta na zaplacení (10 dní od potvrzení, US-41) je u přihlášky v termínu. Co platí, když souhrnná platba přijde po lhůtě jedné z nich? | [US-41](https://github.com/applifting-vsecourse/team-1/issues/41), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) | D-088: nic se neodmítá; lhůta je jen výzva, přechod do Potvrzená a zaplacená závisí jen na součtu plateb. |
| [Q-UBY-01](#q-uby-01) | Brief uvádí rozdělení do pokojů mezi nutnostmi pro 7. 2., v rozhovoru ale pokoje řešíte na místě. Platí tedy Nice to have? | [US-35](https://github.com/applifting-vsecourse/team-1/issues/35) | Rozdělení účastníků do pokojů je hlavní cíl Sprintu 4, pro běh akce je ale volitelné: některé akce rozdělují až na místě, takže zveřejnění ani úplné rozdělení nesmí být podmínkou. Přiřazení nesmí bránit stavu přihlášky (jde i ve stavu K vyhodnocení). |
| [Q-UBY-02](#q-uby-02) | Je ještě jiné pravidlo, které má systém hlídat? | [US-37](https://github.com/applifting-vsecourse/team-1/issues/37) | Systém hlídá jen přeplnění pokoje, smíšené pohlaví v pokoji s určeným pohlavím a potvrzeného účastníka bez lůžka; vše jen jako varování, organizátora neblokuje. Přiřazení nad kapacitu pokoje po vědomém potvrzení přidá přistýlku. Smíšené pohlaví ve společných pokojích se nehlídá, věk se neřeší. Varování o potvrzeném bez lůžka se ukazuje až po prvním přiřazení v termínu. |
| [Q-UBY-04](#q-uby-04) | Necháme to až po rozdělení do pokojů (US-35)? | [US-39](https://github.com/applifting-vsecourse/team-1/issues/39) | Po potvrzení účasti účastník napíše, s kým chce bydlet, a organizátor u každého přání vidí, zda je splněné. Po zveřejnění rozdělení účastník vidí svůj pokoj a spolubydlící. Vidí stav platby a může aktualizovat dopravu a čas příjezdu či odjezdu; změna se hned propíše organizátorovi. Část je primárně pro mobil. |
| [Q-LOG-02](#q-log-02) | Jaké varianty nabízíš a kdy potřebuje kuchyně počty? | [US-64](https://github.com/applifting-vsecourse/team-1/issues/64) | Nová akce nabízí varianty Vegetariánská a Bezlepková; organizátor je může přejmenovat, přidat i odebrat. Přihlašovatel omezení zaškrtne a doplní alergie a speciální požadavek na platformě po podání přihlášky, ne ve veřejném formuláři. Souhrn pro kuchyni počítá jen potvrzené přihlášky v termínu a je živý. |
| [Q-LOG-03](#q-log-03) | Hlídá se kapacita autobusu? Je doprava v ceně, nebo je vlastní doprava sleva (US-49)? | [US-65](https://github.com/applifting-vsecourse/team-1/issues/65) | Organizátor přidá termínu způsoby dopravy: organizované (název, místo a čas odjezdu, pokyny) a nejvýš jednu vlastní; odjezd nesmí být po posledním dni termínu. Přihlašovatel vybírá dopravu za každý termín zvlášť, vyžaduje se jen u potvrzených termínů. Kapacita ani cena dopravy se v MVP nehlídají. Smazání dopravy s vybranými účastníky organizátor potvrdí a účastníkům se volba zruší bez e-mailu. |
| [Q-LOG-04](#q-log-04) | Stačí pro začátek jen harmonogram pro všechny? Mají mít volitelné bloky omezenou kapacitu? | [US-66](https://github.com/applifting-vsecourse/team-1/issues/66) | Organizátor sestaví program termínu z bloků (název, den, čas od–do, místo, popis); program je jeden pro všechny, bez volitelných bloků a kapacity. Přihlašovatel ho vidí v Moje přihláška jen u potvrzeného termínu (náhradník, zrušená a archivovaná ne). Organizátor smí upravit i proběhlý termín, překryv bloků jen upozorní. Kopírování programu mezi termíny zatím není. |
| [Q-LOG-05](#q-log-05) | Kdo z týmu je smí vidět (jen zdravotník?) a jak dlouho se po akci uchovávají? | [US-68](https://github.com/applifting-vsecourse/team-1/issues/68) | Zdravotní omezení vyplní přihlašovatel na stránce přihlášky s výslovným souhlasem (bez souhlasu se neuloží); ve veřejném formuláři není. Vidí ho všichni organizátoři organizace, které akce patří, a nikdo jiný. Po prvním vyplnění ho přihlašovatel sám nemění ani nemaže, pošle žádost organizátorovi bez časového omezení. Mazání po akci a záznam přístupů se nedělají (D-143). |
| [Q-LOG-06](#q-log-06) | Má být checklist součástí programových bloků (US-66), nebo samostatný pro celou akci? Sdílí ho celý organizační tým? | [US-94](https://github.com/applifting-vsecourse/team-1/issues/94) | Issue samo uvádí „Rozhodnuto: ano“ (jen k části o sdílení týmem); k první části odpověď nenajdu. |
| [Q-KOM-01](#q-kom-01) | Potřebuješ to už pro první ročník (MVP), nebo zatím stačí Mailchimp? | [US-57](https://github.com/applifting-vsecourse/team-1/issues/57) | US-57 je zařazená ve sprintu 6 (PM 10. 12. 2026), o Mailchimpu se už nerozhoduje. |
| [Q-KOM-03](#q-kom-03) | Stačí zvoneček v aplikaci a e-mail jako volba? | [US-86](https://github.com/applifting-vsecourse/team-1/issues/86) | Zvoneček v aplikaci je hotový (US-118, PR #340); e-mail organizátorovi je volitelný v US-86. |
| [Q-KOM-05](#q-kom-05) | Pro které typy akcí to dává smysl? | [US-92](https://github.com/applifting-vsecourse/team-1/issues/92) | PO 11. 11. (§4.1): viditelnost jen v uzavřené skupině potvrzených účastníků, organizátor ji vypne; AC US-92: výchozí vypnuto. Rozsah údajů: Q-UCT-11. |
| [Q-KOM-06](#q-kom-06) | Který e-mail dorazil anglicky a v jakém jazyce byl UI při odeslání přihlášky a při žádosti o odkaz? | [#183](https://github.com/applifting-vsecourse/team-1/issues/183) | Vyřešeno PR #231 (#183 uzavřeno): jazyk samostatného magic link e-mailu je jazyk UI při žádosti (D-055). |
| [Q-KOM-07](#q-kom-07) | Podle čeho se má volit jazyk samostatného magic link e-mailu: UI v okamžiku žádosti, User.locale, nebo jazyk poslední přihlášky? | [#183](https://github.com/applifting-vsecourse/team-1/issues/183) | Jazyk magic link e-mailu je jazyk UI v okamžiku žádosti (varianta a z #183); chybí-li, použije se en. |
| [Q-PRE-01](#q-pre-01) | Má administrace otevírat poslední akci, se kterou organizátor pracoval? | [US-51](https://github.com/applifting-vsecourse/team-1/issues/51) | Dashboard organizátora je Přehled akce se čtyřmi kartami „co vyžaduje pozornost“: K vyhodnocení, Náhradníci k vyřešení (náhradníci s volným lůžkem), Účastníci s dluhem a Žádosti ke schválení; každá s počtem a odkazem na stejně filtrovaný seznam, zobrazují se i s nulou. Po přihlášení se organizátorovi otevře akce, kterou otevřel naposledy (ukládá se na serveru); bez ní seznam akcí. |
| [Q-PRE-02](#q-pre-02) | Dashboard organizátora: jaký přesně obsah mají karty „co vyžaduje pozornost“? | [US-51](https://github.com/applifting-vsecourse/team-1/issues/51) | Dashboard organizátora je Přehled akce se čtyřmi kartami „co vyžaduje pozornost“: K vyhodnocení, Náhradníci k vyřešení (náhradníci s volným lůžkem), Účastníci s dluhem a Žádosti ke schválení; každá s počtem a odkazem na stejně filtrovaný seznam, zobrazují se i s nulou. Po přihlášení se organizátorovi otevře akce, kterou otevřel naposledy (ukládá se na serveru); bez ní seznam akcí. |
| [Q-PRE-04](#q-pre-04) | Stačí pamatovat filtry seznamu přihlášek jen v rámci session, nebo mají přežít zavření prohlížeče? | [#175](https://github.com/applifting-vsecourse/team-1/issues/175) | Filtry se pamatují v sessionStorage (PR #283); PO 4. 11.: „Pamatování filtrů: OK.“ |
| [Q-EKO-01](#q-eko-01) | Stačí ti přehled za celou akci, nebo ho potřebuješ i po termínech? | [US-59](https://github.com/applifting-vsecourse/team-1/issues/59) | PO 25. 11.: stačí souhrn za celou akci. Výpočet nákladů závislých na počtu účastníků a délce pobytu u akcí s více termíny zůstal na schůzce otevřený. |
| [Q-EKO-02](#q-eko-02) | Které proměnné chceš měnit (počet lidí, cena, náklady)? Kdy v roce se takhle rozhodujete? | [US-61](https://github.com/applifting-vsecourse/team-1/issues/61) | PO 25. 11.: před otevřením přihlášek nastavuje cenu a hledá bod zvratu, po otevření sleduje počet přihlášených a rezervu. Proměnné jsou cena a počet účastníků; o změně nákladů ve scénáři řeč nebyla. |
| [Q-EKO-03](#q-eko-03) | Stačí pro rozpočtovou rezervu běžná nákladová položka s pevnou částkou? Jak při jejím čerpání předejít dvojímu započtení výdaje zapsaného bez položky? | [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) | Rozpočtová rezerva se zatím vede jako nákladová položka s pevnou částkou a výdaje z ní se zapisují k ní. Samostatná funkce rezervy je navazující rozšíření (#953). |
| [Q-EKO-04](#q-eko-04) | Má organizátor zvolit nákladovou kategorii u mimořádného výdaje zapsaného bez nákladové položky? | [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) | PM 28. 11. 2026 (D-229, zapsáno v #820): organizátor kategorii nevolí, výdaj bez položky patří vždy do „Ostatní“. |
| [Q-EKO-05](#q-eko-05) | Má organizátor vedle přijatých mimořádných příjmů evidovat i plánované? Ve kterých přehledech se mají projevit? | [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) | PM 28. 11. 2026 (D-232 a D-234, zapsáno v #835): plánované příjmy se neevidují; zapsaný příjem se počítá do skutečného i očekávaného výsledku. |
| [Q-EKO-06](#q-eko-06) | Jak má organizátor v ekonomice akce zaznamenat peníze vrácené dodavatelem? | [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) | Peníze vrácené dodavatelem organizátor zaznamená snížením nebo smazáním původního výdaje. |
| [Q-EKO-07](#q-eko-07) | Potřebuje organizátor po skončení akce samostatný krok pro uzavření a vyhodnocení celkového výsledku? | [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) | Samostatný krok pro uzavření a vyhodnocení výsledku celé akce se nezavádí; výsledek je vidět průběžně. |
| [Q-PLT-02](#q-plt-02) | Kdy reálně přijde druhá organizace? Chcete nové organizace schvalovat? | [US-69](https://github.com/applifting-vsecourse/team-1/issues/69) | Organizátor se zaregistruje e-mailem a heslem, ověří e-mail odkazem (D-109) a založí organizaci bez schvalování správcem platformy; dokud nedoplní profil (kontaktní e-mail, telefon, bankovní účet), nezaloží akci. Každý organizátor patří do organizace. Účet přihlašovatele dál vzniká jen odesláním přihlášky. |
| [Q-PLT-04](#q-plt-04) | Kdo je správcem údajů: organizace, nebo provozovatel Togeny? | [US-77](https://github.com/applifting-vsecourse/team-1/issues/77) | Rozhodnuto 28. 10.: organizátor je správcem údajů účastníků, Togena zpracovatelem; Togena je správcem údajů organizátorů. |
| [Q-PLT-05](#q-plt-05) | Kdo je správcem osobních údajů: organizace, nebo provozovatel Togeny? (Odpověď tohoto issue uzavírá otázky z US-77 a US-78.) **Duplicita s [Q-PLT-04](#q-plt-04).** | [US-97](https://github.com/applifting-vsecourse/team-1/issues/164) | Správce údajů: rozhodnuto 28. 10. (viz US-77). Zůstává otevřená doba uchování (US-78) a smluvní strana (#167). |
| [Q-PLT-06](#q-plt-06) | Kdo je smluvní stranou vůči přihlašovateli: organizace, nebo provozovatel Togeny? (Souvisí s otázkou správce údajů v #164.) | [US-98](https://github.com/applifting-vsecourse/team-1/issues/167) | VOP se podle rozhodnutí z 29. 10. 2026 nedělají (docs/LEGAL.md ř. 5); role správce a zpracovatele: D-143 (návrh). |
| [Q-PLT-09](#q-plt-09) | Jaký je obchodní model: poplatek za účastníka, předplatné, nebo obojí? | [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) | Admin portál platformy není v rozsahu (status s PO 28. 10., idea #186 bez priority); otázka se založí znovu při zařazení. |
| [Q-PLT-11](#q-plt-11) | Kdy reálně přijde druhá organizace (určuje, zda je portál potřeba pro první ročník)? **Duplicita s [Q-PLT-02](#q-plt-02).** | [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-69](https://github.com/applifting-vsecourse/team-1/issues/69) | Organizátor se zaregistruje e-mailem a heslem, ověří e-mail odkazem (D-109) a založí organizaci bez schvalování správcem platformy; dokud nedoplní profil (kontaktní e-mail, telefon, bankovní účet), nezaloží akci. Každý organizátor patří do organizace. Účet přihlašovatele dál vzniká jen odesláním přihlášky. |
| [Q-TEC-03](#q-tec-03) | Jak dlouho se údaje po akci uchovávají? Viz #164. | [US-78](https://github.com/applifting-vsecourse/team-1/issues/78) | Výmaz osobních údajů se podle rozhodnutí z 29. 10. 2026 nedělá (docs/LEGAL.md ř. 5). |
| [Q-TEC-04](#q-tec-04) | Potřebuješ do systému stará data, nebo ročník 2027 začne načisto? | [US-85](https://github.com/applifting-vsecourse/team-1/issues/85) | Převod starých dat se nedělá (PM 16. 12. 2026, #85): pokoje jde založit hromadně a opakování akce řeší kopie celé akce. |
| [Q-BEZ-04](#q-bez-04) | Má být magic link i v e-mailu o změně přihlášky a v jakých případech e-mail magic link neobsahoval? | [#178](https://github.com/applifting-vsecourse/team-1/issues/178) | Když odeslání přihlášky zakládá účet, magic link nese hlavní potvrzovací e-mail i souhrnný e-mail za více účastníků. E-mail o změně přihlášky magic link nemá. Selhání vytvoření odkazu se jen zaloguje a e-mail použije odkaz na přihlášení. |
| [Q-BEZ-05](#q-bez-05) | Kde a jak dlouho smí formulář přihlášky držet osobní údaje (i dětí) v prohlížeči a jak se uloží formulář s více účastníky? | [#179](https://github.com/applifting-vsecourse/team-1/issues/179) | Veřejný formulář přihlášky ukládá vyplněné údaje (všichni účastníci a vybrané termíny, bez souhlasu) do sessionStorage pod klíčem podle odkazu akce; přežije obnovení stránky, ne zavření záložky. Po odeslání se uložený stav smaže; tlačítko Smazat s potvrzením vyčistí formulář i uložený stav. |
| [Q-BEZ-06](#q-bez-06) | Název termínu: zůstává volitelný — co se starými názvy, má se překládat a kde se má zobrazovat? | [#180](https://github.com/applifting-vsecourse/team-1/issues/180) | Hlavní otázku (zrušit, nebo ponechat) rozhodl status 28. 10. Vedlejší otázky (migrace, překlad, zobrazení) jsou spíš pro tým; při potřebě je převést na samostatný bod. |
| [Q-TEC-05](#q-tec-05) | Přejmenovat typ účtu `PARTICIPANT` na `APPLICANT`? | – | Typ účtu zůstává PARTICIPANT, mapování na Přihlašovatele je ve SLOVNIKu; přejmenování je mimo rozsah. |
| [Q-TEC-06](#q-tec-06) | Připojit Figma konektor a převzít tokeny do `global.css`. | – | Figma MCP je v .mcp.json, tokeny z Figmy jsou v apps/frontend/src/styles/global.css. |
| [Q-PRI-12](#q-pri-12) | Je v angličtině správný formát data narození DD/MM/YYYY (en-GB), nebo MM/DD/YYYY? | [#177](https://github.com/applifting-vsecourse/team-1/issues/177) | V angličtině se datum narození zobrazuje a zadává jako DD/MM/YYYY (en-GB), například 25/10/1990. |
| [Q-PRI-13](#q-pri-13) | Má u náhradníka na detailu přihlášky zůstat text „0 Kč do potvrzení“, nebo se změnit (např. „zatím nic k úhradě“)? | [#225](https://github.com/applifting-vsecourse/team-1/issues/225) | Rozhodnuto PM, zapracováno v PR #227. |
| [Q-KOM-08](#q-kom-08) | Má se User.locale aktualizovat s každou přihláškou nebo přepnutím jazyka? | [#183](https://github.com/applifting-vsecourse/team-1/issues/183) | Uživatel by měl mít možnost nastavit si preferovaný jazyk. V něm se bude defaultně spouštět aplikace a odesílat e-maily. Pro PR #231 se nic nemění, vše zůstává jak je; PM založí ticket enhancement. |
| [Q-PRI-14](#q-pri-14) | Má se do diagramu doplnit přechod Potvrzená → Náhradník (organizátor), jak říká ticket US-28? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Ano, systém to má umožnit. |
| [Q-PRI-15](#q-pri-15) | Smí organizátor zrušit náhradníka kdykoli, nebo jen automaticky první den termínu? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Je v pořádku, organizátor může zrušit náhradníka kdykoli. |
| [Q-PRI-16](#q-pri-16) | Stačí, že přechody ze stavu K vyhodnocení doplní US-102, aby se kritérium US-28 uzavřelo? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Souhlas, přechody doplní US-102 (#195). |
| [Q-PRI-17](#q-pri-17) | Stačí v US-28 vědomé potvrzení nad kapacitu, když přistýlka (US-80) ještě neexistuje? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Souhlas, stačí vědomé potvrzení; přistýlka přijde s US-80. |
| [Q-KOM-09](#q-kom-09) | Který text e-mailu platí: „Jste náhradník“ (EMAILY.md), nebo „čeká na potvrzení“ (stávající šablona)? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Přechod Potvrzená → Náhradník se v EMAILY.md zapíše jako nový, samostatný řádek (vlastní e-mail s vlastním textem) s dalším volným číslem 13; stávající čísla e-mailů se nepřečíslovávají. E-mail č. 3 zůstává jen pro K vyhodnocení → Náhradník. Text „Jste náhradník“ platí pro č. 3 i pro č. 1 v automatickém režimu. |
| [Q-PRI-18](#q-pri-18) | Má se blok „Stav v termínech“ (detail přihlášky, dialog změny stavu, varování o kapacitě) dokreslit ve Figmě před mergem #232? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Merge neblokuje; mergnout a UI/UX dolaďovat zpětně ticketem enhancement. |
| [Q-PRI-19](#q-pri-19) | Sbírá se telefon ve formuláři přihlášky a v jaké story? (US-30 ho chce u náhradníka i s vytočením jedním klepnutím) | [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) | Neřešit v tomto PR; mergnout, telefon sbírat novým ticketem (někdy by tam určitě měl být). |
| [Q-NAS-08](#q-nas-08) | Sedí, že pořadník vychází z termínu a režimu pokojů celé akce, nebo se má režim pokojů lišit po termínech? | [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) | Systém má umožnit odlišný režim pokojů v odlišných termínech. „Implementováno“ v #80 znamená, že to řeší odkazovaný ticket, ne že je hotovo; pravdu říká stav #192 (US-99). |
| [Q-NAS-09](#q-nas-09) | Je ve společných pokojích pořadí náhradníků jedno pro obě pohlaví v rámci termínu? | [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) | Ano; pokud pokoj nemá dané pohlaví, je fronta přihlášek jedna pro obě pohlaví. |
| [Q-PRI-20](#q-pri-20) | Od jaké hodiny se ruší náhradník první den termínu? | [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) | Zatím půlnoc českého času; platforma zatím není mezinárodní. Detaily procesu zjistí PM od PO, případně vznikne ticket enhancement. |
| [Q-PRI-21](#q-pri-21) | Co se stane s náhradníky (a ostatními přihláškami) ve zrušeném termínu akce? | [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) | Při zrušení termínu se ruší všichni účastníci ve všech stavech. UX má organizátora dostatečně upozornit na kritickou a nevratnou akci. |
| [Q-KOM-10](#q-kom-10) | Kdo dodá text a vzhled e-mailu č. 6 („zrušeno, protože se neuvolnilo lůžko“)? | [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) | Text schválen 3. 11. (docs/emaily/TEXTY.md, APP_WAITLIST_EXPIRED), šablona je v kódu. |
| [Q-KOM-11](#q-kom-11) | Stačí řešit sdružení e-mailů při změně více termínů téže přihlášky až v US-116? | [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) | Stačí vyřešit později (US-116). |
| [Q-NAS-11](#q-nas-11) | Co přesně je „otevření přihlášek“, od kterého se zamyká režim vyhodnocování? | [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) | Aktuálně moment, kdy akce splní všechny požadavky (termín, ubytování atd.); pak se vygeneruje link a přihlašování se spustí. V budoucnu ruční nebo plánované spuštění a ruční pozastavení přihlášek (např. při výpadku ubytování). |
| [Q-NAS-12](#q-nas-12) | Je záměr, že zpřístupněná akce bez jediné přihlášky má zamčený režim vyhodnocování? | [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) | As-is stav je v pořádku; v budoucnu by měla jít změna do první přihlášky nebo nějaká kombinace. |
| [Q-NAS-13](#q-nas-13) | Slovník říká „Režim vyhodnocení“, Figma „Režim vyhodnocování“. Která varianta platí? | [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) | Platí „Režim vyhodnocování“ (UI, kód, Figma, D-083); SLOVNIK sjednotí patch F-09. |
| [Q-NAS-14](#q-nas-14) | Která sada textů nastavení režimu platí: desktopový, nebo mobilní rámec (jiné podnadpisy, nápověda, tlačítko)? | [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) | Platí desktopová sada textů (PR #238, sjednoceno v PR #457); mobilní rámec doladí design. |
| [Q-UCT-10](#q-uct-10) | Kolik vstupů má mít landing: dva („Jsem organizátor“ / „Jsem účastník“), nebo jediný („Pro organizátory – přihlásit se“)? | – | Rozhodnuto PM: dva vstupy. |
| [Q-TEC-08](#q-tec-08) | Platí rozdělení práce do proudů (A–D) z 16. 10., nebo se práce proudům nedělí, jak říká sekce 11 PROJEKT.md? | – | Práce se nedělí do proudů A–D, rozhodnutí z 16. 10. o proudech neplatí. Platí sekce 11 PROJEKT.md: tým se domlouvá ad hoc a sdílené soubory se mění jen v rozsahu své story. Zbytek rozhodnutí „Tým a vedení storek“ (vyvíjí celý tým, story schvaluje product manager) platí dál. |
| [Q-PRI-22](#q-pri-22) | Kam se v pořadníku zařadí přihláška přesunutá z Potvrzené mezi náhradníky: podle data přijetí (může skočit před dřívější náhradníky), nebo na konec? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Přihláška přesunutá z Potvrzené mezi náhradníky se v pořadníku řadí podle data přijetí, tedy stejně jako ostatní náhradníci. Může tak skočit před dřívější náhradníky. |
| [Q-PRI-23](#q-pri-23) | Má systém zvýraznit náhradníka potvrzeného nad rámec kapacity v seznamu přihlášek? | [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) | Překročení kapacity se zvýrazňuje u termínu (PR #411) a varováním při potvrzení; zvýraznění v seznamu je případný enhancement. |
| [Q-NAS-15](#q-nas-15) | Smí organizátor termíny a ceny na veřejné stránce akce skrýt, nebo mají být vždy vidět? | [US-122 (#215)](https://github.com/applifting-vsecourse/team-1/issues/215) | Každá akce s funkčním odkazem na přihlášku má stálou veřejnou stránku /events/<publicToken> bez přihlášení, i když není v katalogu; katalog na ni jen odkazuje. Akce bez funkčního odkazu a neznámý token vrací 404. Stránka ukazuje název, organizaci, místo, popis, termíny s cenami, kontakt a jednu fotku (do 2 MB, JPG nebo PNG podle obsahu, uložená v databázi); kapacitu ani obsazenost ne (D-094). Název akce se mění jen ve formuláři Veřejné údaje. |
| [Q-NAS-16](#q-nas-16) | Má být pole „Název akce“ upravitelné ve formuláři „Veřejné údaje“ (jeden zdroj s názvem akce), nebo se z formuláře vyndá? | [US-122 (#215)](https://github.com/applifting-vsecourse/team-1/issues/215) | Pole Název akce zůstává ve formuláři Veřejné údaje jako jediné místo úpravy názvu (PR #258). |
| [Q-UBY-05](#q-uby-05) | Jak evidovat pozdější příjezd a dřívější odjezd účastníka a z čeho počítat denní počty přítomných, ubytovaných a stravujících? | [US-36](https://github.com/applifting-vsecourse/team-1/issues/36), [US-64](https://github.com/applifting-vsecourse/team-1/issues/64), [US-65](https://github.com/applifting-vsecourse/team-1/issues/65) | Přihlašovatel u přihlášky v termínu volitelně zadá pozdější příjezd nebo dřívější odjezd účastníka (datum a čas v rozsahu termínu). Organizátor ho vidí v souhrnu pro kuchyni u účastníka. Aplikace s údajem dál nepočítá: žádné denní počty, jídla, výchozí hodnoty ani nastavení organizátora; nemění cenu, kapacitu ani stav. |

## Detail

<a id="q-bez-01"></a>

### Q-BEZ-01 – Jaké doklady zaměstnavatelé skutečně vyžadují a kdy a kým se mají vystavovat?

- **Epic:** platby · **Dotčené US:** [#162](https://github.com/applifting-vsecourse/team-1/issues/162) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Nápad (label `idea`), bez epicu.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/162): „Jaké doklady zaměstnavatelé skutečně vyžadují (potvrzení, faktura, daňový doklad) a co musí obsahovat? / Má se doklad vystavovat až po zaplacení? / Kdo doklad zakládá: organizátor ručně, nebo ho systém generuje sám? / Mají na doklad vliv údaje o organizátorovi (IČO, adresa, číslo účtu)?“
- **Priorita:** P3 – Nápad (label idea), není ve storkách ani v rozsahu sprintu.

<a id="q-bez-02"></a>

### Q-BEZ-02 – Jaké doklady vyžadují zdravotní pojišťovny a liší se od dokladů pro zaměstnavatele (#162)?

- **Epic:** platby · **Dotčené US:** [#163](https://github.com/applifting-vsecourse/team-1/issues/163) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Nápad (label `idea`), bez epicu. Souvisí s #162.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/163): „Jaké doklady pojišťovny skutečně vyžadují a liší se to mezi pojišťovnami? / Liší se požadavky od příspěvku zaměstnavatele (#162), nebo stačí jeden společný doklad? / Musí být pořadatel nebo akce na něco akreditovaný, aby se příspěvek dal čerpat? / Má se doklad vystavovat až po zaplacení?“
- **Priorita:** P3 – Nápad (label idea), není ve storkách ani v rozsahu sprintu.

<a id="q-bez-03"></a>

### Q-BEZ-03 – Kdo smí které zdravotní údaje vidět a zapisovat, jaké zákonné požadavky platí a má se to řešit jako jeden modul?

- **Epic:** stravování a zdraví · **Dotčené US:** [#166](https://github.com/applifting-vsecourse/team-1/issues/166) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Nápad (label `idea`), bez epicu. Souvisí s #93 a #68.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/166): „Kdo smí které údaje vidět a zapisovat (zdravotník, vedoucí, ostatní personál)? … Jaké zákonné požadavky platí pro posudky, knihu úrazů a hlášení úrazů a jak dlouho se mají uchovávat? … Jak to zapadá do mazání a záznamu přístupů z #68 (US-79)? … Má se to řešit jako jeden modul, nebo jako samostatné funkce?“
- **Priorita:** P3 – Nápad (label idea), není ve storkách ani v rozsahu sprintu.

<a id="q-bez-04"></a>

### Q-BEZ-04 – Má být magic link i v e-mailu o změně přihlášky a v jakých případech e-mail magic link neobsahoval?

- **Epic:** komunikace · **Dotčené US:** [#178](https://github.com/applifting-vsecourse/team-1/issues/178) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Zápis 27. 10. označil nedostatek za chybu (nesplňuje akceptační kritérium).
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/178): „V jakém konkrétním případě e-mail magic link neobsahoval …? Má být magic link i v e-mailu o změně přihlášky? Má se selhání vytvoření odkazu jen logovat, nebo to má být vidět víc?“
- **Priorita:** P1 – Potvrzená chyba: potvrzovací e-mail nesplňuje akceptační kritérium (zápis 27. 10.).
- **Rozhodnutí:** [D-117](../rozhodnuti/README.md#d-117): Když odeslání přihlášky zakládá účet, magic link nese hlavní potvrzovací e-mail i souhrnný e-mail za více účastníků. E-mail o změně přihlášky magic link nemá. Selhání vytvoření odkazu se jen zaloguje a e-mail použije odkaz na přihlášení.

<a id="q-bez-05"></a>

### Q-BEZ-05 – Kde a jak dlouho smí formulář přihlášky držet osobní údaje (i dětí) v prohlížeči a jak se uloží formulář s více účastníky?

- **Epic:** podání přihlášky · **Dotčené US:** [#179](https://github.com/applifting-vsecourse/team-1/issues/179) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Samotné zachování údajů je rozhodnuto 28. 10. (zápis 27. 10. mělo „nice to have“). Otevřená zůstává otázka rozsahu a doby uložení.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/179): „Osobní údaje: ve formuláři jsou jméno, datum narození a e-mail, často dětí. Kde a jak dlouho je smíme v prohlížeči držet? … Víc účastníků: jak se uloží formulář, kde je víc účastníků nebo vybraných termínů?“
  - [zápis 28. 10., Přijatá rozhodnutí](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „Formulář přihlášky bude zachovávat vyplněné údaje při refreshi.“
- **Priorita:** P2 – Rozpracovaná oprava nebo úprava v běžícím flow přihlášek a účtů; nic neblokuje, ale brzy se na to narazí.
- **Rozhodnutí:** [D-118](../rozhodnuti/README.md#d-118): Veřejný formulář přihlášky ukládá vyplněné údaje (všichni účastníci a vybrané termíny, bez souhlasu) do sessionStorage pod klíčem podle odkazu akce; přežije obnovení stránky, ne zavření záložky. Po odeslání se uložený stav smaže; tlačítko Smazat s potvrzením vyčistí formulář i uložený stav.

<a id="q-bez-06"></a>

### Q-BEZ-06 – Název termínu: zůstává volitelný — co se starými názvy, má se překládat a kde se má zobrazovat?

- **Epic:** nastavení akce · **Dotčené US:** [#180](https://github.com/applifting-vsecourse/team-1/issues/180) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Hlavní otázku (zrušit, nebo ponechat) rozhodl status 28. 10. Vedlejší otázky (migrace, překlad, zobrazení) jsou spíš pro tým; při potřebě je převést na samostatný bod.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/180): „Co s názvy u existujících termínů (migrace dat)? / Kdyby název zůstal, má se překládat (pole pro cs a en)? / Kde všude se název dnes zobrazuje … a co by ho nahradilo?“
  - [PROJEKT.md §9, 28. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Název termínu je volitelný, termín se primárně definuje datem.“
- **Uzavřeno, protože:** Hlavní otázku (zrušit, nebo ponechat) rozhodl status 28. 10. Vedlejší otázky (migrace, překlad, zobrazení) jsou spíš pro tým; při potřebě je převést na samostatný bod.

<a id="q-eko-01"></a>

### Q-EKO-01 – Stačí ti přehled za celou akci, nebo ho potřebuješ i po termínech?

- **Epic:** ekonomika · **Dotčené US:** [US-59](https://github.com/applifting-vsecourse/team-1/issues/59) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/59): „**Otevřená otázka na PO:** F-40 – stačí ti přehled za celou akci, nebo ho potřebuješ i po termínech?“
  - [zápis ze statusu s PO 25. 11.](https://github.com/applifting-vsecourse/team-1/blob/e7e7abb7395722e04486e374f1b6bb5d0442c0cd/docs/zapisy/2026-11-25-sprint-5-planning.md): „Ano, pro Tomášovy akce stačí souhrn za celou akci.“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** PO 25. 11.: stačí souhrn za celou akci. Výpočet nákladů závislých na počtu účastníků a délce pobytu u akcí s více termíny zůstal na schůzce otevřený.

<a id="q-eko-02"></a>

### Q-EKO-02 – Které proměnné chceš měnit (počet lidí, cena, náklady)? Kdy v roce se takhle rozhodujete?

- **Epic:** ekonomika · **Dotčené US:** [US-61](https://github.com/applifting-vsecourse/team-1/issues/61) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/61): „**Otevřená otázka na PO:** F-41 – které proměnné chceš měnit (počet lidí, cena, náklady)? Kdy v roce se takhle rozhodujete?“
  - [zápis ze statusu s PO 25. 11.](https://github.com/applifting-vsecourse/team-1/blob/e7e7abb7395722e04486e374f1b6bb5d0442c0cd/docs/zapisy/2026-11-25-sprint-5-planning.md): „Scénář „Co kdyby“ má pro Tomáše vysokou hodnotu při nastavování ceny a ověřování bodu zvratu.“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** PO 25. 11.: před otevřením přihlášek nastavuje cenu a hledá bod zvratu, po otevření sleduje počet přihlášených a rezervu. Proměnné jsou cena a počet účastníků; o změně nákladů ve scénáři řeč nebyla.

<a id="q-eko-03"></a>

### Q-EKO-03 – Stačí pro rozpočtovou rezervu běžná nákladová položka s pevnou částkou? Jak při jejím čerpání předejít dvojímu započtení výdaje zapsaného bez položky?

- **Epic:** ekonomika · **Dotčené US:** [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** D-211 umožňuje pevnou nákladovou položku a přičítá výdaj bez položky celý. Pravidlo pro čerpání rezervy z toho neplyne.
- **Zdroje:**
  - [A1, otázky k rozhodnutí](https://github.com/applifting-vsecourse/team-1/issues/808): „Jak zabránit dvojímu započtení, když se výdaj krytý rezervou zapíše bez položky?“
  - [Zápis ze statusu s PO 25. 11.](https://github.com/applifting-vsecourse/team-1/blob/b00f623194eb68e6f1f0cd159f628bbf95f4f885/docs/zapisy/2026-11-25-sprint-5-planning.md): „Kryje je z rozpočtové rezervy a při podrobnějším sledování je třídí podle kategorií.“
- **Priorita:** P2 – Ovlivňuje způsob zápisu a výpočet výsledku při čerpání rozpočtové rezervy.
- **Rozhodnutí:** [D-267](../rozhodnuti/README.md#d-267): Rozpočtová rezerva se zatím vede jako nákladová položka s pevnou částkou a výdaje z ní se zapisují k ní. Samostatná funkce rezervy je navazující rozšíření (#953).
- **Navazující ticket:** [Rozpočtová rezerva s čerpáním](https://github.com/applifting-vsecourse/team-1/issues/953)
- **Navazující ticket:** [N2 Plánovaná položka s pevnou částkou](https://github.com/applifting-vsecourse/team-1/issues/814)
- **Navazující ticket:** [N8 Výdaj bez položky](https://github.com/applifting-vsecourse/team-1/issues/820)

<a id="q-eko-04"></a>

### Q-EKO-04 – Má organizátor zvolit nákladovou kategorii u mimořádného výdaje zapsaného bez nákladové položky?

- **Epic:** ekonomika · **Dotčené US:** [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** D-211 řeší započtení plné částky do výsledku; D-213 vyjmenovává výchozí kategorie.
- **Zdroje:**
  - [N8, otevřená otázka](https://github.com/applifting-vsecourse/team-1/issues/820): „Má mít takový výdaj vlastní kategorii (A1)?“
- **Priorita:** P2 – Ovlivňuje zápis výdaje bez položky a přehled nákladů podle kategorií.
- **Navazující ticket:** [N8 Výdaj bez položky](https://github.com/applifting-vsecourse/team-1/issues/820)
- **Navazující ticket:** [V3 Náklady podle kategorií](https://github.com/applifting-vsecourse/team-1/issues/829)
- **Uzavřeno, protože:** PM 28. 11. 2026 (D-229, zapsáno v #820): organizátor kategorii nevolí, výdaj bez položky patří vždy do „Ostatní“.

<a id="q-eko-05"></a>

### Q-EKO-05 – Má organizátor vedle přijatých mimořádných příjmů evidovat i plánované? Ve kterých přehledech se mají projevit?

- **Epic:** ekonomika · **Dotčené US:** [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** D-210 potvrzuje započtení ručních příjmových položek do skutečného výsledku.
- **Zdroje:**
  - [A1, otázky k rozhodnutí](https://github.com/applifting-vsecourse/team-1/issues/808): „Mimořádný příjem (sponzor, dotace, zůstatek z loňska, ponechané storno): jen přijatý, nebo i plánovaný?“
  - [Zápis ze statusu s PO 25. 11.](https://github.com/applifting-vsecourse/team-1/blob/b00f623194eb68e6f1f0cd159f628bbf95f4f885/docs/zapisy/2026-11-25-sprint-5-planning.md): „U sponzoringu, dotací nebo zůstatku z minulého ročníku mu stačí ručně přidat obecnou příjmovou položku jako v Excelu.“
- **Priorita:** P2 – Ovlivňuje rozsah ruční příjmové položky a očekávaný výsledek.
- **Navazující ticket:** [P1 Ruční příjmová položka](https://github.com/applifting-vsecourse/team-1/issues/835)
- **Uzavřeno, protože:** PM 28. 11. 2026 (D-232 a D-234, zapsáno v #835): plánované příjmy se neevidují; zapsaný příjem se počítá do skutečného i očekávaného výsledku.

<a id="q-eko-06"></a>

### Q-EKO-06 – Jak má organizátor v ekonomice akce zaznamenat peníze vrácené dodavatelem?

- **Epic:** ekonomika · **Dotčené US:** [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** D-211 a D-212 pracují s výdaji nákladové položky. Zápis peněz vrácených dodavatelem neupravují.
- **Zdroje:**
  - [A1, otázky k rozhodnutí](https://github.com/applifting-vsecourse/team-1/issues/808): „Vrácené peníze od dodavatele: jak je zapsat?“
- **Priorita:** P2 – Ovlivňuje, jak se vrácená částka promítne do skutečných nákladů akce.
- **Rozhodnutí:** [D-268](../rozhodnuti/README.md#d-268): Peníze vrácené dodavatelem organizátor zaznamená snížením nebo smazáním původního výdaje.
- **Navazující ticket:** [N6 Skutečný výdaj k položce](https://github.com/applifting-vsecourse/team-1/issues/818)
- **Navazující ticket:** [V1 Výsledek akce](https://github.com/applifting-vsecourse/team-1/issues/827)

<a id="q-eko-07"></a>

### Q-EKO-07 – Potřebuje organizátor po skončení akce samostatný krok pro uzavření a vyhodnocení celkového výsledku?

- **Epic:** ekonomika · **Dotčené US:** [A1 Rezervy a ad hoc situace](https://github.com/applifting-vsecourse/team-1/issues/808) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** D-212 řeší uzavření jednotlivé nákladové položky a D-214 rozsah ekonomického přehledu.
- **Zdroje:**
  - [A1, otázky k rozhodnutí](https://github.com/applifting-vsecourse/team-1/issues/808): „Uzavření a vyhodnocení po akci: je potřeba krok za celou akci?“
  - [Zápis ze statusu s PO 25. 11.](https://github.com/applifting-vsecourse/team-1/blob/b00f623194eb68e6f1f0cd159f628bbf95f4f885/docs/zapisy/2026-11-25-sprint-5-planning.md): „Jak po akci uzavírá a vyhodnocuje celkový výsledek, na schůzce nerozvedl.“
- **Priorita:** P2 – Ovlivňuje postup po akci nad rámec existujícího výpočtu jejího výsledku.
- **Rozhodnutí:** [D-269](../rozhodnuti/README.md#d-269): Samostatný krok pro uzavření a vyhodnocení výsledku celé akce se nezavádí; výsledek je vidět průběžně.
- **Navazující ticket:** [V1 Výsledek akce](https://github.com/applifting-vsecourse/team-1/issues/827)

<a id="q-kom-01"></a>

### Q-KOM-01 – Potřebuješ to už pro první ročník (MVP), nebo zatím stačí Mailchimp?

- **Epic:** komunikace · **Dotčené US:** [US-57](https://github.com/applifting-vsecourse/team-1/issues/57) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/57): „**Otevřená otázka na PO:** F-38 – potřebuješ to už pro první ročník (MVP), nebo zatím stačí Mailchimp?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** US-57 je zařazená ve sprintu 6 (PM 10. 12. 2026), o Mailchimpu se už nerozhoduje.

<a id="q-kom-02"></a>

### Q-KOM-02 – Má být už v MVP, nebo stačí po spuštění přihlášek?

- **Epic:** komunikace · **Dotčené US:** [US-58](https://github.com/applifting-vsecourse/team-1/issues/58) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/58): „**Otevřená otázka na PO:** F-39 – má být už v MVP, nebo stačí po spuštění přihlášek?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-kom-03"></a>

### Q-KOM-03 – Stačí zvoneček v aplikaci a e-mail jako volba?

- **Epic:** komunikace · **Dotčené US:** [US-86](https://github.com/applifting-vsecourse/team-1/issues/86) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/86): „**Otevřená otázka na PO:** F-58 – stačí zvoneček v aplikaci a e-mail jako volba?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** Zvoneček v aplikaci je hotový (US-118, PR #340); e-mail organizátorovi je volitelný v US-86.

<a id="q-kom-04"></a>

### Q-KOM-04 – Mají účastníci dostat upozornění, když se na nástěnce objeví něco nového? Je to MVP, nebo Nice to have?

- **Epic:** komunikace · **Dotčené US:** [US-91](https://github.com/applifting-vsecourse/team-1/issues/91) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/91): „**Otevřená otázka na PO:** F-65 – mají účastníci dostat upozornění, když se na nástěnce objeví něco nového? Je to MVP, nebo Nice to have?“
- **Priorita:** P2 – PO 11. 11. chce komunitu potvrzených účastníků (§4); ověřit na refinementu 17. 11.

<a id="q-kom-05"></a>

### Q-KOM-05 – Pro které typy akcí to dává smysl?

- **Epic:** komunikace · **Dotčené US:** [US-92](https://github.com/applifting-vsecourse/team-1/issues/92) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/92): „**Otevřená otázka na PO:** F-66 – pro které typy akcí to dává smysl?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** PO 11. 11. (§4.1): viditelnost jen v uzavřené skupině potvrzených účastníků, organizátor ji vypne; AC US-92: výchozí vypnuto. Rozsah údajů: Q-UCT-11.

<a id="q-kom-06"></a>

### Q-KOM-06 – Který e-mail dorazil anglicky a v jakém jazyce byl UI při odeslání přihlášky a při žádosti o odkaz?

- **Epic:** komunikace · **Dotčené US:** [#183](https://github.com/applifting-vsecourse/team-1/issues/183) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/183): „Který e-mail dorazil anglicky (předmět)? Byl uživatelský účet nový, nebo existující? V jakém jazyce byl UI při odeslání přihlášky a při žádosti o odkaz?“
  - [zápis 27. 10., Otevřené body](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-27-status.md#L76-L78): „E-mail jen v angličtině: jde o magic link, nebo o jiný e-mail?“
- **Priorita:** P1 – Potvrzená chyba (jazyk e-mailu), zápis 27. 10. ji vede jako otevřený bod k ověření.
- **Uzavřeno, protože:** Vyřešeno PR #231 (#183 uzavřeno): jazyk samostatného magic link e-mailu je jazyk UI při žádosti (D-055).

<a id="q-kom-07"></a>

### Q-KOM-07 – Podle čeho se má volit jazyk samostatného magic link e-mailu: UI v okamžiku žádosti, User.locale, nebo jazyk poslední přihlášky?

- **Epic:** komunikace · **Dotčené US:** [#183](https://github.com/applifting-vsecourse/team-1/issues/183) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Otázka je adresovaná PO nebo tech leadovi; autor navrhuje (a).
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/183): „Podle čeho se má jazyk samostatného magic link e-mailu volit? (a) podle jazyka UI v okamžiku žádosti (navrhuji …), (b) podle User.locale …, (c) podle jazyka po…“
  - [PR #231](https://github.com/applifting-vsecourse/team-1/pull/231)
- **Priorita:** P1 – Potvrzená chyba (jazyk e-mailu), zápis 27. 10. ji vede jako otevřený bod k ověření.
- **Rozhodnutí:** [D-055](../rozhodnuti/README.md#d-055): Jazyk magic link e-mailu je jazyk UI v okamžiku žádosti (varianta a z #183); chybí-li, použije se en.

<a id="q-kom-08"></a>

### Q-KOM-08 – Má se User.locale aktualizovat s každou přihláškou nebo přepnutím jazyka?

- **Epic:** komunikace · **Dotčené US:** [#183](https://github.com/applifting-vsecourse/team-1/issues/183) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #231, nejasnosti k byznys pravidlům](https://github.com/applifting-vsecourse/team-1/pull/231)
- **Priorita:** P2 – Žádný zdroj to neurčuje; reset hesla a ověření e-mailu u účtu založeného anglicky zůstávají anglicky.
- **Rozhodnutí:** [D-069](../rozhodnuti/README.md#d-069): Uživatel by měl mít možnost nastavit si preferovaný jazyk. V něm se bude defaultně spouštět aplikace a odesílat e-maily. Pro PR #231 se nic nemění, vše zůstává jak je; PM založí ticket enhancement.
- **Navazující ticket:** [enhancement: preferovaný jazyk uživatele (výchozí jazyk aplikace a e-mailů)](https://github.com/applifting-vsecourse/team-1/issues/243)

<a id="q-kom-09"></a>

### Q-KOM-09 – Který text e-mailu platí: „Jste náhradník“ (EMAILY.md), nebo „čeká na potvrzení“ (stávající šablona)?

- **Epic:** komunikace · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Tech lead (PR #232): jde o e-mail č. 3 (K vyhodnocení → Náhradník), používá se i pro Potvrzená → Náhradník; stejný rozpor má č. 1 v auto režimu. Přechod Potvrzená → Náhradník v EMAILY.md chybí. Texty „jste náhradník“ zavedl PR #227.
- **Zdroje:**
  - [PR #232](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
  - [PR #232, odpověď tech leada](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6545014573)
- **Priorita:** P2 – Rozhodnuto, zbývá zapsat do dokumentace.
- **Rozhodnutí:** [D-074](../rozhodnuti/README.md#d-074): Přechod Potvrzená → Náhradník se v EMAILY.md zapíše jako nový, samostatný řádek (vlastní e-mail s vlastním textem) s dalším volným číslem 13; stávající čísla e-mailů se nepřečíslovávají. E-mail č. 3 zůstává jen pro K vyhodnocení → Náhradník. Text „Jste náhradník“ platí pro č. 3 i pro č. 1 v automatickém režimu.
- **Navazující ticket:** [rozšířit US-116 o e-maily č. 13 až 15 (D-074)](https://github.com/applifting-vsecourse/team-1/issues/209)

<a id="q-kom-10"></a>

### Q-KOM-10 – Kdo dodá text a vzhled e-mailu č. 6 („zrušeno, protože se neuvolnilo lůžko“)?

- **Epic:** komunikace · **Dotčené US:** [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** PM: dodám já.
- **Zdroje:**
  - [PR #236](https://github.com/applifting-vsecourse/team-1/pull/236)
- **Priorita:** P2 – Ve Figmě rámec není; text je zatím věta z kritérií.
- **Uzavřeno, protože:** Text schválen 3. 11. (docs/emaily/TEXTY.md, APP_WAITLIST_EXPIRED), šablona je v kódu.

<a id="q-kom-11"></a>

### Q-KOM-11 – Stačí řešit sdružení e-mailů při změně více termínů téže přihlášky až v US-116?

- **Epic:** komunikace · **Dotčené US:** [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #236](https://github.com/applifting-vsecourse/team-1/pull/236)
- **Priorita:** P3 – EMAILY.md chce jeden e-mail na přihlášku; úloha mění termíny jednotlivě.
- **Rozhodnutí:** [D-066](../rozhodnuti/README.md#d-066): Stačí vyřešit později (US-116).
- **Navazující ticket:** [US-116 (#209): ověřit, že kritéria obsahují sdružení e-mailů](https://github.com/applifting-vsecourse/team-1/issues/209)

<a id="q-log-01"></a>

### Q-LOG-01 – Které další dokumenty kromě bezinfekčnosti od účastníků potřebuješ?

- **Epic:** správa přihlášek · **Dotčené US:** [US-62](https://github.com/applifting-vsecourse/team-1/issues/62) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/62): „**Otevřená otázka na PO:** F-42 – které další dokumenty kromě bezinfekčnosti od účastníků potřebuješ?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-log-02"></a>

### Q-LOG-02 – Jaké varianty nabízíš a kdy potřebuje kuchyně počty?

- **Epic:** stravování a zdraví · **Dotčené US:** [US-64](https://github.com/applifting-vsecourse/team-1/issues/64) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/64): „**Otevřená otázka na PO:** F-43 – jaké varianty nabízíš a kdy potřebuje kuchyně počty?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-121](../rozhodnuti/README.md#d-121): Nová akce nabízí varianty Vegetariánská a Bezlepková; organizátor je může přejmenovat, přidat i odebrat. Přihlašovatel omezení zaškrtne a doplní alergie a speciální požadavek na platformě po podání přihlášky, ne ve veřejném formuláři. Souhrn pro kuchyni počítá jen potvrzené přihlášky v termínu a je živý.

<a id="q-log-03"></a>

### Q-LOG-03 – Hlídá se kapacita autobusu? Je doprava v ceně, nebo je vlastní doprava sleva (US-49)?

- **Epic:** doprava · **Dotčené US:** [US-65](https://github.com/applifting-vsecourse/team-1/issues/65) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/65): „**Otevřená otázka na PO:** F-44 – hlídá se kapacita autobusu? Je doprava v ceně, nebo je vlastní doprava sleva (US-49)?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-124](../rozhodnuti/README.md#d-124): Organizátor přidá termínu způsoby dopravy: organizované (název, místo a čas odjezdu, pokyny) a nejvýš jednu vlastní; odjezd nesmí být po posledním dni termínu. Přihlašovatel vybírá dopravu za každý termín zvlášť, vyžaduje se jen u potvrzených termínů. Kapacita ani cena dopravy se v MVP nehlídají. Smazání dopravy s vybranými účastníky organizátor potvrdí a účastníkům se volba zruší bez e-mailu.

<a id="q-log-04"></a>

### Q-LOG-04 – Stačí pro začátek jen harmonogram pro všechny? Mají mít volitelné bloky omezenou kapacitu?

- **Epic:** program · **Dotčené US:** [US-66](https://github.com/applifting-vsecourse/team-1/issues/66) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/66): „**Otevřená otázka na PO:** F-45 – stačí pro začátek jen harmonogram pro všechny? Mají mít volitelné bloky omezenou kapacitu?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-123](../rozhodnuti/README.md#d-123): Organizátor sestaví program termínu z bloků (název, den, čas od–do, místo, popis); program je jeden pro všechny, bez volitelných bloků a kapacity. Přihlašovatel ho vidí v Moje přihláška jen u potvrzeného termínu (náhradník, zrušená a archivovaná ne). Organizátor smí upravit i proběhlý termín, překryv bloků jen upozorní. Kopírování programu mezi termíny zatím není.

<a id="q-log-05"></a>

### Q-LOG-05 – Kdo z týmu je smí vidět (jen zdravotník?) a jak dlouho se po akci uchovávají?

- **Epic:** stravování a zdraví · **Dotčené US:** [US-68](https://github.com/applifting-vsecourse/team-1/issues/68) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/68): „**Otevřená otázka na PO:** F-46 – kdo z týmu je smí vidět (jen zdravotník?) a jak dlouho se po akci uchovávají?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-122](../rozhodnuti/README.md#d-122): Zdravotní omezení vyplní přihlašovatel na stránce přihlášky s výslovným souhlasem (bez souhlasu se neuloží); ve veřejném formuláři není. Vidí ho všichni organizátoři organizace, které akce patří, a nikdo jiný. Po prvním vyplnění ho přihlašovatel sám nemění ani nemaže, pošle žádost organizátorovi bez časového omezení. Mazání po akci a záznam přístupů se nedělají (D-143).

<a id="q-log-06"></a>

### Q-LOG-06 – Má být checklist součástí programových bloků (US-66), nebo samostatný pro celou akci? Sdílí ho celý organizační tým?

- **Epic:** program · **Dotčené US:** [US-94](https://github.com/applifting-vsecourse/team-1/issues/94) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Issue samo uvádí „Rozhodnuto: ano“ (jen k části o sdílení týmem); k první části odpověď nenajdu.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/94): „F-68 – má být checklist součástí programových bloků (US-66), nebo samostatný pro celou akci? Sdílí ho celý organizační tým? Rozhodnuto: ano.“
- **Uzavřeno, protože:** Issue samo uvádí „Rozhodnuto: ano“ (jen k části o sdílení týmem); k první části odpověď nenajdu.

<a id="q-log-07"></a>

### Q-LOG-07 – Souhlasíš, že je řešíme až nakonec, případně napojením na externí služby?

- **Epic:** komunikace · **Dotčené US:** [US-95](https://github.com/applifting-vsecourse/team-1/issues/95) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/95): „**Otevřená otázka na PO:** F-47 – souhlasíš, že je řešíme až nakonec, případně napojením na externí služby?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-nas-01"></a>

### Q-NAS-01 – Vyhovuje to tak pro všechny akce, nebo má mít organizátor možnost přihlášky po naplnění úplně zavřít?

- **Epic:** nastavení akce · **Dotčené US:** [US-18](https://github.com/applifting-vsecourse/team-1/issues/18) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/18): „**Otevřená otázka na PO:** F-09 – vyhovuje to tak pro všechny akce, nebo má mít organizátor možnost přihlášky po naplnění úplně zavřít?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-082](../rozhodnuti/README.md#d-082): Pozastavení přihlášek platí pro celou akci. Účastník nevidí důvod. Při pozastavení dostane chybu, že bylo přihlašování pozastaveno (týká se i rozpracované přihlášky).
- **Uzavřeno, protože:** Po naplnění jdou nové přihlášky mezi náhradníky; přihlášky jde kdykoli pozastavit (D-082), plánované uzavření řeší US-18.

<a id="q-nas-02"></a>

### Q-NAS-02 – Jaké typy otázek potřebuješ? Má jít podrobný formulář přihlášky uložit jako šablonu pro další akce? Je to spíš MVP, nebo Nice to have?

- **Epic:** nastavení akce · **Dotčené US:** [US-19](https://github.com/applifting-vsecourse/team-1/issues/19) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/19): „**Otevřená otázka na PO:** F-11 – jaké typy otázek potřebuješ? Má jít podrobný formulář přihlášky uložit jako šablonu pro další akce? Je to spíš MVP, nebo Nice to have?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-nas-03"></a>

### Q-NAS-03 – Stačí kopie celé akce, nebo chceš areál a formulář spravovat zvlášť (US-81)? Je to spíš MVP, nebo Nice to have?

- **Epic:** nastavení akce · **Dotčené US:** [US-21](https://github.com/applifting-vsecourse/team-1/issues/21) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/21): „**Otevřená otázka na PO:** F-12 – stačí kopie celé akce, nebo chceš areál a formulář spravovat zvlášť ([US-81](https://github.com/applifting-vsecourse/team-1/issues/81))? Je to spíš MVP, nebo Nice to have?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-334](../rozhodnuti/README.md#d-334): Stačí kopie celé akce z minulého ročníku. Samostatně ukládaný areál a šablona formuláře, které by se vybíraly při zakládání akce, se nedělají.

<a id="q-nas-04"></a>

### Q-NAS-04 – Co všechno má přihlašovatel o akci vidět, než podá přihlášku? Má být stránka dostupná komukoliv, nebo jen přes odkaz od organizátora?

- **Epic:** nastavení akce · **Dotčené US:** [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Status s PO 28. 10.: veřejné údaje se mohou převzít ze založení akce a doplnit o fotografii, „přesný seznam polí nebyl určen“, musí ale existovat jedno místo, odkud je web čerpá.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/22): „**Otevřená otázka na PO:** F-10 – co všechno má přihlašovatel o akci vidět, než podá přihlášku? Má být stránka dostupná komukoliv, nebo jen přes odkaz od organizátora?“
- **Priorita:** P1 – Veřejná stránka akce je v návrhu PO pro sprint 3 (návštěvník webu) a seznam polí není určen.
- **Rozhodnutí:** [D-116](../rozhodnuti/README.md#d-116): Každá akce s funkčním odkazem na přihlášku má stálou veřejnou stránku /events/<publicToken> bez přihlášení, i když není v katalogu; katalog na ni jen odkazuje. Akce bez funkčního odkazu a neznámý token vrací 404. Stránka ukazuje název, organizaci, místo, popis, termíny s cenami, kontakt a jednu fotku (do 2 MB, JPG nebo PNG podle obsahu, uložená v databázi); kapacitu ani obsazenost ne (D-094). Název akce se mění jen ve formuláři Veřejné údaje.

<a id="q-nas-05"></a>

### Q-NAS-05 – Jaká pole veřejných údajů o akci (fotografie atd.) se mají zobrazovat na veřejné stránce?

- **Epic:** nastavení akce · **Dotčené US:** [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Doplňuje otázku F-10 z US-22 výše.
- **Zdroje:**
  - [PR](https://github.com/applifting-vsecourse/team-1/pull/258)
  - [zápis 28. 10., Upřesnění požadavků](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „Veřejné údaje o akci se mohou převzít ze založení akce a doplnit například o fotografii. Přesný seznam polí nebyl určen; musí ale existovat jedno místo, odkud veřejný web informace čerpá.“
- **Priorita:** P1 – Seznam polí je v kódu podle Figmy, PO ho ale neurčil ani neodsouhlasil.
- **Rozhodnutí:** [D-116](../rozhodnuti/README.md#d-116): Každá akce s funkčním odkazem na přihlášku má stálou veřejnou stránku /events/<publicToken> bez přihlášení, i když není v katalogu; katalog na ni jen odkazuje. Akce bez funkčního odkazu a neznámý token vrací 404. Stránka ukazuje název, organizaci, místo, popis, termíny s cenami, kontakt a jednu fotku (do 2 MB, JPG nebo PNG podle obsahu, uložená v databázi); kapacitu ani obsazenost ne (D-094). Název akce se mění jen ve formuláři Veřejné údaje.

<a id="q-nas-06"></a>

### Q-NAS-06 – Stačí kopie celé akce, nebo chceš areál a formulář spravovat zvlášť a vybírat je při zakládání akce?

- **Epic:** nastavení akce · **Dotčené US:** [US-81](https://github.com/applifting-vsecourse/team-1/issues/81) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Duplicita s:** [Q-NAS-03](#q-nas-03)
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/81): „**Otevřená otázka na PO:** F-12 – stačí kopie celé akce, nebo chceš areál a formulář spravovat zvlášť a vybírat je při zakládání akce?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** Duplikát Q-NAS-03.

<a id="q-nas-07"></a>

### Q-NAS-07 – Přidají se zkopírované pokoje k existujícím pokojům cílového termínu, nebo je nahradí?

- **Epic:** ubytování · **Dotčené US:** [US-100](https://github.com/applifting-vsecourse/team-1/issues/193), [US-99](https://github.com/applifting-vsecourse/team-1/issues/192) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/193): „přidají se zkopírované pokoje k existujícím pokojům cílového termínu, nebo je nahradí?“
- **Priorita:** P1 – US-100 je ve sprintu 3 a bez odpovědi nejde implementovat kopírování pokojů.
- **Rozhodnutí:** [D-115](../rozhodnuti/README.md#d-115): Organizátor zkopíruje pokoje z jiného termínu téže akce; má-li cílový termín pokoje, zvolí „přidat ke stávajícím“, nebo „nahradit“. Kopie je jednorázová, pokoje jsou pak nezávislé; kopíruje se název, kapacita, pohlaví a počet přistýlek (D-179). Zdroj s jiným režimem pokojů nejde zvolit; při „přidat“ se kopie s kolizí názvů odmítne celá. Po kopii jen toast.

<a id="q-nas-08"></a>

### Q-NAS-08 – Sedí, že pořadník vychází z termínu a režimu pokojů celé akce, nebo se má režim pokojů lišit po termínech?

- **Epic:** nastavení akce · **Dotčené US:** [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #234](https://github.com/applifting-vsecourse/team-1/pull/234)
- **Priorita:** P1 – Pokoje po termínech má řešit US-99 (#192); kód má režim na akci.
- **Rozhodnutí:** [D-062](../rozhodnuti/README.md#d-062): Systém má umožnit odlišný režim pokojů v odlišných termínech. „Implementováno“ v #80 znamená, že to řeší odkazovaný ticket, ne že je hotovo; pravdu říká stav #192 (US-99).
- **Navazující ticket:** [US-99 (#192): režim pokojů po termínech](https://github.com/applifting-vsecourse/team-1/issues/192)
- **Navazující ticket:** [#80: opravit formulaci „implementováno“](https://github.com/applifting-vsecourse/team-1/issues/80)

<a id="q-nas-09"></a>

### Q-NAS-09 – Je ve společných pokojích pořadí náhradníků jedno pro obě pohlaví v rámci termínu?

- **Epic:** nastavení akce · **Dotčené US:** [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #234](https://github.com/applifting-vsecourse/team-1/pull/234)
- **Priorita:** P2 – Pravidlo pořadníku není v dokumentaci.
- **Rozhodnutí:** [D-063](../rozhodnuti/README.md#d-063): Ano; pokud pokoj nemá dané pohlaví, je fronta přihlášek jedna pro obě pohlaví.

<a id="q-nas-10"></a>

### Q-NAS-10 – Chybí mobilní rámec (360 px) pořadníku ve Figmě. Kdo ho dodá?

- **Epic:** nastavení akce · **Dotčené US:** [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) · **Stav:** otevřeno · **Čeká na:** `design`
- **Zdroje:**
  - [PR #234](https://github.com/applifting-vsecourse/team-1/pull/234)
- **Priorita:** P3 – US-30 je hotová, mobil stojí na kartě seznamu přihlášek; nic neblokuje.

<a id="q-nas-11"></a>

### Q-NAS-11 – Co přesně je „otevření přihlášek“, od kterého se zamyká režim vyhodnocování?

- **Epic:** nastavení akce · **Dotčené US:** [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #238](https://github.com/applifting-vsecourse/team-1/pull/238)
- **Priorita:** P1 – V kódu ani PROJEKT.md §5 stav „otevřeno“ není.
- **Rozhodnutí:** [D-067](../rozhodnuti/README.md#d-067): Aktuálně moment, kdy akce splní všechny požadavky (termín, ubytování atd.); pak se vygeneruje link a přihlašování se spustí. V budoucnu ruční nebo plánované spuštění a ruční pozastavení přihlášek (např. při výpadku ubytování).
- **Navazující ticket:** [ruční nebo plánované spuštění přihlášek](https://github.com/applifting-vsecourse/team-1/issues/248)
- **Navazující ticket:** [ruční pozastavení přihlášek](https://github.com/applifting-vsecourse/team-1/issues/249)

<a id="q-nas-12"></a>

### Q-NAS-12 – Je záměr, že zpřístupněná akce bez jediné přihlášky má zamčený režim vyhodnocování?

- **Epic:** nastavení akce · **Dotčené US:** [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #238](https://github.com/applifting-vsecourse/team-1/pull/238)
- **Priorita:** P2 – Zamčeno jakmile akce splní podmínky nebo má přihlášku.
- **Rozhodnutí:** [D-068](../rozhodnuti/README.md#d-068): As-is stav je v pořádku; v budoucnu by měla jít změna do první přihlášky nebo nějaká kombinace.
- **Navazující ticket:** [změna režimu vyhodnocování do první přihlášky (nebo kombinace)](https://github.com/applifting-vsecourse/team-1/issues/250)

<a id="q-nas-13"></a>

### Q-NAS-13 – Slovník říká „Režim vyhodnocení“, Figma „Režim vyhodnocování“. Která varianta platí?

- **Epic:** nastavení akce · **Dotčené US:** [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) · **Stav:** uzavřeno · **Čeká na:** `tech-lead`
- **Zdroje:**
  - [PR #238](https://github.com/applifting-vsecourse/team-1/pull/238)
- **Priorita:** P3 – PR #238 použilo Figmu; rozhodne tech lead, zda se mění slovník, nebo design.
- **Uzavřeno, protože:** Platí „Režim vyhodnocování“ (UI, kód, Figma, D-083); SLOVNIK sjednotí patch F-09.

<a id="q-nas-14"></a>

### Q-NAS-14 – Která sada textů nastavení režimu platí: desktopový, nebo mobilní rámec (jiné podnadpisy, nápověda, tlačítko)?

- **Epic:** nastavení akce · **Dotčené US:** [US-101 (#194)](https://github.com/applifting-vsecourse/team-1/issues/194) · **Stav:** uzavřeno · **Čeká na:** `design`
- **Zdroje:**
  - [PR #238](https://github.com/applifting-vsecourse/team-1/pull/238)
- **Priorita:** P3 – Rámce se v textech liší; PR #238 použilo desktopové pro obě šířky.
- **Uzavřeno, protože:** Platí desktopová sada textů (PR #238, sjednoceno v PR #457); mobilní rámec doladí design.

<a id="q-nas-15"></a>

### Q-NAS-15 – Smí organizátor termíny a ceny na veřejné stránce akce skrýt, nebo mají být vždy vidět?

- **Epic:** nastavení akce · **Dotčené US:** [US-122 (#215)](https://github.com/applifting-vsecourse/team-1/issues/215) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [komentář PM v #215](https://github.com/applifting-vsecourse/team-1/issues/215#issuecomment-6581262940): „Zatím vždy vidět. Víc se zeptáme PO.“
- **Priorita:** P3 – Zatím platí „vždy vidět“ (D-093); nic neblokuje.
- **Rozhodnutí:** [D-116](../rozhodnuti/README.md#d-116): Každá akce s funkčním odkazem na přihlášku má stálou veřejnou stránku /events/<publicToken> bez přihlášení, i když není v katalogu; katalog na ni jen odkazuje. Akce bez funkčního odkazu a neznámý token vrací 404. Stránka ukazuje název, organizaci, místo, popis, termíny s cenami, kontakt a jednu fotku (do 2 MB, JPG nebo PNG podle obsahu, uložená v databázi); kapacitu ani obsazenost ne (D-094). Název akce se mění jen ve formuláři Veřejné údaje.
- **Navazující ticket:** [volitelnost zobrazení polí při zveřejnění akce](https://github.com/applifting-vsecourse/team-1/issues/267)

<a id="q-nas-16"></a>

### Q-NAS-16 – Má být pole „Název akce“ upravitelné ve formuláři „Veřejné údaje“ (jeden zdroj s názvem akce), nebo se z formuláře vyndá?

- **Epic:** nastavení akce · **Dotčené US:** [US-122 (#215)](https://github.com/applifting-vsecourse/team-1/issues/215) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #258, dotaz vývojáře bod 4 a odpověď PM „nerozumím“](https://github.com/applifting-vsecourse/team-1/pull/258#issuecomment-6582822854)
- **Priorita:** P3 – Figma pole kreslí a kód ho má; nic neblokuje.
- **Uzavřeno, protože:** Pole Název akce zůstává ve formuláři Veřejné údaje jako jediné místo úpravy názvu (PR #258).

<a id="q-nas-17"></a>

### Q-NAS-17 – Má mít organizátor možnost veřejně zobrazovat kapacitu a obsazenost akce (například v katalogu)?

- **Epic:** nastavení akce · **Dotčené US:** [US-123 (#216)](https://github.com/applifting-vsecourse/team-1/issues/216), [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) · **Stav:** otevřeno · **Čeká na:** `po`
- **Poznámka:** Souvisí s kritériem US-22 „Při plné kapacitě termínu je u něj uvedeno, že přihláška bude na seznam náhradníků“ a se stavem „Přihlašování otevřené“ u plné akce v katalogu.
- **Zdroje:**
  - [komentář PM v #216](https://github.com/applifting-vsecourse/team-1/issues/216#issuecomment-6585291926): „veřejně kapacitu nikde zatím nezveřejňujeme“
- **Priorita:** P3 – Zatím platí D-094 (kapacita se nezveřejňuje); nic neblokuje.
- **Navazující ticket:** [volitelnost zobrazení polí při zveřejnění akce](https://github.com/applifting-vsecourse/team-1/issues/267)

<a id="q-nas-18"></a>

### Q-NAS-18 – Má sdílená veřejná hlavička dostat tlačítko „Přihlásit se“, jak ho kreslí rámce katalogu? Netýká se jen katalogu, ale i landingu a formuláře přihlášky.

- **Epic:** platforma a web · **Dotčené US:** [US-138 (#264)](https://github.com/applifting-vsecourse/team-1/issues/264) · **Stav:** otevřeno · **Čeká na:** `design`
- **Zdroje:**
  - [ticket #264, otevřená otázka](https://github.com/applifting-vsecourse/team-1/issues/264)
- **Priorita:** P3 – Rámce katalogu hlavičku s tlačítkem kreslí, kód ne; nic neblokuje.

<a id="q-nas-19"></a>

### Q-NAS-19 – Který odkaz organizátor rozesílá zájemcům: přímo formulář /apply/<token>, nebo stránku akce /events/<token> s tlačítkem k přihlášce?

- **Epic:** nastavení akce · **Dotčené US:** [US-22](https://github.com/applifting-vsecourse/team-1/issues/22) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Doporučení: „Kopírovat odkaz“ dál vede na formulář (D-010), stránka akce se sdílí z katalogu.
- **Zdroje:**
  - [PR #345 (US-22), Nejasnosti 2](https://github.com/applifting-vsecourse/team-1/pull/345)
- **Priorita:** P3 – Obojí funguje; jde o doporučení v UI.

<a id="q-nas-20"></a>

### Q-NAS-20 – Co má kopírování pokojů udělat při shodě názvů a mezi termíny s jiným režimem pokojů: kopii odmítnout, kolidující pokoje přeskočit, nebo přejmenovat?

- **Epic:** ubytování · **Dotčené US:** [US-100](https://github.com/applifting-vsecourse/team-1/issues/193) · **Stav:** otevřeno · **Čeká na:** `po`
- **Poznámka:** Doporučení: ponechat odmítnutí s výpisem kolizí, mezi různými režimy nekopírovat (D-115).
- **Zdroje:**
  - [ticket #373](https://github.com/applifting-vsecourse/team-1/issues/373)
  - [PR #376 (US-100)](https://github.com/applifting-vsecourse/team-1/pull/376)
- **Priorita:** P3 – Dnes se kopie odmítne; #373 je nice to have.
- **Navazující ticket:** [#373](https://github.com/applifting-vsecourse/team-1/issues/373)

<a id="q-pla-01"></a>

### Q-PLA-01 – Vadí, že když přihlašovatel odešle formulář přihlášky za více účastníků, dostane každá přihláška v termínu vlastní variabilní symbol (účastník se dvěma termíny tedy platí dvě platby)?

- **Epic:** platby · **Dotčené US:** [US-41](https://github.com/applifting-vsecourse/team-1/issues/41) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Rozhodnuto 21. 10.: jeden souhrnný e-mail, u každé přihlášky v termínu vlastní částka a variabilní symbol. Potvrzeno 28. 10. (platba se váže k termínu).
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/41): „**Otevřená otázka na PO:** F-26 – vadí, že když přihlašovatel odešle formulář přihlášky za více účastníků, dostane každá přihláška v termínu vlastní variabilní symbol (účastník se dvěma termíny tedy platí dvě platby)?“
  - [PROJEKT.md §9, 21. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Souhrnný potvrzovací e-mail. Přihlašovatel dostane JEDEN e-mail za celé odeslání formuláře … vlastní variabilní symbol“
  - [PROJEKT.md §9, 28. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Platba se váže ke konkrétnímu termínu.“
- **Uzavřeno, protože:** Rozhodnuto 21. 10.: jeden souhrnný e-mail, u každé přihlášky v termínu vlastní částka a variabilní symbol. Potvrzeno 28. 10. (platba se váže k termínu).

<a id="q-pla-02"></a>

### Q-PLA-02 – Stačí nahrání výpisu, nebo čekáte, že si systém platby načte z bankovního účtu sám? U které banky máte bankovní účet a můžete nám k němu zřídit přístup pro čtení? Blokuje ready.

- **Epic:** platby · **Dotčené US:** [US-43](https://github.com/applifting-vsecourse/team-1/issues/43) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Pozor: board uvádí „Platby bez brány a bez banky — ruční zápis“; otázka v issue to nechává jako blokující pro „ready“.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/43): „**Otevřená otázka na PO:** F-27 KLÍČOVÉ – stačí nahrání výpisu, nebo čekáte, že si systém platby načte z bankovního účtu sám? U které banky máte bankovní účet a můžete nám k němu zřídit přístup pro čtení? Blokuje ready.“
- **Priorita:** P2 – Označeno jako klíčové a blokující, ale board říká „platby bez banky“ a US je „Později“.
- **Rozhodnutí:** [D-125](../rozhodnuti/README.md#d-125): Pro Sprint 4 stačí nahrát výpis v CSV z jedné banky (Fio) nebo v jednoduchém generickém formátu; formáty všech českých bank se nepodporují. Jednoznačné platby se spárují podle variabilního symbolu, nespárované vyřeší organizátor ručně a vidí důvod. Přímé napojení na banku je mimo sprint.

<a id="q-pla-03"></a>

### Q-PLA-03 – Co po jediné výzvě k zaplacení bez reakce (výzva se neopakuje, D-102): jen označit pro telefonát (US-45), nebo má systém přihlášku po nějaké době sám zrušit?

- **Epic:** platby · **Dotčené US:** [US-46](https://github.com/applifting-vsecourse/team-1/issues/46) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/46): „**Otevřená otázka na PO:** F-29 – co po poslední výzvě k zaplacení bez reakce: jen označit pro telefonát (US-45), nebo má systém přihlášku po nějaké době sám zrušit?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-102](../rozhodnuti/README.md#d-102): Výzva k zaplacení po uplynutí lhůty se posílá jednou a bez automatického opakování. Organizátor si v nastavení akce určí, zda se posílá automaticky, nebo ji posílá ručně.
- **Uzavřeno, protože:** Po jediné výzvě se nic automaticky neruší: po lhůtě jen výzva (D-102, diagram životního cyklu); zrušení je na organizátorovi.

<a id="q-pla-04"></a>

### Q-PLA-04 – Jak se počítá storno při odhlášce méně než 30 dní před akcí: procento z ceny, pevná částka, nebo podle toho, jestli se za účastníka najde náhradník?

- **Epic:** platby · **Dotčené US:** [US-47](https://github.com/applifting-vsecourse/team-1/issues/47) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/47): „**Otevřená otázka na PO:** F-30 – jak se počítá storno při odhlášce méně než 30 dní před akcí: procento z ceny, pevná částka, nebo podle toho, jestli se za účastníka najde náhradník?“
- **Priorita:** P2 – Storno podmínky jsou v návrhu PO („odkdy běží“), výpočet storna ale není určen.
- **Rozhodnutí:** [D-113](../rozhodnuti/README.md#d-113): Organizátor u akce napíše storno podmínky jako volný text (nejvýše 2000 znaků), jeden pro odhlášku i změnu termínu. Systém z nich nic nepočítá a nevytváří storno poplatky ani vratky (D-051). Od kdy změny schvaluje organizátor, řídí datum podle D-100, ne tento text. Výpočet storna je mimo MVP.

<a id="q-pla-05"></a>

### Q-PLA-05 – Doúčtovává pořadatel po akci? Rozpočítání výdaje mezi účastníky je samostatná otázka.

- **Epic:** platby · **Dotčené US:** [US-48](https://github.com/applifting-vsecourse/team-1/issues/48) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Poznámka:** Issue je zavřené, otázka v něm zůstala bez odpovědi.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/48): „**Otevřená otázka na PO:** F-28 – doúčtovává pořadatel po akci? Rozpočítání výdaje mezi účastníky je samostatná otázka.“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** US-48 (#48) uzavřena jako not planned 10. 10. 2026, mimo rozsah MVP.

<a id="q-pla-06"></a>

### Q-PLA-06 – Kdo ověří nárok na slevu (např. členství ve spolku)?

- **Epic:** podání přihlášky · **Dotčené US:** [US-49](https://github.com/applifting-vsecourse/team-1/issues/49) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/49): „**Otevřená otázka na PO:** F-31 – kdo ověří nárok na slevu (např. členství ve spolku)?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-pla-07"></a>

### Q-PLA-07 – Má pořadatel účastníky ze zahraničí?

- **Epic:** platby · **Dotčené US:** [US-50](https://github.com/applifting-vsecourse/team-1/issues/50) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Poznámka:** Issue je zavřené, otázka v něm zůstala bez odpovědi.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/50): „**Otevřená otázka na PO:** F-30 – má pořadatel účastníky ze zahraničí?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** US-50 (#50) uzavřena jako not planned 10. 10. 2026, platba kartou se nenabízí (D-002).

<a id="q-pla-08"></a>

### Q-PLA-08 – Má systém organizátora upozornit hned po první zmeškané splátce?

- **Epic:** platby · **Dotčené US:** [US-89](https://github.com/applifting-vsecourse/team-1/issues/89) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/89): „**Otevřená otázka na PO:** F-62 – má systém organizátora upozornit hned po první zmeškané splátce?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-pla-09"></a>

### Q-PLA-09 – Jaké příplatky nabízíš? Vybírají se v přihlášce, nebo až po potvrzení?

- **Epic:** podání přihlášky · **Dotčené US:** [US-90](https://github.com/applifting-vsecourse/team-1/issues/90) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/90): „**Otevřená otázka na PO:** F-64 – jaké příplatky nabízíš? Vybírají se v přihlášce, nebo až po potvrzení?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-pla-10"></a>

### Q-PLA-10 – Co s už zapsanými platbami a už vydanými variabilními symboly (migrace, nebo přepsání seedu)?

- **Epic:** platby · **Dotčené US:** [#174](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Dokud není zodpovězeno, nedomýšlí se to do kódu.
- **Zdroje:**
  - [issue, Otevřené otázky 1](https://github.com/applifting-vsecourse/team-1/issues/174): „Dotaz na Adama: Co s už zapsanými platbami a už vydanými VS? Návrh: pokud existují jen demo a seed data, přepsat seed a data nemigrovat. …“
- **Priorita:** P1 – Rozpracovaný ticket o platbě v termínu; kód se bez odpovědí nedomýšlí a PO 28. 10. platbu v termínu výslovně chtěl.
- **Rozhodnutí:** [D-090](../rozhodnuti/README.md#d-090): Existují jen demo a seed data. Migrace stávající platby smaže, nová seed data dodá US-137, dosavadní VS přihlášky (4 číslice) přestává platit. Na stagingu se seed přeskočí (organizace už existuje), nová data se tam dostanou jednorázovým re-seedem.
- **Uzavřeno, protože:** Rozhodnuto D-090 (stará platební data smazána, seed přepsán) a provedeno.

<a id="q-pla-11"></a>

### Q-PLA-11 – K jaké přihlášce v termínu patří přeplatek a co se stane s platbou zrušeného termínu nebo náhradníka?

- **Epic:** platby · **Dotčené US:** [#174](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue, Otevřené otázky 2](https://github.com/applifting-vsecourse/team-1/issues/174): „Nikde není psáno, zda přeplatek PVT, která se zruší, zůstává k převodu na jinou PVT, nebo se vrací.“
  - [PROJEKT.md §9, 28. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „vratka se eviduje zápornou platbou“
- **Priorita:** P1 – Rozpracovaný ticket o platbě v termínu; kód se bez odpovědí nedomýšlí a PO 28. 10. platbu v termínu výslovně chtěl.
- **Rozhodnutí:** [D-088](../rozhodnuti/README.md#d-088): Platba na VS přihlášky v termínu bez dluhu (náhradník, zrušená, již zaplacená) se zapíše jako přeplatek té přihlášky v termínu. Nic se neodmítá. Přeplatek se nepřevádí na jinou přihlášku v termínu a vrací se vratkou. Platba zrušeného termínu nebo náhradníka zůstává u své přihlášky v termínu.

<a id="q-pla-12"></a>

### Q-PLA-12 – Patří editace a doplnění platby do tohoto ticketu (dnes US-44 umí zápis a zrušení, ne úpravu)?

- **Epic:** platby · **Dotčené US:** [#174](https://github.com/applifting-vsecourse/team-1/issues/174), [US-44](https://github.com/applifting-vsecourse/team-1/issues/44) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue, Otevřené otázky 3](https://github.com/applifting-vsecourse/team-1/issues/174): „Zápis z 28. 10. mezi upřesněními uvádí „možnost editace, doplnění“ plateb. US-44 dnes umí zápis a zrušení, ne úpravu.“
  - [zápis 28. 10., Upřesnění požadavků](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „Platby: možnost editace, doplnění a záporné platby jako vratky“
- **Uzavřeno, protože:** Editace a oprava zapsané platby nepatří do US-137, řeší ji US-112 (#205). PM 2026-11-01.

<a id="q-pla-13"></a>

### Q-PLA-13 – Je ticket o platbě v termínu zařazen do dalšího sprintu?

- **Epic:** platby · **Dotčené US:** [#174](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue, Otevřené otázky 4](https://github.com/applifting-vsecourse/team-1/issues/174): „Zápis z 27. 10. ho vedl jako „mimo Sprint 3“ a k odsouhlasení měl „projít proces před implementací“.“
  - [zápis 27. 10., Ke schválení PO](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-27-status.md#L76-L84): „Platby per přihláška v termínu: projít proces před implementací a odsouhlasit zařazení do dalšího sprintu.“
- **Uzavřeno, protože:** US-137 (#174) je zařazena do aktuálního sprintu (PM 2026-11-01).

<a id="q-pla-14"></a>

### Q-PLA-14 – Ověřit u PO pravidlo D-087: souhrnná platba se rozdělí od nejstaršího termínu, nedoplatek zůstane na nejpozdějším, přeplatek na poslední potvrzené přihlášce v termínu. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.)

- **Epic:** platby · **Dotčené US:** [US-127](https://github.com/applifting-vsecourse/team-1/issues/220), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [US-127, otevřená otázka na PO](https://github.com/applifting-vsecourse/team-1/issues/220): „Jak se rozpočítá platba, jejíž částka neodpovídá přesně dluhu jednoho ani součtu termínů?“
  - [async status s PO 4. 11., A1](https://github.com/applifting-vsecourse/team-1/blob/7e88428b276a2b1cabd4f95a48456856b04c60d4/docs/zapisy/2026-11-04-async-status-s-po.md): „Rozdělení souhrnné platby: osobně vnímám platbu za akci jako celek.“
- **Priorita:** P2 – Rozhodnuto, chybí zápis do SLOVNIK (D-087).
- **Rozhodnutí:** [D-087](../rozhodnuti/README.md#d-087): Platba na souhrnný VS se rozdělí na potvrzené přihlášky v termínu s dluhem, od nejstaršího data konání (shoda: podle `Term.number`), každou nejvýše do výše jejího dluhu. Nedoplatek zůstane na nejpozdějším termínu. Přeplatek se zapíše na poslední potvrzenou přihlášku v termínu v tomto pořadí (bez potvrzené na poslední přihlášku v termínu).
- **Navazující ticket:** [US-127](https://github.com/applifting-vsecourse/team-1/issues/220)

<a id="q-pla-15"></a>

### Q-PLA-15 – Jak se opraví souhrnná platba rozdělená do víc řádků se společným `receiptId` (oprava částky nebo termínu v US-112)?

- **Epic:** platby · **Dotčené US:** [US-112](https://github.com/applifting-vsecourse/team-1/issues/205), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [US-112, akceptační kritérium](https://github.com/applifting-vsecourse/team-1/issues/205): „Organizátor změní částku nebo termín u už zapsané platby či vratky.“
- **Priorita:** P2 – US-112 navazuje na model příjmu z US-137.
- **Rozhodnutí:** [D-119](../rozhodnuti/README.md#d-119): Oprava zapsané platby nebo vratky stornuje celý původní příjem (všechny řádky se stejným receiptId) a v jedné transakci vytvoří náhradní příjem (correctsReceiptId); souhrnná platba se rozpočítá znovu podle D-087. Původní hodnoty zůstávají v historii jako opravené; vratku nelze opravit nad přeplatek.
- **Navazující ticket:** [US-112](https://github.com/applifting-vsecourse/team-1/issues/205)

<a id="q-pla-16"></a>

### Q-PLA-16 – Vytvoří „označení vrácení“ v US-132 zápornou platbu na přihlášku v termínu (vratka z US-137), nebo je to samostatný příznak?

- **Epic:** platby · **Dotčené US:** [US-132](https://github.com/applifting-vsecourse/team-1/issues/247), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Označení vrácení = vratka (záporný řádek Payment s createdAt a recordedBy).
- **Zdroje:**
  - [US-132, akceptační kritérium](https://github.com/applifting-vsecourse/team-1/issues/247): „Organizátor u platby označí vrácení; označení se uloží s datem a jménem.“
- **Priorita:** P2 – US-132 navazuje na vratku jako zápornou platbu.
- **Rozhodnutí:** [D-089](../rozhodnuti/README.md#d-089): Platba na souhrnný VS vytvoří víc řádků se stejným `receiptId`. Zrušení jednoho řádku zruší celou skupinu. Vratka se zadává přes `termId` (bez něj chyba) a je jeden záporný řádek na jedné přihlášce v termínu, omezený jejím přeplatkem. Zápis: cesta plateb přihlášky + volitelný `termId` (bez něj souhrn).
- **Navazující ticket:** [US-132](https://github.com/applifting-vsecourse/team-1/issues/247)

<a id="q-pla-17"></a>

### Q-PLA-17 – Lhůta na zaplacení (10 dní od potvrzení, US-41) je u přihlášky v termínu. Co platí, když souhrnná platba přijde po lhůtě jedné z nich?

- **Epic:** platby · **Dotčené US:** [US-41](https://github.com/applifting-vsecourse/team-1/issues/41), [US-137](https://github.com/applifting-vsecourse/team-1/issues/174) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [US-41, akceptační kritérium](https://github.com/applifting-vsecourse/team-1/issues/41): „Lhůta na zaplacení se počítá od potvrzení (výchozí 10 dní, organizátor ji může změnit).“
- **Priorita:** P3 – Okrajový případ souhrnné platby.
- **Rozhodnutí:** [D-088](../rozhodnuti/README.md#d-088): Platba na VS přihlášky v termínu bez dluhu (náhradník, zrušená, již zaplacená) se zapíše jako přeplatek té přihlášky v termínu. Nic se neodmítá. Přeplatek se nepřevádí na jinou přihlášku v termínu a vrací se vratkou. Platba zrušeného termínu nebo náhradníka zůstává u své přihlášky v termínu.
- **Navazující ticket:** [US-41](https://github.com/applifting-vsecourse/team-1/issues/41)
- **Uzavřeno, protože:** D-088: nic se neodmítá; lhůta je jen výzva, přechod do Potvrzená a zaplacená závisí jen na součtu plateb.

<a id="q-pla-18"></a>

### Q-PLA-18 – Má systém při souhrnné platbě nabídnout započtení přeplatku jednoho termínu proti dluhu jiného termínu (organizátor potvrdí), nebo se přeplatek vždy vrací vratkou (D-088)?

- **Epic:** platby · **Dotčené US:** [US-127](https://github.com/applifting-vsecourse/team-1/issues/220) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `po`
- **Poznámka:** Doporučení: po MVP jako nabídka, kterou organizátor potvrdí; D-088 neměnit. D-266 přidává ponechanou částku.
- **Zdroje:**
  - [ticket #339](https://github.com/applifting-vsecourse/team-1/issues/339)
  - [PR #357, komentář PM 6. 11.](https://github.com/applifting-vsecourse/team-1/pull/357)
- **Priorita:** P3 – PR #313 zápočet kvůli D-088 odstranil; pro první ročník stačí vratka.
- **Rozhodnutí:** [D-362](../rozhodnuti/README.md#d-362): Když má přihláška u jednoho termínu přeplatek a u jiného dluh, organizátor v detailu přihlášky použije akci „Započíst přeplatek“ a potvrdí částku. Přeplatek se započte proti dluhu jiného termínu téže přihlášky bez zápisu vratky a nové platby. Samo se to nikdy neděje.
- **Navazující ticket:** [#339](https://github.com/applifting-vsecourse/team-1/issues/339)

<a id="q-pla-19"></a>

### Q-PLA-19 – Má přihlašovatel vidět zaplacenou částku u termínu, který je mezi náhradníky nebo zrušený (peníze zůstávají u termínu, D-088)? Vidí přihlašovatel i ponechanou částku (D-266)?

- **Epic:** platby · **Dotčené US:** [#320](https://github.com/applifting-vsecourse/team-1/issues/320) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Doporučení: ano, řádek „Zaplaceno X Kč, vrácení domluvte s organizátorem“; #320 nechat jako P3.
- **Zdroje:**
  - [ticket #320](https://github.com/applifting-vsecourse/team-1/issues/320)
- **Priorita:** P3 – Ticket #320 je otevřený bez priority; D-070 řeší jen náhradníka bez platby.
- **Navazující ticket:** [#320](https://github.com/applifting-vsecourse/team-1/issues/320)

<a id="q-plt-01"></a>

### Q-PLT-01 – Které části má mít každá akce vždy (přihláška, platby) a které si má organizátor zapínat podle potřeby?

- **Epic:** nastavení akce · **Dotčené US:** [US-20](https://github.com/applifting-vsecourse/team-1/issues/20) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/20): „**Otevřená otázka na PO:** F-51 – které části má mít každá akce vždy (přihláška, platby) a které si má organizátor zapínat podle potřeby?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-plt-02"></a>

### Q-PLT-02 – Kdy reálně přijde druhá organizace? Chcete nové organizace schvalovat?

- **Epic:** platforma a web · **Dotčené US:** [US-69](https://github.com/applifting-vsecourse/team-1/issues/69) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Souvisí s otevřeným bodem ze statusu 27. 10. (Organizace: musí ji mít každý organizátor?) a s #186.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/69): „**Otevřená otázka na PO:** F-48 – kdy reálně přijde druhá organizace? Chcete nové organizace schvalovat?“
- **Priorita:** P2 – Souvisí s self-onboardingem organizace (sprint 3) a otevřeným bodem o povinné organizaci.
- **Rozhodnutí:** [D-126](../rozhodnuti/README.md#d-126): Organizátor se zaregistruje e-mailem a heslem, ověří e-mail odkazem (D-109) a založí organizaci bez schvalování správcem platformy; dokud nedoplní profil (kontaktní e-mail, telefon, bankovní účet), nezaloží akci. Každý organizátor patří do organizace. Účet přihlašovatele dál vzniká jen odesláním přihlášky.

<a id="q-plt-03"></a>

### Q-PLT-03 – Je v pořádku, že první ročník běží bez účtování, nebo je to nutnost?

- **Epic:** platforma a web · **Dotčené US:** [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/70): „**Otevřená otázka na PO:** F-50 – je v pořádku, že první ročník běží bez účtování, nebo je to nutnost?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-plt-04"></a>

### Q-PLT-04 – Kdo je správcem údajů: organizace, nebo provozovatel Togeny?

- **Epic:** platforma a web · **Dotčené US:** [US-77](https://github.com/applifting-vsecourse/team-1/issues/77) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Rozhodnuto 28. 10.: organizátor je správcem údajů účastníků, Togena zpracovatelem; Togena je správcem údajů organizátorů.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/77): „**Otevřená otázka na PO:** F-56 – kdo je správcem údajů: organizace, nebo provozovatel Togeny?“
  - [zápis 28. 10., Přijatá rozhodnutí](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „GDPR má nízkou prioritu, jen základní smysluplné zásady (organizátor je správcem údajů účastníků, Togena jejich zpracovatelem; Togena je správcem údajů organizátorů).“
- **Rozhodnutí:** [D-143](../rozhodnuti/README.md#d-143): Organizace je správcem údajů přihlašovatelů a účastníků, Togena jejich zpracovatelem a správcem údajů organizátorů. GDPR má nízkou prioritu, jen základní zásady (docs/LEGAL.md, fiktivní provozovatel Togena Systems s.r.o.). Všeobecné obchodní podmínky, výmaz osobních údajů a záznam přístupů se v projektu nedělají.
- **Uzavřeno, protože:** Rozhodnuto 28. 10.: organizátor je správcem údajů účastníků, Togena zpracovatelem; Togena je správcem údajů organizátorů.

<a id="q-plt-05"></a>

### Q-PLT-05 – Kdo je správcem osobních údajů: organizace, nebo provozovatel Togeny? (Odpověď tohoto issue uzavírá otázky z US-77 a US-78.)

- **Epic:** platforma a web · **Dotčené US:** [US-97](https://github.com/applifting-vsecourse/team-1/issues/164) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Duplicita s:** [Q-PLT-04](#q-plt-04)
- **Poznámka:** Správce údajů: rozhodnuto 28. 10. (viz US-77). Zůstává otevřená doba uchování (US-78) a smluvní strana (#167).
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/164): „**Otevřená otázka na PO:** F-56 – kdo je správcem osobních údajů: organizace, nebo provozovatel Togeny? (Odpověď tohoto issue uzavírá otázky z US-77 a US-78.)“
  - [zápis 28. 10., Přijatá rozhodnutí](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „GDPR má nízkou prioritu … organizátor je správcem údajů účastníků, Togena jejich zpracovatelem; Togena je správcem údajů organizátorů.“
- **Rozhodnutí:** [D-143](../rozhodnuti/README.md#d-143): Organizace je správcem údajů přihlašovatelů a účastníků, Togena jejich zpracovatelem a správcem údajů organizátorů. GDPR má nízkou prioritu, jen základní zásady (docs/LEGAL.md, fiktivní provozovatel Togena Systems s.r.o.). Všeobecné obchodní podmínky, výmaz osobních údajů a záznam přístupů se v projektu nedělají.
- **Uzavřeno, protože:** Správce údajů: rozhodnuto 28. 10. (viz US-77). Zůstává otevřená doba uchování (US-78) a smluvní strana (#167).

<a id="q-plt-06"></a>

### Q-PLT-06 – Kdo je smluvní stranou vůči přihlašovateli: organizace, nebo provozovatel Togeny? (Souvisí s otázkou správce údajů v #164.)

- **Epic:** platforma a web · **Dotčené US:** [US-98](https://github.com/applifting-vsecourse/team-1/issues/167) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Poznámka:** Souvisí s #164; odpověď o správci údajů (28. 10.) nerozhoduje, kdo je smluvní stranou.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/167): „**Otevřená otázka na PO:** Kdo je smluvní stranou vůči přihlašovateli: organizace, nebo provozovatel Togeny? (Souvisí s otázkou správce údajů v #164.)“
- **Priorita:** P3 – GDPR má podle PO 28. 10. nízkou prioritu.
- **Uzavřeno, protože:** VOP se podle rozhodnutí z 29. 10. 2026 nedělají (docs/LEGAL.md ř. 5); role správce a zpracovatele: D-143 (návrh).

<a id="q-plt-07"></a>

### Q-PLT-07 – Co patří do admin portálu platformy kromě náhledu organizací a fakturace (deaktivace, audit log, statistiky, podpora)?

- **Epic:** platforma a web · **Dotčené US:** [#186](https://github.com/applifting-vsecourse/team-1/issues/186) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Poznámka:** Platformový admin se podle 28. 10. do tohoto sprintu nezařazuje.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/186): „Co patří do admin portálu kromě náhledu a fakturace (deaktivace organizace, audit log, statistiky, podpora)?“
  - [zápis 28. 10., Interní debata](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „Platformový admin s přístupem ke všem organizacím zatím neexistuje; Adam Hanuš nevidí byznysovou potřebu v tomto sprintu.“
- **Priorita:** P3 – Platformový admin se do sprintu 3 nezařazuje, byznysová potřeba nepotvrzena (zápis 28. 10.).
- **Rozhodnutí:** [D-367](../rozhodnuti/README.md#d-367): Správce platformy vidí seznam organizací (název, datum založení, počet organizátorů, akcí a účastníků, poplatek) a po rozkliknutí jejich akce. Nic neupravuje a vidí jen souhrnné počty, žádné osobní údaje účastníků. Deaktivace organizace, audit log, statistiky a podpora se nedělají.

<a id="q-plt-08"></a>

### Q-PLT-08 – Má se organizacím jen vyúčtovat (přehled k ruční fakturaci, jak říká US-70), nebo má platforma faktury vystavovat a evidovat jejich úhradu?

- **Epic:** platforma a web · **Dotčené US:** [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/186): „Dotaz na Adama: Má se organizacím jen vyúčtovat (přehled k ruční fakturaci, jak říká US-70), nebo má platforma faktury vystavovat a evidovat jejich úhradu?“
- **Priorita:** P3 – Platformový admin se do sprintu 3 nezařazuje, byznysová potřeba nepotvrzena (zápis 28. 10.).
- **Rozhodnutí:** [D-368](../rozhodnuti/README.md#d-368): Správce platformy u každé akce eviduje stav Nevyúčtováno, Vyúčtováno nebo Uhrazeno; při označení „Vyúčtováno“ se částka poplatku uloží a dál se nemění. Organizátor stav vidí u své akce. Fakturační údaje (název, IČO, DIČ, adresa) nepovinně vyplňuje organizátor v nastavení organizace, správce je jen vidí. Faktury se vystavují a platí mimo aplikaci.

<a id="q-plt-09"></a>

### Q-PLT-09 – Jaký je obchodní model: poplatek za účastníka, předplatné, nebo obojí?

- **Epic:** platforma a web · **Dotčené US:** [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-70](https://github.com/applifting-vsecourse/team-1/issues/70) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/186): „Dotaz na Adama: Jaký je obchodní model: poplatek za účastníka, předplatné, nebo obojí? US-70 předpokládá jen poplatek za účastníka a cenový model se teprve ověřuje v Lean Canvasu.“
- **Priorita:** P3 – Platformový admin se do sprintu 3 nezařazuje, byznysová potřeba nepotvrzena (zápis 28. 10.).
- **Uzavřeno, protože:** Admin portál platformy není v rozsahu (status s PO 28. 10., idea #186 bez priority); otázka se založí znovu při zařazení.

<a id="q-plt-10"></a>

### Q-PLT-10 – Jak se řeší odběratel a plátce, tedy fakturační údaje organizace (IČO, adresa, DPH)?

- **Epic:** platforma a web · **Dotčené US:** [#186](https://github.com/applifting-vsecourse/team-1/issues/186) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/186): „Dotaz na Adama: Jak se řeší odběratel a plátce, tedy fakturační údaje organizace (IČO, adresa, DPH)? V modelu Organization zatím nejsou.“
- **Priorita:** P3 – Platformový admin se do sprintu 3 nezařazuje, byznysová potřeba nepotvrzena (zápis 28. 10.).
- **Rozhodnutí:** [D-368](../rozhodnuti/README.md#d-368): Správce platformy u každé akce eviduje stav Nevyúčtováno, Vyúčtováno nebo Uhrazeno; při označení „Vyúčtováno“ se částka poplatku uloží a dál se nemění. Organizátor stav vidí u své akce. Fakturační údaje (název, IČO, DIČ, adresa) nepovinně vyplňuje organizátor v nastavení organizace, správce je jen vidí. Faktury se vystavují a platí mimo aplikaci.

<a id="q-plt-11"></a>

### Q-PLT-11 – Kdy reálně přijde druhá organizace (určuje, zda je portál potřeba pro první ročník)?

- **Epic:** platforma a web · **Dotčené US:** [#186](https://github.com/applifting-vsecourse/team-1/issues/186), [US-69](https://github.com/applifting-vsecourse/team-1/issues/69) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Duplicita s:** [Q-PLT-02](#q-plt-02)
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/186): „Dotaz na Adama: Kdy reálně přijde druhá organizace? Určí to, jestli je portál potřeba pro první ročník, nebo až později (stejná otázka jako u US-69).“
- **Priorita:** P3 – Platformový admin se do sprintu 3 nezařazuje, byznysová potřeba nepotvrzena (zápis 28. 10.).
- **Rozhodnutí:** [D-126](../rozhodnuti/README.md#d-126): Organizátor se zaregistruje e-mailem a heslem, ověří e-mail odkazem (D-109) a založí organizaci bez schvalování správcem platformy; dokud nedoplní profil (kontaktní e-mail, telefon, bankovní účet), nezaloží akci. Každý organizátor patří do organizace. Účet přihlašovatele dál vzniká jen odesláním přihlášky.

<a id="q-plt-12"></a>

### Q-PLT-12 – Smí správce platformy vidět osobní údaje účastníků, nebo jen agregáty?

- **Epic:** platforma a web · **Dotčené US:** [#186](https://github.com/applifting-vsecourse/team-1/issues/186) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/186): „Smí správce vidět osobní údaje účastníků, nebo jen agregáty?“
- **Priorita:** P3 – Platformový admin se do sprintu 3 nezařazuje, byznysová potřeba nepotvrzena (zápis 28. 10.).
- **Rozhodnutí:** [D-367](../rozhodnuti/README.md#d-367): Správce platformy vidí seznam organizací (název, datum založení, počet organizátorů, akcí a účastníků, poplatek) a po rozkliknutí jejich akce. Nic neupravuje a vidí jen souhrnné počty, žádné osobní údaje účastníků. Deaktivace organizace, audit log, statistiky a podpora se nedělají.

<a id="q-pre-01"></a>

### Q-PRE-01 – Má administrace otevírat poslední akci, se kterou organizátor pracoval?

- **Epic:** správa přihlášek · **Dotčené US:** [US-51](https://github.com/applifting-vsecourse/team-1/issues/51) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/51): „**Otevřená otázka na PO:** F-33 – má administrace otevírat poslední akci, se kterou organizátor pracoval?“
- **Priorita:** P1 – Dashboard se vrací a je v návrhu PO; obsah karet není určen.
- **Rozhodnutí:** [D-114](../rozhodnuti/README.md#d-114): Dashboard organizátora je Přehled akce se čtyřmi kartami „co vyžaduje pozornost“: K vyhodnocení, Náhradníci k vyřešení (náhradníci s volným lůžkem), Účastníci s dluhem a Žádosti ke schválení; každá s počtem a odkazem na stejně filtrovaný seznam, zobrazují se i s nulou. Po přihlášení se organizátorovi otevře akce, kterou otevřel naposledy (ukládá se na serveru); bez ní seznam akcí.

<a id="q-pre-02"></a>

### Q-PRE-02 – Dashboard organizátora: jaký přesně obsah mají karty „co vyžaduje pozornost“?

- **Epic:** správa přihlášek · **Dotčené US:** [US-51](https://github.com/applifting-vsecourse/team-1/issues/51) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Dashboard se vrací (28. 10.), obsah karet zůstává nespecifikovaný. Zdroj není vázán na konkrétní issue; zařazeno k #51 (přehledy) jen kvůli epicu.
- **Zdroje:**
  - [zápis 27. 10., Ke schválení PO](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-27-status.md#L80-L86): „Dashboard: přesný obsah karet „co vyžaduje pozornost“.“
  - [PROJEKT.md §9, 28. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Dashboard organizátora se vrací … zaměřený na actionability“
- **Priorita:** P1 – Dashboard se vrací a je v návrhu PO; obsah karet není určen.
- **Rozhodnutí:** [D-114](../rozhodnuti/README.md#d-114): Dashboard organizátora je Přehled akce se čtyřmi kartami „co vyžaduje pozornost“: K vyhodnocení, Náhradníci k vyřešení (náhradníci s volným lůžkem), Účastníci s dluhem a Žádosti ke schválení; každá s počtem a odkazem na stejně filtrovaný seznam, zobrazují se i s nulou. Po přihlášení se organizátorovi otevře akce, kterou otevřel naposledy (ukládá se na serveru); bez ní seznam akcí.

<a id="q-pre-03"></a>

### Q-PRE-03 – Které sestavy tiskneš nejčastěji kromě seznamu do autobusu?

- **Epic:** správa přihlášek · **Dotčené US:** [US-55](https://github.com/applifting-vsecourse/team-1/issues/55) · **Stav:** otevřeno · **Čeká na:** `po`
- **Poznámka:** PO 11. 11. (§6) zmínil ubytování, dopravu, příjezdy a odjezdy, stravování a denní počty; výčet potvrdit na refinementu.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/55): „**Otevřená otázka na PO:** F-36 – které sestavy tiskneš nejčastěji kromě seznamu do autobusu?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-pre-04"></a>

### Q-PRE-04 – Stačí pamatovat filtry seznamu přihlášek jen v rámci session, nebo mají přežít zavření prohlížeče?

- **Epic:** správa přihlášek · **Dotčené US:** [#175](https://github.com/applifting-vsecourse/team-1/issues/175) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Zápis 27. 10. dal ticket do backlogu.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/175): „Stačí pamatovat filtry jen v rámci session, nebo mají přežít zavření prohlížeče?“
- **Priorita:** P3 – Zápis 27. 10.: do backlogu.
- **Uzavřeno, protože:** Filtry se pamatují v sessionStorage (PR #283); PO 4. 11.: „Pamatování filtrů: OK.“

<a id="q-pri-01"></a>

### Q-PRI-01 – Jaké výjimky dnes děláš (stálí účastníci, tým, sourozenci)?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** otevřeno · **Čeká na:** `po`
- **Poznámka:** Odpověď PM v PR #232: není prioritní, nebrání mergi.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/28): „**Otevřená otázka na PO:** F-16 – jaké výjimky dnes děláš (stálí účastníci, tým, sourozenci)?“
  - [PR #232, bod 5](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
- **Priorita:** P3 – PM 31. 10.: otázka není prioritní a nebrání mergi #232.

<a id="q-pri-02"></a>

### Q-PRI-02 – Ověřit u PO rozhodnutí D-099: lhůtu na zaplacení (výchozí 10 dní) si nastaví organizátor u akce; když se místo uvolní v okně „začátek termínu minus lhůta“, přihláška je rovnou po splatnosti a platba se urguje. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.)

- **Epic:** správa přihlášek · **Dotčené US:** [US-31](https://github.com/applifting-vsecourse/team-1/issues/31) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/31): „**Otevřená otázka na PO:** F-18 – jaká lhůta na zaplacení platí pro náhradníka potvrzeného na poslední chvíli, např. týden před akcí?“
  - [async status s PO 4. 11., A2](https://github.com/applifting-vsecourse/team-1/blob/7e88428b276a2b1cabd4f95a48456856b04c60d4/docs/zapisy/2026-11-04-async-status-s-po.md): „Lhůta na zaplacení: může tam být nějaká výhybka, aby se v tu chvíli neposílala upomínka o nezaplacení.“
- **Priorita:** P2 – Rozhodnuto, chybí zápis do PROJEKT.md (D-099).
- **Rozhodnutí:** [D-099](../rozhodnuti/README.md#d-099): Organizátor si u akce nastaví lhůtu na zaplacení; výchozí je 10 dní od potvrzení. Když se místo uvolní v okně „začátek termínu minus lhůta“ (např. týden před akcí při lhůtě 10 dní), potvrzená přihláška se rovnou označí jako po splatnosti, aby se urgovala platba. PO potvrdil 4. 11. 2026; výhybku bez upomínky kryje ruční výzva (D-102).

<a id="q-pri-03"></a>

### Q-PRI-03 – Platí pro změnu termínu stejné storno podmínky jako pro odhlášku (US-47)?

- **Epic:** správa přihlášek · **Dotčené US:** [US-32](https://github.com/applifting-vsecourse/team-1/issues/32) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/32): „F-19 – platí pro změnu termínu stejné storno podmínky jako pro odhlášku (US-47)?“
- **Priorita:** P1 – Odhláška a změna termínu jsou v návrhu PO; pravidla stornování nejsou určena.
- **Rozhodnutí:** [D-113](../rozhodnuti/README.md#d-113): Organizátor u akce napíše storno podmínky jako volný text (nejvýše 2000 znaků), jeden pro odhlášku i změnu termínu. Systém z nich nic nepočítá a nevytváří storno poplatky ani vratky (D-051). Od kdy změny schvaluje organizátor, řídí datum podle D-100, ne tento text. Výpočet storna je mimo MVP.

<a id="q-pri-04"></a>

### Q-PRI-04 – Platí pravidlo „odhlášená přihláška se nepočítá do kontroly duplicity“ i pro termín zrušený organizátorem při vyhodnocení (stav „Zrušená“)?

- **Epic:** správa přihlášek · **Dotčené US:** [US-32](https://github.com/applifting-vsecourse/team-1/issues/32), [#160](https://github.com/applifting-vsecourse/team-1/issues/160) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Autor komentáře navrhuje „ano“.
- **Zdroje:**
  - [komentář k issue](https://github.com/applifting-vsecourse/team-1/issues/32): „platí totéž pro termín zrušený organizátorem při vyhodnocení (stav „Zrušená“ ve `SLOVNIK.md`)? Podle mě ano.“
  - [PROJEKT.md §9, 26. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Duplicitní přihláška (#160, US-23). Odeslání odmítne (409 APPLICATION_DUPLICATE) …“
- **Priorita:** P2 – Drobné pravidlo kontroly duplicity; autor navrhuje odpověď „ano“.
- **Uzavřeno, protože:** Kód nepočítá zrušené termíny do kontroly duplicity (applications.repository.ts); D-045 beze změny.

<a id="q-pri-05"></a>

### Q-PRI-05 – Vyhodnocuje se každý týden zvlášť? Navrhujeme ano.

- **Epic:** správa přihlášek · **Dotčené US:** [US-82](https://github.com/applifting-vsecourse/team-1/issues/82) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Board: „Akce = jeden celek s více termíny, každý termín se vyhodnocuje zvlášť.“ (PROJEKT.md §9).
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/82): „**Otevřená otázka na PO:** F-15 – vyhodnocuje se každý týden zvlášť? Navrhujeme ano.“
  - [PROJEKT.md §9, board](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Akce = jeden celek s více termíny, každý termín se vyhodnocuje zvlášť.“
- **Uzavřeno, protože:** Board: „Akce = jeden celek s více termíny, každý termín se vyhodnocuje zvlášť.“ (PROJEKT.md §9).

<a id="q-pri-06"></a>

### Q-PRI-06 – Ruční, nebo automatické schvalování přihlášek a e-mailů?

- **Epic:** správa přihlášek · **Dotčené US:** [US-82](https://github.com/applifting-vsecourse/team-1/issues/82) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** PROJEKT.md §9, 23. 10.: organizátor si nastaví ruční, nebo automatické vyhodnocování. Zařazeno k US-82 jen kvůli epicu.
- **Zdroje:**
  - [zápis 22. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-22-status.md): „Produkt má mít automatické schvalování dle kapacity i ruční vyhodnocení organizátorem; v dokumentaci to není jasné.“
  - [PROJEKT.md §9, 23. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/PROJEKT.md#9-rozhodnutí): „Vyhodnocování přihlášek: organizátor si nastaví ruční, nebo automatické.“
- **Uzavřeno, protože:** PROJEKT.md §9, 23. 10.: organizátor si nastaví ruční, nebo automatické vyhodnocování. Zařazeno k US-82 jen kvůli epicu.

<a id="q-pri-07"></a>

### Q-PRI-07 – Ověřit u PO rozhodnutí D-100: dokud neběží storno podmínky, účastník si mění přihlášku, termíny i odhlášku bez schválení; schvaluje až organizátor po začátku storno podmínek. Platí, nebo má být jinak? (Rozhodl PM, jde o ověření.)

- **Epic:** moje přihláška · **Dotčené US:** [US-84](https://github.com/applifting-vsecourse/team-1/issues/84) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Poznámka:** Návrh PO z 28. 10. říká: účastník si sám opraví údaje, změní termín nebo se odhlásí; když už běží storno podmínky, schvaluje organizátor. Nerozhoduje, co je „hned“ a co „po schválení“ před začátkem storno podmínek.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/84): „**Otevřená otázka na PO:** F-20 – má změna termínu nebo odhláška proběhnout hned, nebo ji organizátor nejdřív schválí (kvůli kapacitě a storno podmínkám)?“
  - [async status s PO 4. 11., A3](https://github.com/applifting-vsecourse/team-1/blob/7e88428b276a2b1cabd4f95a48456856b04c60d4/docs/zapisy/2026-11-04-async-status-s-po.md): „Změny a odhlášení: OK.“
- **Priorita:** P2 – Rozhodnuto, chybí zápis do SLOVNIK (D-100).
- **Rozhodnutí:** [D-100](../rozhodnuti/README.md#d-100): Dokud neběží storno podmínky, účastník si sám a bez schválení organizátora mění přihlášku, termíny i odhlašuje. Schvalování organizátorem začíná až od data, odkdy běží storno podmínky (US-113, US-114). PO potvrdil 4. 11. 2026.

<a id="q-pri-08"></a>

### Q-PRI-08 – Jak se účastník vrací do aplikace? (odpověď: nápady nechává PO na týmu)

- **Epic:** moje přihláška · **Dotčené US:** [US-84](https://github.com/applifting-vsecourse/team-1/issues/84) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Status s PO 28. 10.: důvod k návratu účastníka (úprava přihlášky, platba, kontakt na organizátora), nápady nechává PO na týmu. Zařazeno k US-84 jen kvůli epicu.
- **Zdroje:**
  - [zápis 14. 10.](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-14-status-s-po.md): „Otevřená otázka: jak ho motivovat k návratu do platformy?“
  - [zápis 28. 10., Priority dalšího sprintu](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „Účastník potřebuje důvod se do aplikace vracet (úprava přihlášky, platba, kontakt na organizátora); nápady nechává na týmu.“
- **Uzavřeno, protože:** Status s PO 28. 10.: důvod k návratu účastníka (úprava přihlášky, platba, kontakt na organizátora), nápady nechává PO na týmu. Zařazeno k US-84 jen kvůli epicu.

<a id="q-pri-09"></a>

### Q-PRI-09 – Používáš okna pro podání přihlášek podle věku či jiných údajů?

- **Epic:** podání přihlášky · **Dotčené US:** [US-87](https://github.com/applifting-vsecourse/team-1/issues/87) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/87): „**Otevřená otázka na PO:** F-59 – používáš okna pro podání přihlášek podle věku či jiných údajů?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-pri-10"></a>

### Q-PRI-10 – Kdo je smí vidět, jak dlouho se uchovávají a má o záznamu účastník vědět? Potřebuješ to na kempu?

- **Epic:** správa přihlášek · **Dotčené US:** [US-88](https://github.com/applifting-vsecourse/team-1/issues/88) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/88): „**Otevřená otázka na PO:** F-60 – kdo je smí vidět, jak dlouho se uchovávají a má o záznamu účastník vědět? Potřebuješ to na kempu?“
- **Priorita:** P3 – GDPR má podle PO 28. 10. nízkou prioritu.

<a id="q-pri-11"></a>

### Q-PRI-11 – Má se formát data narození řídit jazykem aplikace, nebo jazykem systému (a co na jiných zařízeních)?

- **Epic:** podání přihlášky · **Dotčené US:** [#177](https://github.com/applifting-vsecourse/team-1/issues/177) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/177): „Má se formát řídit jazykem aplikace (cs / en), nebo jazykem systému? V angličtině je MM/DD/YYYY pro část uživatelů správně. / Platí totéž pro pole data v dialogu termínu? / Jak se to chová na dalších zařízeních a prohlížečích?“
- **Priorita:** P2 – Rozpracovaná oprava nebo úprava v běžícím flow přihlášek a účtů; nic neblokuje, ale brzy se na to narazí.
- **Rozhodnutí:** [D-075](../rozhodnuti/README.md#d-075): V angličtině se datum narození zobrazuje a zadává jako DD/MM/YYYY (en-GB), například 25/10/1990.
- **Uzavřeno, protože:** Formát data narození se řídí jazykem aplikace (cs / en-GB), D-075, PR #226.

<a id="q-pri-12"></a>

### Q-PRI-12 – Je v angličtině správný formát data narození DD/MM/YYYY (en-GB), nebo MM/DD/YYYY?

- **Epic:** podání přihlášky · **Dotčené US:** [#177](https://github.com/applifting-vsecourse/team-1/issues/177) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Souvisí s Q-PRI-11 (formát podle jazyka aplikace). Zapracováno v PR #226 jako 25/10/1990 (en-GB); PM potvrdil (D-075).
- **Zdroje:**
  - [PR #226, nejasnosti k byznys pravidlům](https://github.com/applifting-vsecourse/team-1/pull/226)
- **Priorita:** P2 – Rozhodnuto (shodné s PR
- **Rozhodnutí:** [D-075](../rozhodnuti/README.md#d-075): V angličtině se datum narození zobrazuje a zadává jako DD/MM/YYYY (en-GB), například 25/10/1990.

<a id="q-pri-13"></a>

### Q-PRI-13 – Má u náhradníka na detailu přihlášky zůstat text „0 Kč do potvrzení“, nebo se změnit (např. „zatím nic k úhradě“)?

- **Epic:** správa přihlášek · **Dotčené US:** [#225](https://github.com/applifting-vsecourse/team-1/issues/225) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #227, nejasnosti k byznys pravidlům](https://github.com/applifting-vsecourse/team-1/pull/227)
- **Priorita:** P3 – Drobný text; PR #227 ho nechal beze změny.
- **Rozhodnutí:** [D-070](../rozhodnuti/README.md#d-070): U náhradníka na detailu přihlášky se místo „0 Kč do potvrzení“ zobrazuje „Zatím nic neplaťte“ (je to UX přívětivější). Zapracováno v PR #227 (ce349ed).
- **Uzavřeno, protože:** Rozhodnuto PM, zapracováno v PR #227.

<a id="q-pri-14"></a>

### Q-PRI-14 – Má se do diagramu doplnit přechod Potvrzená → Náhradník (organizátor), jak říká ticket US-28?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #232](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
- **Priorita:** P1 – Blokovalo kritérium US-28; rozhodnuto, zbývá zapsat do modelů.
- **Rozhodnutí:** [D-056](../rozhodnuti/README.md#d-056): Ano, systém to má umožnit.

<a id="q-pri-15"></a>

### Q-PRI-15 – Smí organizátor zrušit náhradníka kdykoli, nebo jen automaticky první den termínu?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #232](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
- **Priorita:** P1 – Rozpor ticket × diagram; rozhodnuto, zbývá zapsat.
- **Rozhodnutí:** [D-057](../rozhodnuti/README.md#d-057): Je v pořádku, organizátor může zrušit náhradníka kdykoli.

<a id="q-pri-16"></a>

### Q-PRI-16 – Stačí, že přechody ze stavu K vyhodnocení doplní US-102, aby se kritérium US-28 uzavřelo?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #232](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
- **Priorita:** P2 – Stav K vyhodnocení v kódu není.
- **Rozhodnutí:** [D-058](../rozhodnuti/README.md#d-058): Souhlas, přechody doplní US-102 (#195).
- **Navazující ticket:** [US-102 (#195): ověřit, že kritéria obsahují přechody z K vyhodnocení](https://github.com/applifting-vsecourse/team-1/issues/195)

<a id="q-pri-17"></a>

### Q-PRI-17 – Stačí v US-28 vědomé potvrzení nad kapacitu, když přistýlka (US-80) ještě neexistuje?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #232](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
- **Priorita:** P2 – Kritérium dovoluje „přistýlku nebo vědomé potvrzení“.
- **Rozhodnutí:** [D-059](../rozhodnuti/README.md#d-059): Souhlas, stačí vědomé potvrzení; přistýlka přijde s US-80.

<a id="q-pri-18"></a>

### Q-PRI-18 – Má se blok „Stav v termínech“ (detail přihlášky, dialog změny stavu, varování o kapacitě) dokreslit ve Figmě před mergem #232?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `design`
- **Zdroje:**
  - [PR #232](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6535280632)
- **Priorita:** P2 – Rámec ve Figmě neexistuje; nebrání mergi.
- **Rozhodnutí:** [D-060](../rozhodnuti/README.md#d-060): Merge neblokuje; mergnout a UI/UX dolaďovat zpětně ticketem enhancement.
- **Navazující ticket:** [enhancement: UI/UX bloku „Stav v termínech“ + rámce ve Figmě](https://github.com/applifting-vsecourse/team-1/issues/244)

<a id="q-pri-19"></a>

### Q-PRI-19 – Sbírá se telefon ve formuláři přihlášky a v jaké story? (US-30 ho chce u náhradníka i s vytočením jedním klepnutím)

- **Epic:** správa přihlášek · **Dotčené US:** [US-30](https://github.com/applifting-vsecourse/team-1/issues/30) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #234](https://github.com/applifting-vsecourse/team-1/pull/234)
- **Priorita:** P2 – Přihláška telefon neukládá; kritéria US-30 s telefonem zůstávají nesplněná.
- **Rozhodnutí:** [D-061](../rozhodnuti/README.md#d-061): Neřešit v tomto PR; mergnout, telefon sbírat novým ticketem (někdy by tam určitě měl být).
- **Navazující ticket:** [nový ticket: sběr telefonů od účastníků (+ tel: odkaz v pořadníku)](https://github.com/applifting-vsecourse/team-1/issues/245)
- **Navazující ticket:** [upravit kritéria US-30 v issue](https://github.com/applifting-vsecourse/team-1/issues/30)

<a id="q-pri-20"></a>

### Q-PRI-20 – Od jaké hodiny se ruší náhradník první den termínu?

- **Epic:** správa přihlášek · **Dotčené US:** [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #236](https://github.com/applifting-vsecourse/team-1/pull/236)
- **Priorita:** P2 – Dokumenty časové pásmo neuvádějí; implementace používá půlnoc Europe/Prague.
- **Rozhodnutí:** [D-064](../rozhodnuti/README.md#d-064): Zatím půlnoc českého času; platforma zatím není mezinárodní. Detaily procesu zjistí PM od PO, případně vznikne ticket enhancement.

<a id="q-pri-21"></a>

### Q-PRI-21 – Co se stane s náhradníky (a ostatními přihláškami) ve zrušeném termínu akce?

- **Epic:** správa přihlášek · **Dotčené US:** [US-106 (#199)](https://github.com/applifting-vsecourse/team-1/issues/199) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Tech lead (PR #236): zrušení termínu dnes jen nastaví Term.cancelledAt a přihlášky nemění; žádá, aby PM založil ticket.
- **Zdroje:**
  - [PR #236](https://github.com/applifting-vsecourse/team-1/pull/236)
- **Priorita:** P1 – Dokumenty to neříkají; úloha je nechává beze změny. Kritická a nevratná akce.
- **Rozhodnutí:** [D-065](../rozhodnuti/README.md#d-065): Při zrušení termínu se ruší všichni účastníci ve všech stavech. UX má organizátora dostatečně upozornit na kritickou a nevratnou akci.
- **Navazující ticket:** [story: zrušení termínu zruší všechny přihlášky ve všech stavech + varování v UX](https://github.com/applifting-vsecourse/team-1/issues/246)
- **Navazující ticket:** [story: vrácení plateb při zrušení termínu (D-076, D-080)](https://github.com/applifting-vsecourse/team-1/issues/247)

<a id="q-pri-22"></a>

### Q-PRI-22 – Kam se v pořadníku zařadí přihláška přesunutá z Potvrzené mezi náhradníky: podle data přijetí (může skočit před dřívější náhradníky), nebo na konec?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #232, dotaz tech leada](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6545014573)
- **Priorita:** P1 – Rozhodnuto, zbývá zapsat do dokumentace.
- **Rozhodnutí:** [D-073](../rozhodnuti/README.md#d-073): Přihláška přesunutá z Potvrzené mezi náhradníky se v pořadníku řadí podle data přijetí, tedy stejně jako ostatní náhradníci. Může tak skočit před dřívější náhradníky.

<a id="q-pri-23"></a>

### Q-PRI-23 – Má systém zvýraznit náhradníka potvrzeného nad rámec kapacity v seznamu přihlášek?

- **Epic:** správa přihlášek · **Dotčené US:** [US-28](https://github.com/applifting-vsecourse/team-1/issues/28) · **Stav:** uzavřeno · **Čeká na:** `tech-lead`
- **Zdroje:**
  - [PR #232, komentář PM](https://github.com/applifting-vsecourse/team-1/pull/232#issuecomment-6544986096)
- **Priorita:** P3 – Nápad PM, zeptal se tech leada, odpověď zatím není.
- **Uzavřeno, protože:** Překročení kapacity se zvýrazňuje u termínu (PR #411) a varováním při potvrzení; zvýraznění v seznamu je případný enhancement.

<a id="q-pri-24"></a>

### Q-PRI-24 – Stačí, když organizátor při ručním přidání přihlášky v systému potvrdí, že souhlas přihlašovatele se zpracováním údajů získal, nebo je potřeba jiný doklad?

- **Epic:** správa přihlášek · **Dotčené US:** [US-83](https://github.com/applifting-vsecourse/team-1/issues/83) · **Stav:** otevřeno · **Čeká na:** `po`
- **Poznámka:** Doporučení: ano, potvrzení organizátorem stačí (D-153).
- **Zdroje:**
  - [PR #344 (US-83)](https://github.com/applifting-vsecourse/team-1/pull/344)
- **Priorita:** P3 – Funkce je hotová (PR #344), jde jen o právní potvrzení; nic neblokuje.

<a id="q-pri-25"></a>

### Q-PRI-25 – Co se stane s čekajícími žádostmi účastníků (odhláška, změna termínu), když organizátor vypne schvalování smazáním data?

- **Epic:** platby · **Dotčené US:** [US-113](https://github.com/applifting-vsecourse/team-1/issues/206) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Doporučení: čekající žádosti zůstanou ke schválení, nové se provedou hned; před odpovědí ověřit kód.
- **Zdroje:**
  - [PR #464 (US-113)](https://github.com/applifting-vsecourse/team-1/pull/464)
- **Priorita:** P3 – Vznikne až s PR #464 (D-107); okrajový případ.

<a id="q-pri-26"></a>

### Q-PRI-26 – Které kroky a v jakém pořadí má přehled kroků po registraci ukazovat, kdy je „hotovo“ u stravování a zdraví a co s archivovanou přihláškou?

- **Epic:** moje přihláška · **Dotčené US:** [US-149](https://github.com/applifting-vsecourse/team-1/issues/509) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #574 (US-149)](https://github.com/applifting-vsecourse/team-1/pull/574)
- **Priorita:** P2 – Blokovalo dokončení PR #574.
- **Rozhodnutí:** [D-163](../rozhodnuti/README.md#d-163): Přehled kroků v Moje přihláška má pořadí zaplacení (je-li dluh), doprava (nabízí-li se), stravování, zdravotní omezení. Potvrzení „nemám žádné omezení“ u stravování a zdraví řeší samostatná US-150 (mění schéma), US-149 na ni nečeká. Archivovaná přihláška se v US-149 neřeší, její zobrazení je navazující ticket.

<a id="q-tec-01"></a>

### Q-TEC-01 – Kolik lidí loni podalo přihlášku v první hodině? Jak předejít selhání systému ten večer?

- **Epic:** podání přihlášky · **Dotčené US:** [US-74](https://github.com/applifting-vsecourse/team-1/issues/74) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/74): „**Otevřená otázka na PO:** F-54 – kolik lidí loni podalo přihlášku v první hodině? Jak předejít selhání systému ten večer?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-tec-02"></a>

### Q-TEC-02 – Jakou ztrátu dat je PO ochoten unést (hodina, den)?

- **Epic:** technický základ · **Dotčené US:** [US-76](https://github.com/applifting-vsecourse/team-1/issues/76) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/76): „**Otevřená otázka na PO:** F-55 – jakou ztrátu dat je PO ochoten unést (hodina, den)?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.

<a id="q-tec-03"></a>

### Q-TEC-03 – Jak dlouho se údaje po akci uchovávají? Viz #164.

- **Epic:** technický základ · **Dotčené US:** [US-78](https://github.com/applifting-vsecourse/team-1/issues/78) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/78): „**Otevřená otázka na PO:** F-56 – jak dlouho se údaje po akci uchovávají? Viz [#164](https://github.com/applifting-vsecourse/team-1/issues/164).“
- **Priorita:** P3 – GDPR má podle PO 28. 10. nízkou prioritu.
- **Uzavřeno, protože:** Výmaz osobních údajů se podle rozhodnutí z 29. 10. 2026 nedělá (docs/LEGAL.md ř. 5).

<a id="q-tec-04"></a>

### Q-TEC-04 – Potřebuješ do systému stará data, nebo ročník 2027 začne načisto?

- **Epic:** technický základ · **Dotčené US:** [US-85](https://github.com/applifting-vsecourse/team-1/issues/85) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/85): „**Otevřená otázka na PO:** F-57 – potřebuješ do systému stará data, nebo ročník 2027 začne načisto?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** Převod starých dat se nedělá (PM 16. 12. 2026, #85): pokoje jde založit hromadně a opakování akce řeší kopie celé akce.

<a id="q-tec-05"></a>

### Q-TEC-05 – Přejmenovat typ účtu `PARTICIPANT` na `APPLICANT`?

- **Epic:** technický základ · **Dotčené US:** – · **Stav:** uzavřeno · **Čeká na:** `tech-lead`
- **Poznámka:** Převzato ze sekce „Mimo product manažera“ původního dokumentu.
- **Zdroje:**
  - [SLOVNIK.md, Rozpory mezi zdroji](https://github.com/applifting-vsecourse/team-1/blob/main/docs/SLOVNIK.md#rozpory-mezi-zdroji)
- **Priorita:** P3 – Rozpor mezi zdroji ve SLOVNIK.md; rozhodnout s tech leadem.
- **Uzavřeno, protože:** Typ účtu zůstává PARTICIPANT, mapování na Přihlašovatele je ve SLOVNIKu; přejmenování je mimo rozsah.

<a id="q-tec-06"></a>

### Q-TEC-06 – Připojit Figma konektor a převzít tokeny do `global.css`.

- **Epic:** technický základ · **Dotčené US:** – · **Stav:** uzavřeno · **Čeká na:** `tech-lead`
- **Poznámka:** Převzato ze sekce „Mimo product manažera“ původního dokumentu.
- **Zdroje:**
  - [PROJEKT.md §12](https://github.com/applifting-vsecourse/team-1/blob/main/docs/PROJEKT.md#12-otevřené-body)
- **Priorita:** P3 – Otevřený bod v PROJEKT.md §12; vlastník je tech lead.
- **Uzavřeno, protože:** Figma MCP je v .mcp.json, tokeny z Figmy jsou v apps/frontend/src/styles/global.css.

<a id="q-tec-07"></a>

### Q-TEC-07 – Dopad zneplatnění magic linků na E2E (`magic-link.spec.ts`, `set-password.spec.ts`) a zápis pravidla do PROJEKT.md.

- **Epic:** technický základ · **Dotčené US:** [#127](https://github.com/applifting-vsecourse/team-1/issues/127) · **Stav:** otevřeno · **Čeká na:** `tech-lead`
- **Poznámka:** Převzato ze sekce „Mimo product manažera“ původního dokumentu. Řešit až se zařadí #127.
- **Zdroje:**
  - [issue #127](https://github.com/applifting-vsecourse/team-1/issues/127)
- **Priorita:** P3 – Navazuje na #127; technická část, nejde o rozhodnutí PM.

<a id="q-tec-08"></a>

### Q-TEC-08 – Platí rozdělení práce do proudů (A–D) z 16. 10., nebo se práce proudům nedělí, jak říká sekce 11 PROJEKT.md?

- **Epic:** technický základ · **Dotčené US:** – · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Týká se rozhodnutí „Tým a vedení storek“.
- **Zdroje:**
  - registr rozhodnutí
- **Priorita:** P3 – Rozhodnuto PM a zapsáno v dokumentaci.
- **Rozhodnutí:** [D-071](../rozhodnuti/README.md#d-071): Práce se nedělí do proudů A–D, rozhodnutí z 16. 10. o proudech neplatí. Platí sekce 11 PROJEKT.md: tým se domlouvá ad hoc a sdílené soubory se mění jen v rozsahu své story. Zbytek rozhodnutí „Tým a vedení storek“ (vyvíjí celý tým, story schvaluje product manager) platí dál.

<a id="q-uby-01"></a>

### Q-UBY-01 – Brief uvádí rozdělení do pokojů mezi nutnostmi pro 7. 2., v rozhovoru ale pokoje řešíte na místě. Platí tedy Nice to have?

- **Epic:** ubytování · **Dotčené US:** [US-35](https://github.com/applifting-vsecourse/team-1/issues/35) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/35): „**Otevřená otázka na PO:** F-21 – brief uvádí rozdělení do pokojů mezi nutnostmi pro 7. 2., v rozhovoru ale pokoje řešíte na místě. Platí tedy Nice to have?“
- **Priorita:** P2 – PO chce interaktivní prvek u kapacit ubytování; samotné přiřazování na lůžka je ale označeno jako nice to have.
- **Rozhodnutí:** [D-120](../rozhodnuti/README.md#d-120): Rozdělení účastníků do pokojů je hlavní cíl Sprintu 4, pro běh akce je ale volitelné: některé akce rozdělují až na místě, takže zveřejnění ani úplné rozdělení nesmí být podmínkou. Přiřazení nesmí bránit stavu přihlášky (jde i ve stavu K vyhodnocení).

<a id="q-uby-02"></a>

### Q-UBY-02 – Je ještě jiné pravidlo, které má systém hlídat?

- **Epic:** ubytování · **Dotčené US:** [US-37](https://github.com/applifting-vsecourse/team-1/issues/37) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/37): „**Otevřená otázka na PO:** F-22 – je ještě jiné pravidlo, které má systém hlídat?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-112](../rozhodnuti/README.md#d-112): Systém hlídá jen přeplnění pokoje, smíšené pohlaví v pokoji s určeným pohlavím a potvrzeného účastníka bez lůžka; vše jen jako varování, organizátora neblokuje. Přiřazení nad kapacitu pokoje po vědomém potvrzení přidá přistýlku. Smíšené pohlaví ve společných pokojích se nehlídá, věk se neřeší. Varování o potvrzeném bez lůžka se ukazuje až po prvním přiřazení v termínu.

<a id="q-uby-03"></a>

### Q-UBY-03 – Mají být zájmena v přihlášce jako nepovinné pole? Organizátor LARP tábora je plánuje do přihlášek přidat.

- **Epic:** ubytování · **Dotčené US:** [US-38](https://github.com/applifting-vsecourse/team-1/issues/38) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/38): „**Otevřená otázka na PO:** F-23 – mají být zájmena v přihlášce jako nepovinné pole? Organizátor LARP tábora je plánuje do přihlášek přidat.“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-161](../rozhodnuti/README.md#d-161): US-38 se staví podle Figmy (zaškrtnutí „Chci ubytování řešit individuálně“ + nepovinná poznámka); zda je zaškrtnutí potřeba, řeší navazující ticket. Účastník s požadavkem se nepočítá do varování „smíšený pokoj“. Organizátor má filtr v seznamu přihlášek a štítek u účastníka v rozdělení do pokojů. Organizátorské role zatím nejsou, požadavek vidí každý přihlášený pod organizátorským účtem; exporty a tištěné přehledy se zatím neřeší. Zájmena v přihlášce a seznam individuálních požadavků v kartě Ubytování jsou samostatné story.

<a id="q-uby-04"></a>

### Q-UBY-04 – Necháme to až po rozdělení do pokojů (US-35)?

- **Epic:** ubytování · **Dotčené US:** [US-39](https://github.com/applifting-vsecourse/team-1/issues/39) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/39): „**Otevřená otázka na PO:** F-24 – necháme to až po rozdělení do pokojů (US-35)?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-131](../rozhodnuti/README.md#d-131): Po potvrzení účasti účastník napíše, s kým chce bydlet, a organizátor u každého přání vidí, zda je splněné. Po zveřejnění rozdělení účastník vidí svůj pokoj a spolubydlící. Vidí stav platby a může aktualizovat dopravu a čas příjezdu či odjezdu; změna se hned propíše organizátorovi. Část je primárně pro mobil.

<a id="q-uby-05"></a>

### Q-UBY-05 – Jak evidovat pozdější příjezd a dřívější odjezd účastníka a z čeho počítat denní počty přítomných, ubytovaných a stravujících?

- **Epic:** ubytování · **Dotčené US:** [US-36](https://github.com/applifting-vsecourse/team-1/issues/36), [US-64](https://github.com/applifting-vsecourse/team-1/issues/64), [US-65](https://github.com/applifting-vsecourse/team-1/issues/65) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Rozhodl PM za PO 14. 11.: jen informace v souhrnu pro kuchyni (D-159, US-143).
- **Zdroje:**
  - [status s PO 11. 11., §2](https://github.com/applifting-vsecourse/team-1/blob/7e88428b276a2b1cabd4f95a48456856b04c60d4/docs/zapisy/2026-11-11-status-s-po.md): „Počítat s pozdějším příjezdem a dřívějším odjezdem. Organizátor potřebuje pro každý den vědět, kolik lidí je přítomných, kolik jich spí a kolik se jich stravuje.“
- **Priorita:** P1 – Požadavek PO pro Sprint 4, ovlivní datový model; refinement 17. 11.
- **Rozhodnutí:** [D-159](../rozhodnuti/README.md#d-159): Přihlašovatel u přihlášky v termínu volitelně zadá pozdější příjezd nebo dřívější odjezd účastníka (datum a čas v rozsahu termínu). Organizátor ho vidí v souhrnu pro kuchyni u účastníka. Aplikace s údajem dál nepočítá: žádné denní počty, jídla, výchozí hodnoty ani nastavení organizátora; nemění cenu, kapacitu ani stav.

<a id="q-uby-06"></a>

### Q-UBY-06 – Jak má organizátor před spuštěním přihlášek předem připravit pokoje nebo konkrétní osoby (páry, rodiny), aby to nenarušilo vyhodnocení?

- **Epic:** ubytování · **Dotčené US:** [US-38](https://github.com/applifting-vsecourse/team-1/issues/38) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Doporučení: ve Sprintu 4 jen přiřazení do pokoje při ručním vyhodnocení (D-111), samostatnou rezervaci až podle potřeby.
- **Zdroje:**
  - [status s PO 11. 11., §2.1](https://github.com/applifting-vsecourse/team-1/blob/7e88428b276a2b1cabd4f95a48456856b04c60d4/docs/zapisy/2026-11-11-status-s-po.md): „Ano, tento use case existuje, ale konkrétní řešení nechává PO na týmu.“
- **Priorita:** P3 – PO řešení nechal na týmu; pro Sprint 4 stačí přiřazení při ručním vyhodnocení.

<a id="q-uby-07"></a>

### Q-UBY-07 – Ukazovat spolubydlícům v Moje přihláška celá jména, nebo jen křestní (GDPR)?

- **Epic:** ubytování · **Dotčené US:** [US-144](https://github.com/applifting-vsecourse/team-1/issues/504) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #575 (US-144)](https://github.com/applifting-vsecourse/team-1/pull/575)
- **Priorita:** P2 – Blokovalo dokončení PR #575.
- **Rozhodnutí:** [D-162](../rozhodnuti/README.md#d-162): V Moje přihláška se spolubydlící zatím neukazují; zobrazení (jména, GDPR, individuální ubytování) se promyslí v samostatném ticketu. Jméno účastníka s individuálním ubytováním se mezi spolubydlícími neukazuje i nadále (kritérium US-144).

<a id="q-uby-08"></a>

### Q-UBY-08 – V jakém pořadí nabízet pokoje při přiřazení účastníka (pohlaví, volná lůžka)?

- **Epic:** ubytování · **Dotčené US:** [#534](https://github.com/applifting-vsecourse/team-1/issues/534) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Zdroje:**
  - [PR #569 (issue #534)](https://github.com/applifting-vsecourse/team-1/pull/569)
- **Priorita:** P2 – Blokovalo dokončení PR #569.
- **Rozhodnutí:** [D-165](../rozhodnuti/README.md#d-165): Nabídka pokojů se řadí do skupin: pokoje shodného pohlaví s účastníkem, pokoje bez pohlaví nebo smíšené, pokoje opačného pohlaví. Uvnitř skupiny nejvíc volných lůžek nahoře, plné na konci, při shodě podle názvu.

<a id="q-uby-09"></a>

### Q-UBY-09 – Které stavy přihlášky v termínu se při vyhodnocení přání spolubydlení počítají jako „jméno je v přihláškách termínu“ (potvrzení, K vyhodnocení, náhradníci, zrušení, archivace)? Má být přání na náhradníka „Nesplněno“ (osoba existuje, ale nemá pokoj), nebo „Nelze splnit“?

- **Epic:** ubytování · **Dotčené US:** [#631](https://github.com/applifting-vsecourse/team-1/issues/631) · **Stav:** otevřeno · **Čeká na:** `po`
- **Poznámka:** Pravidlo je izolované ve funkci isWishableStatus (room-wish-status.ts), změna odpovědi je jednořádková. Navazují body „individuální ubytování“ a „stejná jména“ z návrhu #631.
- **Zdroje:**
  - [PR #683, komentář s otázkou na PM (issue #631)](https://github.com/applifting-vsecourse/team-1/pull/683)
- **Priorita:** P2 – PR #683 je sloučené; do odpovědi platí nejkonzervativnější pravidlo (jen potvrzení a K vyhodnocení).

<a id="q-uct-01"></a>

### Q-UCT-01 – Mají e-maily chodit i samotnému účastníkovi, nebo jen přihlašovateli? Navrhujeme oběma.

- **Epic:** podání přihlášky · **Dotčené US:** [US-05](https://github.com/applifting-vsecourse/team-1/issues/5) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/5): „**Otevřená otázka na PO:** F-02 – mají e-maily chodit i samotnému účastníkovi, nebo jen přihlašovateli? Navrhujeme oběma.“
- **Priorita:** P2 – Zbývající flow přihlášky; otázka, komu chodí e-maily.
- **Rozhodnutí:** [D-034](../rozhodnuti/README.md#d-034): **Souhrnný potvrzovací e-mail.** Přihlašovatel dostane JEDEN e-mail za celé odeslání formuláře, i když přihlásil víc účastníků (minimum e-mailů). V něm je u každého účastníka stav termínů a u každé přihlášky s potvrzeným termínem její částka k úhradě, bankovní účet organizace a vlastní variabilní symbol (platby se nesčítají). E-mail o změně přihlášky jde za jednu přihlášku. Selhání odeslání neshodí volajícího, jen se zaloguje.
- **Uzavřeno, protože:** Všechny e-maily jdou přihlašovateli (KATALOG, D-034); PO 4. 11.: „E-maily: OK.“

<a id="q-uct-02"></a>

### Q-UCT-02 – Od kolika let může účastník podat přihlášku sám? Platí to pro všechny akce stejně, nebo si to nastaví organizátor?

- **Epic:** podání přihlášky · **Dotčené US:** [US-07](https://github.com/applifting-vsecourse/team-1/issues/7) · **Stav:** otevřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/7): „**Otevřená otázka na PO:** F-02 – od kolika let může účastník podat přihlášku sám? Platí to pro všechny akce stejně, nebo si to nastaví organizátor?“
- **Priorita:** P3 – US-07 není v prioritách Sprintu 4 (PO 11. 11.).

<a id="q-uct-03"></a>

### Q-UCT-03 – Má si nová organizace založit svůj profil v systému sám, nebo mu ho připravíme my?

- **Epic:** účty · **Dotčené US:** [US-08](https://github.com/applifting-vsecourse/team-1/issues/8) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Nepřímá odpověď: status s PO 28. 10. řadí „založení organizace formou self-onboardingu“ do odsouhlaseného rozsahu sprintu.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/8): „**Otevřená otázka na PO:** F-03 – má si nová organizace založit svůj profil v systému sám, nebo mu ho připravíme my?“
  - [zápis 28. 10., Priority dalšího sprintu](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-28-status-s-po.md): „Do odsouhlaseného rozsahu patří také … založení organizace formou self-onboardingu“
- **Uzavřeno, protože:** Nepřímá odpověď: status s PO 28. 10. řadí „založení organizace formou self-onboardingu“ do odsouhlaseného rozsahu sprintu.

<a id="q-uct-04"></a>

### Q-UCT-04 – Organizace: musí ji mít každý organizátor, nebo může pořádat akce sám?

- **Epic:** účty · **Dotčené US:** [US-08](https://github.com/applifting-vsecourse/team-1/issues/8) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Zařazeno k US-08 kvůli epicu; souvisí s #69 a #186.
- **Zdroje:**
  - [zápis 27. 10., Ke schválení PO](https://github.com/applifting-vsecourse/team-1/blob/31b4fc25e25afa265d1812a9f8538d081af84265/docs/zapisy/2026-10-27-status.md#L80-L86): „Organizace: musí ji mít každý organizátor, nebo může pořádat sám? Dopady na class model a UX (podklad od Kuby).“
- **Priorita:** P1 – Self-onboarding organizace je v rozsahu sprintu 3; otázka určuje dopad na model a UX.
- **Rozhodnutí:** [D-126](../rozhodnuti/README.md#d-126): Organizátor se zaregistruje e-mailem a heslem, ověří e-mail odkazem (D-109) a založí organizaci bez schvalování správcem platformy; dokud nedoplní profil (kontaktní e-mail, telefon, bankovní účet), nezaloží akci. Každý organizátor patří do organizace. Účet přihlašovatele dál vzniká jen odesláním přihlášky.

<a id="q-uct-05"></a>

### Q-UCT-05 – Potřebují lidé v administraci rozdílná oprávnění (např. pokladník jen platby), nebo pro začátek stačí, že všichni vidí všechno?

- **Epic:** účty · **Dotčené US:** [US-11](https://github.com/applifting-vsecourse/team-1/issues/11) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/11): „**Otevřená otázka na PO:** F-05 – potřebují lidé v administraci rozdílná oprávnění (např. pokladník jen platby), nebo pro začátek stačí, že všichni vidí všechno?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Uzavřeno, protože:** Všichni členové organizace vidí vše (OrganizationMember bez role); role až s US-11.

<a id="q-uct-06"></a>

### Q-UCT-06 – Zabírají členové organizačního týmu lůžka v kapacitě akce? Platí za účast?

- **Epic:** účty · **Dotčené US:** [US-93](https://github.com/applifting-vsecourse/team-1/issues/93) · **Stav:** uzavřeno · **Čeká na:** `po`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/93): „**Otevřená otázka na PO:** F-67 – zabírají členové organizačního týmu lůžka v kapacitě akce? Platí za účast?“
- **Priorita:** P3 – Startovní brífink (F-xx) nebo mimo rozsah sprintu 3; nic na ní nestojí.
- **Rozhodnutí:** [D-336](../rozhodnuti/README.md#d-336): Členové organizačního týmu zabírají lůžka v kapacitě akce a lze je přiřadit na lůžko. Za účast neplatí, žádná platba se po nich neeviduje.

<a id="q-uct-07"></a>

### Q-UCT-07 – Má nový magic link zneplatnit jen dříve vydané nepoužité odkazy, nebo i aktivní session?

- **Epic:** účty · **Dotčené US:** [#127](https://github.com/applifting-vsecourse/team-1/issues/127) · **Stav:** otevřeno · **Čeká na:** `pm`
- **Poznámka:** Autor navrhuje jen odkazy. Doporučená odpověď: zneplatnit jen dříve vydané nepoužité odkazy, ne aktivní session.
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/127): „Zneplatňovat jen nepoužité odkazy, nebo i aktivní session? (navrhuji jen odkazy)“
- **Priorita:** P3 – Řešit až se zařadí #127 (idea bez priority).

<a id="q-uct-08"></a>

### Q-UCT-08 – Je pro klienta v pořádku, že obecná chybová hláška loginu zůstává bez nápovědy, jen s radou zkontrolovat e-mail z přihlášky?

- **Epic:** účty · **Dotčené US:** [#187](https://github.com/applifting-vsecourse/team-1/issues/187) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/187): „Dotaz na Adama: Je pro klienta v pořádku, že obecná hláška zůstává bez nápovědy, jen s radou zkontrolovat e-mail z přihlášky?“
- **Priorita:** P2 – Rozpracovaná oprava nebo úprava v běžícím flow přihlášek a účtů; nic neblokuje, ale brzy se na to narazí.
- **Uzavřeno, protože:** Obecná hláška loginu zůstává (nesmí prozradit existenci účtu, US-02), doplní se nápověda u pole e-mail.

<a id="q-uct-09"></a>

### Q-UCT-09 – Mají se v textech důsledně používat slova „přihlašovatel“ a „účastník“ podle slovníku, i když rodič rozdíl nepozná?

- **Epic:** účty · **Dotčené US:** [#187](https://github.com/applifting-vsecourse/team-1/issues/187) · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Zdroje:**
  - [issue](https://github.com/applifting-vsecourse/team-1/issues/187): „Dotaz na Adama: Mají se v textech důsledně používat slova „přihlašovatel“ a „účastník“ podle slovníku, i když rodič rozdíl nepozná?“
- **Priorita:** P2 – Rozpracovaná oprava nebo úprava v běžícím flow přihlášek a účtů; nic neblokuje, ale brzy se na to narazí.
- **Rozhodnutí:** [D-032](../rozhodnuti/README.md#d-032): **Byznysový slovník v repozitáři je závazný** pro názvy v kódu, commitech a issues. Rozhodnuto na [statusu 20. 10.](zapisy/2026-10-20-status.md).
- **Uzavřeno, protože:** Slovník je závazný (D-032); zbylé texty v UI opraví úklid N-100.

<a id="q-uct-10"></a>

### Q-UCT-10 – Kolik vstupů má mít landing: dva („Jsem organizátor“ / „Jsem účastník“), nebo jediný („Pro organizátory – přihlásit se“)?

- **Epic:** účty · **Dotčené US:** – · **Stav:** uzavřeno · **Čeká na:** `pm`
- **Poznámka:** Kolize rozhodnutí D-027 a D-028.
- **Zdroje:**
  - registr rozhodnutí
- **Priorita:** P2 – Dvě rozhodnutí z 19. 10. se rozcházejí a pořadí ze zdrojů nelze určit.
- **Rozhodnutí:** [D-072](../rozhodnuti/README.md#d-072): Landing pro nepřihlášené má dva vstupy: „Jsem organizátor“ a „Jsem účastník“ (jak je v aplikaci). Rozhodnutí z 19. 10. o jediném vstupu „Pro organizátory – přihlásit se“ (podle Figmy V08, M07) neplatí; Figma se s kódem sladí.
- **Navazující ticket:** [design: sladit Figmu V08 a M07 se dvěma vstupy na landingu](https://github.com/applifting-vsecourse/team-1/issues/251)
- **Uzavřeno, protože:** Rozhodnuto PM: dva vstupy.

<a id="q-uct-11"></a>

### Q-UCT-11 – Jaké údaje o sobě navzájem uvidí potvrzení účastníci téže akce a jak se k tomu dává souhlas?

- **Epic:** účty · **Dotčené US:** [US-92](https://github.com/applifting-vsecourse/team-1/issues/92) · **Stav:** rozhodnuto, nezapsáno · **Čeká na:** `pm`
- **Poznámka:** Doporučení: jen jméno, iniciála příjmení a termín; dobrovolně se souhlasem (výchozí vypnuto); organizátor viditelnost u akce vypne.
- **Zdroje:**
  - [status s PO 11. 11., §4.1](https://github.com/applifting-vsecourse/team-1/blob/7e88428b276a2b1cabd4f95a48456856b04c60d4/docs/zapisy/2026-11-11-status-s-po.md): „PO preferuje spíše optimistický přístup uvnitř uzavřené skupiny potvrzených účastníků.“
- **Priorita:** P2 – PO 11. 11. chce viditelnost v uzavřené skupině; rozsah údajů a souhlas chybí.
- **Rozhodnutí:** [D-390](../rozhodnuti/README.md#d-390): Seznam účastníků a chat akce stojí na oprávněném zájmu, ne na souhlasu. Organizátor funkci u akce zapíná, ve výchozím stavu je vypnutá. Potvrzený přihlašovatel vidí dospělé potvrzené účastníky svého termínu, kteří se neskryli: jméno nebo přezdívku a termín, nic dalšího. Nezletilý účastník (věk k začátku termínu) se v seznamu neukazuje nikdy a účet bez dospělého účastníka na akci nevidí seznam ani chat. Chat je jeden pro celou akci a píší do něj dospělí potvrzení účastníci všech termínů; kdo si zapnul „Skrýt mě“, chat jen čte a jeho starší zprávy v chatu zůstávají se jménem. Organizátor vidí celý chat na vlastní stránce, sám do něj nepíše a zprávy může mazat. Seznam i chat patří do modulu Dokumenty a logistika. Soukromé zprávy mezi účastníky se nedělají.
