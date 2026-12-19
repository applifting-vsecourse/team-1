# Togena – slovník pojmů business domény

Oct 20, 2026 · @Adam Hanuš

Jen pojmy, které se v projektu pletou nebo mají víc významů. Zdroje: [docs/PROJEKT.md](https://github.com/applifting-vsecourse/team-1/blob/main/docs/PROJEKT.md) (§7 Slovník, §8 Datový model), [registr rozhodnutí](https://github.com/applifting-vsecourse/team-1/blob/main/docs/rozhodnuti/README.md), [schema.prisma](https://github.com/applifting-vsecourse/team-1/blob/main/apps/backend/prisma/schema.prisma) a 97 issues na [boardu](https://github.com/orgs/applifting-vsecourse/projects/12). Pořadí platnosti: [procesní](procesy/zpracovani-prihlasky/README.md) a [stavový diagram přihlášky v termínu](procesy/zpracovani-prihlasky/README.md) > rozhodnutí v registru `docs/rozhodnuti/` > schéma > text issue.

## Jak číst

Každý pojem patří právě do jedné kategorie:

| Kategorie         | Co to je                                     | Test                                | Do class diagramu jako        |
| ----------------- | -------------------------------------------- | ----------------------------------- | ----------------------------- |
| Entita            | Věc s vlastní identitou a životním cyklem    | Má vlastní tabulku nebo ji mít bude | třída                         |
| Specializace      | Podtyp entity                                | „X je druh Y“                       | podtřída, generalizace        |
| Stav              | Hodnota stavového atributu entity            | „X je ve stavu S“                   | enum, stavový diagram         |
| Atribut / výpočet | Vlastnost entity nebo hodnota počítaná z dat | Neexistuje samostatně               | atribut, odvozený atribut `/` |

## Entity

| Entita                  | Význam                                                                                                                                                                                                                                                                                                                                                                             | V kódu                                                                                    | Pozor                                                                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organizace              | Subjekt, který akce pořádá (spolek, firma, oddíl); data izolovaná od ostatních organizací ([US-10](https://github.com/applifting-vsecourse/team-1/issues/10)).                                                                                                                                                                                                                     | `Organization`                                                                            | Jediný pojem v textu i kódu. „Pořadatel“ nepoužívat.                                                                                                                                                                                                                 |
| Uživatelský účet        | Účet s přihlašovacími údaji; generalizace pro organizátora, přihlašovatele a správce.                                                                                                                                                                                                                                                                                              | `User`                                                                                    | Holé „účet“ nepoužívat; nezaměňovat s bankovním účtem. Výjimka: v UI smí stát „účet“ v kontextu přihlášeného uživatele (Nastavení účtu, Už mám účet); plný název „uživatelský účet“ patří do dokumentace a e-mailů; od bankovního účtu se vždy odlišuje přívlastkem. |
| Akce                    | Celek s jedním odkazem na přihlášku a více termíny.                                                                                                                                                                                                                                                                                                                                | `Event`                                                                                   | Ročník = další instance akce vzniklá kopií ([US-21](https://github.com/applifting-vsecourse/team-1/issues/21)), ne termín.                                                                                                                                           |
| Termín                  | Konkrétní běh akce s datem od–do a cenou; vyhodnocuje se samostatně.                                                                                                                                                                                                                                                                                                               | `Term`                                                                                    | Nepoužívat „turnus“, „běh“.                                                                                                                                                                                                                                          |
| Pokoj                   | Ubytovací jednotka jednoho termínu; každý termín má vlastní pokoje ([D-052](rozhodnuti/README.md#d-052)).                                                                                                                                                                                                                                                                          | `Room`                                                                                    | Dámský / pánský je atribut `gender`, ne podtyp.                                                                                                                                                                                                                      |
| Formulář přihlášky      | Veřejná stránka, kterou přihlašovatel vyplní za sebe nebo za více účastníků; digitální obdoba papírové přihlášky ([US-23](https://github.com/applifting-vsecourse/team-1/issues/23)).                                                                                                                                                                                              | `features/application-form`, data z `Event` + `Term`                                      | Šablona, ne záznam. Jedno odeslání = přihláška za každého účastníka.                                                                                                                                                                                                 |
| Přihláška               | Vyplněný záznam jednoho účastníka na akci.                                                                                                                                                                                                                                                                                                                                         | `Application`                                                                             | Sama stav nemá, stav mají její termíny.                                                                                                                                                                                                                              |
| Přihláška v termínu     | Vazba přihlášky na jeden vybraný termín, nese stav a zmrazenou cenu.                                                                                                                                                                                                                                                                                                               | `ApplicationTerm`                                                                         | Asociační třída mezi Přihláškou a Termínem.                                                                                                                                                                                                                          |
| Účastník                | Osoba, která fyzicky jede na akci; údaje v přihlášce (jméno, datum narození, pohlaví).                                                                                                                                                                                                                                                                                             | údaje v `Application`                                                                     | Nemusí mít uživatelský účet. Nezaměňovat s přihlašovatelem.                                                                                                                                                                                                          |
| Platba                  | Jeden ručně zapsaný řádek peněz k přihlášce v termínu (kladný je platba, záporný vratka); řádky téhož příjmu mají společné číslo příjmu.                                                                                                                                                                                                                                           | `Payment`                                                                                 | Řádek, ne příznak „zaplaceno“.                                                                                                                                                                                                                                       |
| Žádost o změnu          | Přihlašovatelem navržená změna, která čeká na schválení organizátorem: změna termínů nebo odhláška po začátku storno podmínek ([D-100](rozhodnuti/README.md#d-100)), změna zdravotního omezení kdykoli ([D-122](rozhodnuti/README.md#d-122)); stavy čeká / schválena / zamítnuta.                                                                                                  | `ChangeRequest` (`kind` `TERMS` / `HEALTH`, `status` `PENDING` / `APPROVED` / `REJECTED`) | „Zamítnutá“ žádost není stav Zrušená přihlášky v termínu.                                                                                                                                                                                                            |
| Doprava                 | Způsob, jak se účastník dostane na termín: autobus nebo společná jízda s místem a časem odjezdu, nebo vlastní doprava (organizátor jen přidá pokyny).                                                                                                                                                                                                                              | `Transport` (`kind` `SCHEDULED` / `OWN`)                                                  | Kapacita a cena dopravy se v MVP nesledují ([D-124](rozhodnuti/README.md#d-124)).                                                                                                                                                                                    |
| Program                 | Blok programu termínu: den, čas od–do, název, místo; vidí ho potvrzená přihláška v termínu ([D-123](rozhodnuti/README.md#d-123)).                                                                                                                                                                                                                                                  | `ProgramBlock`                                                                            | Čas bez časové zóny.                                                                                                                                                                                                                                                 |
| Stravovací omezení      | Varianta stravy, kterou organizátor u akce nabízí (např. vegetariánská); účastník jich u přihlášky zaškrtne víc ([D-121](rozhodnuti/README.md#d-121)).                                                                                                                                                                                                                             | `MealOption`, `Application.allergies`, `specialRequest`                                   | Alergie a speciální požadavek jsou volný text. Souhrn pro kuchyni = počty za termín z potvrzených přihlášek.                                                                                                                                                         |
| Zdravotní omezení       | Zvláštní kategorie osobních údajů účastníka; jen s výslovným souhlasem, čtou ho organizátoři organizace, po vyplnění se mění žádostí ([D-122](rozhodnuti/README.md#d-122)).                                                                                                                                                                                                        | `ApplicationHealth`                                                                       | Nezaměňovat se stravovacím omezením.                                                                                                                                                                                                                                 |
| Upozornění              | Zpráva v aplikaci o změně stavu, platbě nebo žádosti; zvonek přihlašovatele a organizátora ([D-148](rozhodnuti/README.md#d-148)).                                                                                                                                                                                                                                                  | `Notification` (`type` `STATUS_CHANGED` / `PAYMENT` / `REQUEST`)                          | Není to e-mail.                                                                                                                                                                                                                                                      |
| Nástěnka                | Místo na akci, kam organizátor zveřejňuje příspěvky pro přihlašovatele vybraných termínů ([US-91](https://github.com/applifting-vsecourse/team-1/issues/91)).                                                                                                                                                                                                                      | modul `board`                                                                             | Nepoužívat „nástěnka“ pro upozornění ve zvonku; ta jsou Upozornění.                                                                                                                                                                                                  |
| Příspěvek               | Sdělení na nástěnce akce (nadpis, text, termíny, pro které platí); zveřejnění vytvoří Upozornění každému účtu, který ho uvidí ([D-148](rozhodnuti/README.md#d-148)).                                                                                                                                                                                                               | `EventPost` (`EventPostTerm`, `EventPostRead`)                                            | Úprava příspěvku upozornění nevytváří. Nepoužívat „zpráva“ ani „oznámení“.                                                                                                                                                                                           |
| Informace k akci        | Stránka přihlašovatele s příspěvky nástěnky akce ([US-91](https://github.com/applifting-vsecourse/team-1/issues/91)).                                                                                                                                                                                                                                                              | `features/board` (překlad `board`, nadpis „Informace k akci“)                             | Pohled přihlašovatele na Nástěnku; organizátor ji spravuje v sekci akce.                                                                                                                                                                                             |
| Záznam změny stavu      | Systémový záznam: kdo, kdy a z jakého stavu do jakého změnil přihlášku v termínu; `null` = změnil systém.                                                                                                                                                                                                                                                                          | `ApplicationTermStatusChange`                                                             | –                                                                                                                                                                                                                                                                    |
| Přeskočený náhradník    | Náhradník téže fronty (termín a skupina lůžek), který byl v pořadí přijetí před potvrzeným náhradníkem a zůstal náhradníkem; zobrazuje se jen dokud platí ([D-130](rozhodnuti/README.md#d-130)).                                                                                                                                                                                   | `ApplicationTermSkip`                                                                     | V automatickém režimu se nezapisuje.                                                                                                                                                                                                                                 |
| Úprava přihlášky        | Záznam změny údajů přihlášky přihlašovatelem nebo organizátorem: autor, původní a nová hodnota ([D-141](rozhodnuti/README.md#d-141)).                                                                                                                                                                                                                                              | `ApplicationEdit`                                                                         | –                                                                                                                                                                                                                                                                    |
| Fotka akce              | Obrázek veřejné stránky akce (JPG / PNG, nejvýš 2 MB; [D-096](rozhodnuti/README.md#d-096), [D-116](rozhodnuti/README.md#d-116)); nejvýš jedna na akci.                                                                                                                                                                                                                             | `EventPhoto`                                                                              | Je uložena v databázi.                                                                                                                                                                                                                                               |
| Areál                   | Uložená sada pokojů k opakovanému použití ([US-81](https://github.com/applifting-vsecourse/team-1/issues/81)).                                                                                                                                                                                                                                                                     | zatím není                                                                                | V [US-59](https://github.com/applifting-vsecourse/team-1/issues/59) jde o výdajovou položku.                                                                                                                                                                         |
| Člen organizačního týmu | Personál akce: vedoucí, kuchař, zdravotník ([US-93](https://github.com/applifting-vsecourse/team-1/issues/93)).                                                                                                                                                                                                                                                                    | zatím není                                                                                | Nemá účet; nezaměňovat s dalším organizátorem ([US-11](https://github.com/applifting-vsecourse/team-1/issues/11)).                                                                                                                                                   |
| Nákladová kategorie     | Skupina nákladů, společná všem akcím organizace; systém nabídne šest výchozích, organizátor si je upraví ([D-213](rozhodnuti/README.md#d-213), [D-250](rozhodnuti/README.md#d-250)). Po [#955](https://github.com/applifting-vsecourse/team-1/issues/955) patří kategorie akci ([D-278](rozhodnuti/README.md#d-278)); do té doby organizaci ([D-250](rozhodnuti/README.md#d-250)). | `CostCategory`                                                                            |                                                                                                                                                                                                                                                                      |
| Nákladová položka       | Plánovaný náklad akce: pevná částka, cena × účastníci, nebo cena × počet ([D-211](rozhodnuti/README.md#d-211)); jde ji uzavřít ([D-212](rozhodnuti/README.md#d-212)).                                                                                                                                                                                                              | `CostItem`                                                                                | Zatím není v kódu.                                                                                                                                                                                                                                                   |
| Výdaj                   | Peníze, které organizátor za akci skutečně zaplatil, k nákladové položce nebo bez ní.                                                                                                                                                                                                                                                                                              | `Expense`                                                                                 | Zatím není v kódu. Nezaměňovat s Vratkou (peníze zpět účastníkovi).                                                                                                                                                                                                  |
| Příjmová položka        | Ručně zapsaný příjem akce mimo platby účastníků (sponzor, dotace, ponechané storno); přičítá se do výsledku akce.                                                                                                                                                                                                                                                                  | `IncomeItem`                                                                              | Zatím není v kódu. Samotné „Příjem“ znamená jeden přijatý obnos z plateb.                                                                                                                                                                                            |

## Specializace

Uživatelský účet se dělí podle `AccountType`. Specializace je disjunktní a úplná: jeden e-mail má právě jeden typ.

```mermaid
classDiagram
  direction TB

  class UzivatelskyUcet["Uživatelský účet (User)"]
  <<abstract>> UzivatelskyUcet

  class Organizator["Organizátor · ORGANIZER"]
  class Prihlasovatel["Přihlašovatel · PARTICIPANT"]
  class SpravcePlatformy["Správce platformy · ADMIN"]
  class Organizace["Organizace"]

  UzivatelskyUcet <|-- Organizator
  UzivatelskyUcet <|-- Prihlasovatel
  UzivatelskyUcet <|-- SpravcePlatformy
  Organizator "1..*" -- "1..*" Organizace : členství OrganizationMember
```

| Specializace      | Význam                                                                                                                                                                                                                        | Pozor                                                                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organizátor       | Spravuje akce za jednu nebo více organizací.                                                                                                                                                                                  | Není to organizace.                                                                                                                                                                                               |
| Přihlašovatel     | Podává přihlášky za sebe nebo za jiné ([US-05](https://github.com/applifting-vsecourse/team-1/issues/05), [US-06](https://github.com/applifting-vsecourse/team-1/issues/06)); účet vzniká odesláním přihlášky na jeho e-mail. | Nemusí na akci jet (rodič za dítě). V kódu se typ jmenuje `PARTICIPANT` a nepřejmenovává se (viz rozpory). Na úvodní stránce se návštěvník oslovuje „účastník“ (Figma); v textech o účtu se píše „přihlašovatel“. |
| Správce platformy | Provozovatel Togeny; organizaci zakládá organizátor sám bez schvalování správcem ([D-126](rozhodnuti/README.md#d-126), [US-08](https://github.com/applifting-vsecourse/team-1/issues/08)).                                    | Není to správce osobních údajů dle GDPR ([US-77](https://github.com/applifting-vsecourse/team-1/issues/77)).                                                                                                      |

Co specializací není:

- Kemp, soustředění, LARP – příklady akcí; typ akce zatím jen jako nastavení ([US-20](https://github.com/applifting-vsecourse/team-1/issues/20)).
- Dámský / pánský pokoj – hodnota atributu `Room.gender`.
- Náhradník – stav, viz níže.
- Účastník – samostatná entita, ne typ účtu.

Přihlašovatel a účastník můžou být jedna osoba (přihlašuje sám sebe), nebo dvě (rodič a dítě).

## Stavy

Stav nese Přihláška v termínu (`ApplicationTerm.status`), ne Přihláška. Stavy a přechody jsou ve stavových diagramech, vyhodnocení a navazující kroky v procesních diagramech, vždy zvlášť pro ruční a automatické vyhodnocování ([přehled](procesy/zpracovani-prihlasky/README.md)). Diagramy mají přednost, tady je jen přehled pojmů.

| Stav                  | Význam                                                                                                                                                                                                                                                                    | V kódu           | Pozor                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K vyhodnocení         | Přihláška v termínu je zaregistrovaná a čeká na vyhodnocení.                                                                                                                                                                                                              | `TO_EVALUATE`    | Jen ruční vyhodnocování; přihlašovateli se stav ukazuje jako „Čeká na vyhodnocení“; při automatickém vzniká přihláška rovnou jako Náhradník nebo Potvrzená s dluhem. |
| Náhradník             | Organizátor ji zařadil jako náhradníka, nebo přesunul Potvrzenou s dluhem mezi náhradníky.                                                                                                                                                                                | `WAITLISTED`     | Stav v termínu, ne typ osoby. Jedna přihláška může být v jednom termínu potvrzená a v jiném náhradník.                                                               |
| Potvrzená s dluhem    | Potvrzená, Σ plateb ještě nedosáhla částky k úhradě.                                                                                                                                                                                                                      | dnes `CONFIRMED` | Nezaměňovat s potvrzovacím e-mailem.                                                                                                                                 |
| Potvrzená a zaplacená | Potvrzená, Σ plateb = částka k úhradě.                                                                                                                                                                                                                                    | dnes `CONFIRMED` | Kód zatím platbu ve stavu nerozlišuje.                                                                                                                               |
| Zrušená               | Zamítnutí při vyhodnocení (jen ručně), okolnosti pro zamítnutí, odhlášení účastníka, zrušení náhradníka organizátorem, půlnoc Europe/Prague prvního dne termínu u náhradníka nebo zrušení termínu. Obnovit ji může jen organizátor ([D-228](rozhodnuti/README.md#d-228)). | `CANCELLED`      | Není to logout.                                                                                                                                                      |
| Archivovaná           | Koncový: první den po posledním dni termínu přihlášky v termínu (Europe/Prague) ([D-110](rozhodnuti/README.md#d-110)); souhrnná platba se jí nepřidělí, oprava platby zůstává povolená.                                                                                   | zatím není       | –                                                                                                                                                                    |

Pojmy v tabulce jsou názvy stavů (v textu se skloňují podle věty). Štítek stavu v UI, v notifikacích a v e-mailech je ve všech místech stejný, v cs ve středním rodě ([#608](https://github.com/applifting-vsecourse/team-1/issues/608)):

| Stav          | Štítek v UI (cs)    | Štítek v UI (en)    |
| ------------- | ------------------- | ------------------- |
| K vyhodnocení | Čeká na vyhodnocení | Awaiting evaluation |
| Náhradník     | Náhradník           | Waitlisted          |
| Potvrzená     | Potvrzeno           | Confirmed           |
| Zrušená       | Zrušeno             | Cancelled           |
| Archivovaná   | Archivováno         | Archived            |

## Atributy a výpočty

| Pojem                           | Patří k                | Vzorec / význam                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | V kódu                                                                                                              | Pozor                                                                                                                                                                            |
| ------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lůžko                           | Pokoj                  | jednotka kapacity pokoje                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `Room.capacity` + `Room.extraBeds` (přistýlky)                                                                      | Jako entita zatím neexistuje.                                                                                                                                                    |
| Volná lůžka                     | Termín                 | kapacita skupiny lůžek − potvrzení v téže skupině                                                                                                                                                                                                                                                                                                                                                                                                                                                           | doménová funkce                                                                                                     | Nepoužívat „volná místa“ – plete se s místem konání.                                                                                                                             |
| Skupina lůžek                   | Termín                 | lůžka stejného pohlaví; když pokoj pohlaví nemá, jedna společná skupina pro obě pohlaví ([D-063](rozhodnuti/README.md#d-063))                                                                                                                                                                                                                                                                                                                                                                               | `BedGroup` (typ, ne tabulka)                                                                                        | Určuje, ve které frontě náhradník čeká.                                                                                                                                          |
| Pořadník                        | Termín a skupina lůžek | náhradníci seřazení podle data přijetí přihlášky, i po přesunu z Potvrzené ([D-073](rozhodnuti/README.md#d-073))                                                                                                                                                                                                                                                                                                                                                                                            | doménová funkce                                                                                                     | Pořadí se účastníkovi nesděluje.                                                                                                                                                 |
| Obsazenost                      | Termín                 | kapacita, potvrzení, volná lůžka, náhradníci ([US-29](https://github.com/applifting-vsecourse/team-1/issues/29))                                                                                                                                                                                                                                                                                                                                                                                            | `/occupancy`                                                                                                        | Obsazenost pokojů ([US-36](https://github.com/applifting-vsecourse/team-1/issues/36)) = kdo leží kde.                                                                            |
| Režim pokojů                    | Termín                 | pokoje podle pohlaví, nebo společné pokoje ([US-14](https://github.com/applifting-vsecourse/team-1/issues/14))                                                                                                                                                                                                                                                                                                                                                                                              | `Term.roomMode` (`GENDERED` / `SHARED`); u společného režimu je `Room.gender` prázdné                               | Vždy psát celý název, ne holé „režim“.                                                                                                                                           |
| Režim vyhodnocování             | Akce                   | automatické, nebo ruční vyhodnocení (ruční je v procesním diagramu) ([US-27](https://github.com/applifting-vsecourse/team-1/issues/27), [US-82](https://github.com/applifting-vsecourse/team-1/issues/82))                                                                                                                                                                                                                                                                                                  | `Event.evaluationMode` (`AUTOMATIC` / `MANUAL`)                                                                     | Vždy psát celý název, ne holé „režim“.                                                                                                                                           |
| Zmrazená cena                   | Přihláška v termínu    | cena termínu v okamžiku vyhodnocení                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `ApplicationTerm.priceCzk`                                                                                          | Pozdější změna ceny se týká jen nových přihlášek.                                                                                                                                |
| Cena přihlášky                  | Formulář               | Σ cen vybraných termínů ([US-40](https://github.com/applifting-vsecourse/team-1/issues/40))                                                                                                                                                                                                                                                                                                                                                                                                                 | FE výpočet                                                                                                          | Orientační.                                                                                                                                                                      |
| Částka k úhradě                 | Přihláška v termínu    | částka, kterou má potvrzená přihláška v termínu zaplatit; zaplacená je při Σ plateb = částka k úhradě (stavový diagram)                                                                                                                                                                                                                                                                                                                                                                                     | `amountDue`                                                                                                         | Náhradník nic neplatí.                                                                                                                                                           |
| Dluh                            | Přihláška v termínu    | částka k úhradě − Σ plateb; stav Potvrzená s dluhem; přihlašovateli se ukazuje jako „Zbývá zaplatit“                                                                                                                                                                                                                                                                                                                                                                                                        | `amountOwed`                                                                                                        | –                                                                                                                                                                                |
| Přeplatek                       | Přihláška v termínu    | Σ plateb (po odečtení vratek) − ponechaná částka − částka k úhradě, když je kladná; patří přihlášce v termínu, na jejíž variabilní symbol platba přišla (náhradník, zrušená, již zaplacená; nic se neodmítá). Nepřevádí se na jinou přihlášku v termínu, vrací se vratkou ([D-088](rozhodnuti/README.md#d-088)); u zrušeného termínu jde část zapsat jako ponechanou částku ([D-266](rozhodnuti/README.md#d-266), [#836](https://github.com/applifting-vsecourse/team-1/issues/836), zatím není v aplikaci) | `refundableCzk`, záporný `owedCzk`                                                                                  | Vratka je jeden záporný řádek Platby na jedné přihlášce v termínu, nejvýše do výše jejího přeplatku. Platba zrušeného termínu nebo náhradníka zůstává u své přihlášky v termínu. |
| Dluh přihlášky                  | Přihláška              | součet kladných dluhů jejích přihlášek v termínu; přeplatek jednoho termínu se neodečítá od dluhu jiného ([D-088](rozhodnuti/README.md#d-088))                                                                                                                                                                                                                                                                                                                                                              | přehled plateb; sjednocení seznamu přihlášek řeší [#362](https://github.com/applifting-vsecourse/team-1/issues/362) | Platí i pro dluh po lhůtě na zaplacení ([D-099](rozhodnuti/README.md#d-099)).                                                                                                    |
| Variabilní symbol               | Přihláška              | dvouúrovňový: číslo přihlášky × 1000 + číslo termínu v akci ([D-085](rozhodnuti/README.md#d-085)); `…000` je souhrn přihlášky, `…nnn` je platba za jeden termín; počítá se, neukládá                                                                                                                                                                                                                                                                                                                        | `Application.number`                                                                                                | Hodnoty od 9 000 000 000 jsou vyhrazeny pro souhrn odeslání formuláře. Platby různých přihlášek se nesčítají.                                                                    |
| Souhrn přihlášky                | Přihláška              | platba na souhrnný variabilní symbol `…000`: rozdělí se mezi potvrzené přihlášky v termínu s dluhem od nejstaršího data konání (shoda: podle čísla termínu), každou nejvýše do výše jejího dluhu; nedoplatek zůstane na nejpozdějším termínu, přeplatek se zapíše na poslední potvrzenou přihlášku v termínu v tomto pořadí (bez potvrzené na poslední přihlášku v termínu) ([D-087](rozhodnuti/README.md#d-087))                                                                                           | `allocatePayment`, `Payment.isSummary`                                                                              | Není to Souhrnný potvrzovací e-mail (za celé odeslání formuláře) ani vyhrazený rozsah VS od 9 000 000 000 (souhrn odeslání formuláře, zatím nezavedený).                         |
| Příjem                          | Přihláška              | peníze, které dorazily najednou: jeden nebo více řádků Platby po přihláškách v termínu se společným číslem příjmu; zrušení jednoho řádku zruší celý příjem ([D-089](rozhodnuti/README.md#d-089))                                                                                                                                                                                                                                                                                                            | `Receipt`, `Payment.receiptId`                                                                                      | Platba je řádek, příjem je skupina řádků.                                                                                                                                        |
| Bankovní účet                   | Organizace             | číslo účtu pro převody                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `Organization.bankAccount`                                                                                          | Nezaměňovat s uživatelským účtem.                                                                                                                                                |
| Souhrnný potvrzovací e-mail     | Odeslání formuláře     | jeden e-mail přihlašovateli za celé odeslání, i s více účastníky; u každé přihlášky stavy termínů, částka k úhradě a její variabilní symbol                                                                                                                                                                                                                                                                                                                                                                 | `SubmissionConfirmation`, `sendSubmissionConfirmation`                                                              | Neposílá se zvlášť za každou přihlášku. Nezaměňovat se stavem Potvrzená.                                                                                                         |
| E-mail o změně přihlášky        | Přihláška              | změna stavu v termínu, odhláška nebo změna termínu; jedna přihláška = jeden e-mail                                                                                                                                                                                                                                                                                                                                                                                                                          | `ApplicationChange`, `sendApplicationChange`                                                                        | Spouští ho až [US-28](https://github.com/applifting-vsecourse/team-1/issues/28), 32, 33, 34 a 84.                                                                                |
| Přistýlka                       | Pokoj, termín          | Přidané lůžko pokoje v jednom termínu; každá zvyšuje kapacitu o 1 ([US-80](https://github.com/applifting-vsecourse/team-1/issues/80), [D-139](rozhodnuti/README.md#d-139), [D-179](rozhodnuti/README.md#d-179))                                                                                                                                                                                                                                                                                             | `Room.extraBeds`                                                                                                    | Počítá se do kapacity i volných lůžek. S pokojem se vždy kopíruje počet přistýlek. Přidání nespouští vyhodnocení.                                                                |
| Zámek přiřazení                 | Přiřazení do pokoje    | účastník v pokoji nebo celý pokoj, který opakovaný návrh nepřesune ([D-276](rozhodnuti/README.md#d-276))                                                                                                                                                                                                                                                                                                                                                                                                    | zatím není ([#750](https://github.com/applifting-vsecourse/team-1/issues/750))                                      | Ruční zásah projde po potvrzení upozornění ([D-293](rozhodnuti/README.md#d-293)).                                                                                                |
| Lhůta na zaplacení              | Akce                   | počet dní od potvrzení, výchozí 10 ([D-099](rozhodnuti/README.md#d-099))                                                                                                                                                                                                                                                                                                                                                                                                                                    | `Event.paymentPeriodDays`                                                                                           | Po opravě platby běží znovu ([D-101](rozhodnuti/README.md#d-101)).                                                                                                               |
| Storno podmínky                 | Akce                   | volný text, který organizátor ukazuje přihlašovatelům; jeden pro odhlášku i změnu termínu ([D-113](rozhodnuti/README.md#d-113))                                                                                                                                                                                                                                                                                                                                                                             | `Event.cancellationTerms`                                                                                           | Bez výpočtu storna. Schvalování od data řídí D-100, ne tento text.                                                                                                               |
| Začátek storno podmínek         | Akce                   | první den, od kterého změny přihlašovatele schvaluje organizátor; bez data jsou změny hned ([D-100](rozhodnuti/README.md#d-100))                                                                                                                                                                                                                                                                                                                                                                            | `Event.cancellationStartsOn`                                                                                        | –                                                                                                                                                                                |
| Schvalování požadavků účastníků | Akce                   | od data začátku storno podmínek schvaluje změnu termínů i odhlášku organizátor jako žádost o změnu; dřív si účastník přihlášku, termíny i odhlášku mění sám bez schválení ([D-100](rozhodnuti/README.md#d-100))                                                                                                                                                                                                                                                                                             | `Event.cancellationStartsOn`, `ChangeRequest`                                                                       | Dřívější název „začátek storna“ nepoužívat; samotné datum je Začátek storno podmínek.                                                                                            |
| Katalog akcí                    | Akce                   | akce se v něm zobrazí jen po výslovném zveřejnění                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `Event.publishedInCatalog`                                                                                          | Zveřejnění vyžaduje popis, místo a kontakt ([D-092](rozhodnuti/README.md#d-092)).                                                                                                |
| Simulace platby                 | Platba                 | tlačítko přihlašovatele zapíše platbu zbývajícího dluhu; jen staging a demo ([D-135](rozhodnuti/README.md#d-135))                                                                                                                                                                                                                                                                                                                                                                                           | `PaymentSource.SIMULATION`                                                                                          | Není to platba kartou ([D-002](rozhodnuti/README.md#d-002)).                                                                                                                     |
| Poplatek za účastníka           | Organizace             | počet potvrzených × sazba platformy ([US-70](https://github.com/applifting-vsecourse/team-1/issues/70))                                                                                                                                                                                                                                                                                                                                                                                                     | zatím není                                                                                                          | Ne poplatek platební brány ([US-50](https://github.com/applifting-vsecourse/team-1/issues/50)).                                                                                  |
| Vybráno                         | Akce                   | Σ za přihlášky v termínu: platby − vratky, nejvýše do částky k úhradě; přeplatky se nepočítají ([D-210](rozhodnuti/README.md#d-210))                                                                                                                                                                                                                                                                                                                                                                        | odvozené                                                                                                            | Skutečně zaplacené peníze, ne očekávaný příjem.                                                                                                                                  |
| Očekávaný příjem                | Akce                   | Vybráno + nezaplacené dluhy potvrzených přihlášek v termínu; jen doplňkový pohled a podklad pro bod zvratu a scénář Co kdyby ([D-210](rozhodnuti/README.md#d-210))                                                                                                                                                                                                                                                                                                                                          | `expectedIncome`                                                                                                    | Nejsou to přijaté peníze (Vybráno).                                                                                                                                              |
| Do výsledku                     | Nákladová položka      | otevřená: vyšší z plánu a Σ výdajů položky ([D-211](rozhodnuti/README.md#d-211)); uzavřená: Σ výdajů ([D-212](rozhodnuti/README.md#d-212))                                                                                                                                                                                                                                                                                                                                                                  | odvozené                                                                                                            |                                                                                                                                                                                  |
| Náklady akce                    | Akce                   | Σ Do výsledku všech nákladových položek + výdaje bez položky                                                                                                                                                                                                                                                                                                                                                                                                                                                | odvozené                                                                                                            |                                                                                                                                                                                  |
| Výsledek akce                   | Akce                   | Vybráno + příjmové položky − Náklady akce ([D-210](rozhodnuti/README.md#d-210))                                                                                                                                                                                                                                                                                                                                                                                                                             | odvozené                                                                                                            |                                                                                                                                                                                  |
| Výsledek akce (očekávaný)       | Akce                   | Očekávaný příjem + příjmové položky − Náklady akce ([D-232](rozhodnuti/README.md#d-232))                                                                                                                                                                                                                                                                                                                                                                                                                    | `expectedBalance`                                                                                                   | Samotné „Výsledek akce“ znamená skutečný, podle Vybráno.                                                                                                                         |

## Platební pojmy v textech aplikace

Jak se pojmy kolem peněz jmenují v textech aplikace a e-mailů česky a anglicky ([#581](https://github.com/applifting-vsecourse/team-1/issues/581)). „Úhrada“ se používá jen ve frázi „(částka) k úhradě“ a vždy znamená částku k úhradě; sloveso „uhradit“ a „uhrazená“ se nepoužívají, píše se „zaplatit“ a „zaplacená“.

| Pojem (cs)                                   | Anglicky                    | Význam a použití                                                                                                                                         |
| -------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platba                                       | Payment                     | zapsaný řádek peněz (entita Platba); přihlašovateli „přijatá platba“, organizátorovi „zapsaná platba“                                                    |
| Vratka                                       | Refund                      | záporný řádek Platby; akce organizátora se jmenuje „Zapsat vratku“ (aplikace peníze neposílá, jen zapisuje)                                              |
| Částka k úhradě                              | Amount due                  | celková částka za potvrzený termín (`amountDue`); na kartě termínu přihlašovatele jediný štítek tohoto pojmu                                             |
| Dluh                                         | Debt                        | zbývající částka (`amountOwed`) v pohledu organizátora                                                                                                   |
| Zbývá zaplatit                               | Left to pay                 | tatáž zbývající částka v pohledu přihlašovatele (aplikace, e-maily), místo štítku „K úhradě“ u aktuálního dluhu v e-mailech                              |
| Přeplatek                                    | Overpayment                 | viz Atributy a výpočty                                                                                                                                   |
| Platební údaje                               | Payment details             | QR kód, bankovní účet, variabilní symbol a částka k převodu; nadpis bloku v e-mailu a akce „Zobrazit platební údaje“. Slovem „Platba“ se nepojmenovávají |
| Nic k úhradě                                 | Nothing due                 | stav, kdy termín nemá co platit (`NOTHING_DUE`)                                                                                                          |
| Zaplaceno / Částečně zaplaceno / Nezaplaceno | Paid / Partly paid / Unpaid | stav platby termínu                                                                                                                                      |

## Class diagram

Celá business doména. Atributy s `/` jsou odvozené, třídy `<<plan>>` zatím nejsou v kódu, `<<abstrakce>>` nemá vlastní tabulku.

```mermaid
classDiagram
  direction TB

  class Organizace["Organizace"]
  Organizace : +název
  Organizace : +bankovní účet
  Organizace : /poplatek za účastníka

  class UzivatelskyUcet["Uživatelský účet"]
  <<abstract>> UzivatelskyUcet
  UzivatelskyUcet : +e-mail
  UzivatelskyUcet : +jméno
  UzivatelskyUcet : +typ účtu
  UzivatelskyUcet : +jazyk

  class Organizator["Organizátor"]
  class Prihlasovatel["Přihlašovatel"]
  Prihlasovatel : +musí nastavit heslo
  class SpravcePlatformy["Správce platformy"]

  class Akce["Akce"]
  Akce : +název
  Akce : +popis
  Akce : +místo konání
  Akce : +veřejný token odkazu
  Akce : +režim vyhodnocování

  class Termin["Termín"]
  Termin : +název
  Termin : +číslo v akci 1–999, neměnné
  Termin : +od
  Termin : +do
  Termin : +cena Kč
  Termin : +režim pokojů
  Termin : /kapacita žen
  Termin : /kapacita mužů
  Termin : /volná lůžka
  Termin : /obsazenost

  class Pokoj["Pokoj"]
  Pokoj : +název
  Pokoj : +kapacita alespoň 1 lůžko, bez horního limitu
  Pokoj : +pohlaví

  class FormularPrihlasky["Formulář přihlášky"]
  <<abstrakce>> FormularPrihlasky
  FormularPrihlasky : /nabízené termíny s cenami
  FormularPrihlasky : /cena přihlášky

  class Prihlaska["Přihláška"]
  Prihlaska : +číslo
  Prihlaska : /variabilní symbol souhrnu
  Prihlaska : +e-mail přihlašovatele
  Prihlaska : +souhlas
  Prihlaska : +čas přijetí na serveru

  class Ucastnik["Účastník"]
  Ucastnik : +jméno
  Ucastnik : +příjmení
  Ucastnik : +datum narození
  Ucastnik : +pohlaví

  class PrihlaskaVTerminu["Přihláška v termínu"]
  PrihlaskaVTerminu : +stav
  PrihlaskaVTerminu : +zmrazená cena
  PrihlaskaVTerminu : +čas vyhodnocení
  PrihlaskaVTerminu : /částka k úhradě
  PrihlaskaVTerminu : /dluh
  PrihlaskaVTerminu : /přeplatek
  PrihlaskaVTerminu : /variabilní symbol termínu

  class Platba["Platba"]
  Platba : +částka Kč
  Platba : +čas zápisu

  class Areal["Areál"]
  <<plan>> Areal

  class ClenTymu["Člen organizačního týmu"]
  <<plan>> ClenTymu
  class NakladovaKategorie["Nákladová kategorie"]
  class NakladovaPolozka["Nákladová položka"]
  <<plan>> NakladovaPolozka
  class Vydaj["Výdaj"]
  <<plan>> Vydaj
  class PrijmovaPolozka["Příjmová položka"]
  <<plan>> PrijmovaPolozka
  ClenTymu : +funkce

  class StavVTerminu["Stav v termínu"]
  <<enumeration>> StavVTerminu
  StavVTerminu : K vyhodnocení
  StavVTerminu : Náhradník – WAITLISTED
  StavVTerminu : Potvrzená s dluhem
  StavVTerminu : Potvrzená a zaplacená
  StavVTerminu : Zrušená
  StavVTerminu : Archivovaná

  class Pohlavi["Pohlaví"]
  <<enumeration>> Pohlavi
  Pohlavi : žena – FEMALE
  Pohlavi : muž – MALE

  UzivatelskyUcet <|-- Organizator
  UzivatelskyUcet <|-- Prihlasovatel
  UzivatelskyUcet <|-- SpravcePlatformy

  Organizace "1..*" -- "1..*" Organizator : členství
  Organizator "1" --> "0..*" Organizace : zakládá bez schvalování
  Organizace "1" *-- "0..*" Akce : pořádá
  Organizace "1" *-- "0..*" Areal : ukládá

  Akce "1" *-- "0..*" Termin
  Termin "1" *-- "0..*" Pokoj
  Akce "1" -- "1" FormularPrihlasky : odkaz na přihlášku
  Akce "1" *-- "0..*" ClenTymu
  Organizace "1" *-- "0..*" NakladovaKategorie
  NakladovaKategorie "1" -- "0..*" NakladovaPolozka
  Akce "1" *-- "0..*" NakladovaPolozka
  NakladovaPolozka "0..1" -- "0..*" Vydaj
  Akce "1" *-- "0..*" Vydaj
  Akce "1" *-- "0..*" PrijmovaPolozka
  Areal "0..1" ..> "0..*" Pokoj : šablona pokojů

  FormularPrihlasky ..> Prihlaska : odeslání vytvoří 1 za účastníka
  Akce "1" -- "0..*" Prihlaska
  Prihlasovatel "0..1" -- "0..*" Prihlaska : podává
  Prihlaska "1" *-- "1" Ucastnik : údaje o
  Prihlaska "1" *-- "1..*" PrihlaskaVTerminu
  Termin "1" -- "0..*" PrihlaskaVTerminu
  PrihlaskaVTerminu --> StavVTerminu
  PrihlaskaVTerminu "1" *-- "0..*" Platba
  Organizator "1" --> "0..*" Platba : zapisuje

  Pokoj --> Pohlavi
  Ucastnik --> Pohlavi
```

Přihláška v termínu je asociační třída mezi Přihláškou a Termínem: jedna instance na každý vybraný termín, vazba `Přihláška` × `Termín` je unikátní.

## Stavové diagramy

### Přihláška v termínu

Procesní a stavový diagram ručního i automatického vyhodnocování jsou v [docs/procesy](procesy/zpracovani-prihlasky/README.md). Ve slovníku se nekopírují.

### Uživatelský účet přihlašovatele

Účet vzniká odesláním první přihlášky na nový e-mail. Session je stav přístupu, ne stav osoby na akci, proto se jmenuje jinak než Zrušená.

```mermaid
stateDiagram-v2
  state "Bez hesla · musí nastavit heslo" as bezHesla
  state "Aktivní · heslo nastaveno" as aktivni

  [*] --> bezHesla : odeslání první přihlášky na nový e-mail
  bezHesla --> aktivni : vstup magic linkem a nastavení hesla min. 8 znaků
  aktivni --> aktivni : další přihláška na stejný e-mail se přiřadí k účtu

  state aktivni {
    state "Session aktivní" as session
    state "Bez session" as bezSession
    [*] --> session
    session --> bezSession : logout
    bezSession --> session : login heslem nebo magic linkem
  }
```

### Akce

Odkaz na přihlášku funguje, až má akce aspoň jeden termín a každý nezrušený termín má cenu a ubytování ([D-067](rozhodnuti/README.md#d-067), [D-052](rozhodnuti/README.md#d-052), [D-152](rozhodnuti/README.md#d-152)). Po nasazení [#248](https://github.com/applifting-vsecourse/team-1/issues/248) se přihlášky spouští ručně nebo v naplánovaný čas ([D-274](rozhodnuti/README.md#d-274), [D-279](rozhodnuti/README.md#d-279)); dosud se spouští samy ([D-067](rozhodnuti/README.md#d-067)). Naplánované otevření a uzavření přihlášek ([US-18](https://github.com/applifting-vsecourse/team-1/issues/18)) sem později přidá další stavy.

```mermaid
stateDiagram-v2
  state "Rozpracovaná" as rozpracovana
  state "Přihlašování funkční" as funkcni

  [*] --> rozpracovana : založení akce US-12
  rozpracovana --> funkcni : ≥ 1 termín, každý nezrušený s cenou a ubytováním
  funkcni --> rozpracovana : nezrušený termín bez ceny nebo ubytování, nebo zrušen poslední termín
```

## Kolize pojmů

Všechny kolize ve slovníku jsou rozhodnuté. Vědomě ponecháno:

- „Organiz…“ – Organizace × Organizátor × Člen organizačního týmu sdílejí kořen; rozlišují se celým názvem.
- „Cena přihlášky“ – počítá se na formuláři.

## Rozpory mezi zdroji

Tyto body nejsou jen jazykové – zdroje si odporují věcně:

- Pokoj bez pohlaví: pro US-14 potvrzeny oba režimy pokojů. `Term.roomMode` je `GENDERED` nebo `SHARED` ([D-062](rozhodnuti/README.md#d-062)); společné pokoje mají `Room.gender = null` a jednu společnou kapacitu.
- Název: Figma soubory a některé texty ještě nesou „kemp.io“, produkt je od 16. 10. Togena.
- URL: komentáře ve schématu uvádějí `/prihlaska/<publicToken>` a `/prihlaska/potvrzeni/<accessToken>`, routy jsou `/apply/$token` a `/apply/confirmation/$accessToken`.
- Přihlašovatel × `PARTICIPANT`: typ účtu se v byznysu i v PROJEKT.md jmenuje Přihlašovatel, v kódu `PARTICIPANT` (mapování v sekci Specializace). Rozhodnuto: kód se nepřejmenovává na `APPLICANT`, mapování zůstává tady a v sekci Specializace.

## Pravidla psaní

- Issues a dokumentace česky podle sloupce Pojem, kód podle sloupce V kódu – nic třetího.
- Nové pojmy se přidávají sem; PROJEKT.md §7 na slovník jen odkazuje.
- Story, která zavádí nový pojem, ho definuje v sekci Kontext jednou větou.
