# Redesign Togeny ve Figmě: pravidla pro pokračování

Tento soubor popisuje, jak se obrazovky Togeny převádějí do nového vzhledu. Platí pro každého člověka i agenta, který na redesignu pokračuje, aby každá další obrazovka vypadala, jako by ji udělal stejný autor.

> **Rozsah.** Pro nové návrhy a implementaci používej [Design system v2](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15186-2) a konkrétní rámce v2 z podkladů issue. Původní soubor `P7CQo6rDSptsyLvCR55b8J` zachycuje předchozí iteraci. Vzhled komponent a obrazovek je ve stylu shadcn/ui (v kódu PR #112). Od 21. 10. 2026 mají primitivy DS / Primitives hodnoty barev ze souboru „Togena – Remake (Future Teal)“ `Oxlrm0tdW7aWH6C1rbP0fO` (téma Light / Dark); aliasy v DS / Semantic se nemění. Výjimky: primární barva je ztmavená z `#00bba7` na `#007f72` (hover `#006f63`, stisk `#005f55`), aby bílý text tlačítek měl kontrast aspoň 4,5 : 1; text odkazů a info stavů má tmavší `raw/teal-deep` `#006363` kvůli kontrastu a rámeček ovládacích prvků (`raw/control`) zůstal původní kvůli kontrastu 3 : 1.

## Co se mění a co zůstává

**Zůstává** (z původních hi-fi rámců):

- pořadí a hierarchie sekcí, veškerý český text doslova, všechny kreslené stavy,
- tokeny z kolekcí DS / Semantic (Light / Dark) a DS / Metrics (hodnoty barev viz Rozsah).

**Mění se:**

- písmo je všude Inter (DS / Display 60/64 Bold, H1 36/44 Bold, H2 24/32 Semi Bold, H3 18/26 Semi Bold, Lead 18/28),
- karty mají 1px hranu `color/border/strong` (ink), radius 12 (`radius/lg`), žádný stín a odsazení 24; nadpis karty je H3,
- kostra aplikace: sidebar bez rámečků u položek, bez horní lišty (od 28. 11. 2026, viz „Přihlášené části“), záhlaví stránky s nadpisem vlevo, hlavní akcí vpravo a oranžovým BrandDividerem pod nimi,
- tabulky z řádků mají šedé záhlaví sloupců a řádky oddělené hairline,
- stavové panely vypadají jako DS / Alert: podklad `status/*-bg`, rámeček v barvě tónu na 30 %, radius 12,
- dekorativní kompozice z loga zmizely (přihlášení, boční panel přihlášky); landing má od 25. 11. 2026 značkové ilustrace (viz Značka).

**Nesmí se:** vymýšlet text, popisky ani prvky, které původní rámec nemá; přidávat ilustrace (kromě značkových na veřejných stránkách a milnících, viz Značka), gradienty, glow nebo sekce na vyplnění místa.

## Rohy loga jako značka aktivního stavu

Dva oblouky z loga (DS / Graphic / Active corners `13134:19498`) označují **jednu aktivní věc** na obrazovce:

- **ano:** vybraná nebo aktuální karta akce (O01),
- **ne:** aktivní položka sidebaru a aktuální krok stepperu (od 27. 11. 2026 navigace A, viz níže), aktivní záložka sekce akce (od 28. 11. 2026 také navigace A, F5), řádky tabulek, stránkování, ovládací prvky, štítky, tlačítka, hover, prázdné stavy, dekorace, seznamy bez výběru (U01).

Oblouky loga uvnitř značkové ilustrace jsou kresba, ne marker, a jsou povolené. Když je otevřená konkrétní akce, položka „Akce“ v sidebaru zůstává aktivní (navigace A) a aktivní záložka sekce má také značku navigace A, bez rohů loga.

## Aktivní položka navigace a krok stepperu (navigace A, 2026-11-27)

Schválil uživatel 27. 11. 2026 ([porovnání](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27751-33229), specimen světlý / tmavý `27763:190215`; vzor GitHub Primer NavList, IBM Carbon). Kit: Togena / Navigation / Nav item `15219:4340` (Active `15219:4322`, ActiveFocus `15273:7540`), Stepper `15207:1976`.

- **Položka sidebaru:** neutrální plocha `color/nav/active` (`#e6eced`, tmavý `#22403f`), popisek Semi Bold a ikona v inkoustu, uvnitř levého okraje lišta 4 × 24 px `color/nav/indicator` (`#c4621f`, tmavý `#f5a05f`). Bez rohů loga, bez mintové a bez oranžové výplně. Hover `bg/subtle` na 60 % (slabší než aktivní), fokus teal obrys s odsazením. Funguje i ve sbaleném sidebaru (lišta je uvnitř položky).
- **Aktuální krok stepperu** (přihláška, registrace US-69): stejná šedá plocha, Semi Bold a podtržení 20 × 3 px `color/nav/indicator` (odspodu 4, zleva 12), bez rohů. Karta „Příprava přihlášky“ v přehledu akce (US-12, od 28. 11. 2026 F5) není stepper, ale seznam úkolů: aktuální krok má značku sidebaru, šedou plochu s lištou 4 × 24.
- **Aktivní záložka sekce akce** (od 28. 11. 2026, F5; kit Tab `15187:24`): stejná šedá plocha, Semi Bold a podtržení 20 × 3 px `color/nav/indicator` uprostřed, 2 px nad spodní hranou, bez rohů loga.
- V kódu: tokeny `--nav-active` a `--nav-indicator`, atom `SidebarLink`; pravidla v [`DESIGN.md`](../DESIGN.md) („Colour“).

**Animace:** rohy přijedou z odsazení 6 px a zároveň se objeví (180 ms, ease-out). Při `prefers-reduced-motion` se jen objeví. V kódu je to atom `ActiveCorners`, který se zobrazí uvnitř prvku s `data-status="active"`.

## Tokeny a styly ve Figmě

- Každý fill a stroke je navázaný na proměnnou z DS / Semantic. Paint vždy vytvoř s barvou získanou přes `variable.resolveForConsumer(node)`; s barvou `{0,0,0}` se náhled vykreslí černě.
- Průhlednost rámečku (30 %) nastav až na navázaném paintu: zkopíruj `node.strokes`, změň `opacity` a přiřaď zpět. Když se opacity nastaví na čerstvém paintu z `setBoundVariableForPaint`, Figma ji zahodí.
- Hrany a stíny (vzhled A „Inkoust a tvrdý stín“, DESIGN.md): karty, panely, pole a ovládací prvky mají 1px hranu `color/border/strong` (ink) a žádný měkký stín. Tvrdý stín bez rozmazání jen na zvednutém prvku při najetí (`offset/hard`, 3 px), na toastu a nálepce (`offset/sticker`, 4 px) a na dialogu (6 px). `shadows/surface` ani `shadows/popover` se už nepoužívají. Textové styly DS / *.
- Česká typografie: nezlomitelná mezera za jednopísmennými předložkami a spojkami.

## Vzory obrazovek

**Veřejné stránky:** hlavička přes celou šířku (fill surface, spodní hairline, logo, „Přihlásit se“, přepínač jazyka), obsah na `canvas`. Přihláška je sloupec 800 px, systémové stránky (přihlášení, 403, 404) vystředěný sloupec 440 px: dlaždice s ikonou, nadpis, popis a pod tím karta s vysvětlením a tlačítky přes celou šířku.

**Landing (Landing page / CZ, `22640:10977` / `22640:11536`):** hero vlevo text (Display, „bez zmatku“ v ink se zvýrazňovačem `color/brand/warm`), jedna věta, „Vytvořit akci“ (primary) a vedle „Najít akci →“ (secondary, stejná výška) s mikrotextem „Přihlásíte se bez registrace.“, vpravo ilustrace Tábor s čipem termínu a nálepkou; na mobilu tlačítka pod sebou přes celou šířku. Pak pás `bg/subtle` „Co v Togeně vyřídíte“ s širokou kartou „Potvrzení a náhradníky“ a třemi kartami s motivy, závěr se stejnými tlačítky a statickým Táborem, zápatí s horní hairline.

**Přihlášené části** (od 28. 11. 2026 stejný shell pro přihlašovatele F4 a organizátora F5, vzor Cal.com): **bez horní lišty**, stránka začíná nadpisem. Sidebar 240 px (`bg/subtle`, pravá hairline; aktivní položka viz „Aktivní položka navigace“) nese nahoře logo a vedle něj zvonek, pak navigaci oblasti (organizátor jen „Akce“, vytvoření akce je primární tlačítko stránky; přihlašovatel „Moje přihlášky“ a „Katalog akcí“) a dole účet (avatar, jméno, role; menu se otevírá nahoru). Obsah má odsazení 32 / 32 / 48 a mezery 24, na mobilu 16 / 16 / 32 a 16. Pod 768 px je hlavička 56 px s logem, zvonkem a avatarem; avatar otevírá menu účtu (identita, navigace oblasti, Nastavení účtu, Odhlásit se). Drawer ani tlačítko menu nejsou. Jazyk a vzhled jsou jen v Nastavení účtu. Záhlaví stránky: H1, vpravo jediná primární akce a pod nimi oranžový BrandDivider, bez pásu Slope a motivu.

**Detail akce (organizátor):** sekce akce (Přehled, Přihlášky, Kapacity, Platby, Ubytování, Nastavení) nejsou v sidebaru ani v draweru, ale v záložkách pod záhlavím akce (O / Event tabs) na všech šířkách. Záhlaví (od 28. 11. 2026 stejné na všech 11 sekcích, F5 `15398:536`): kulaté tlačítko zpět, H1 název a štítek stavu přihlášky v jednom řádku, meta „organizace · data“, oranžový BrandDivider a pod ním záložky. Pás Slope s motivem na stránkách akce není. Záložky jsou kit Tab `15187:24` (44 px); vybraná má značku navigace A (šedá plocha, Semi Bold, podtržení 20 × 3 px 2 px nad spodní hranou), **bez rohů loga** a bez mintové výplně. V sidebaru zůstává „Akce“ aktivní (navigace A: šedá plocha a oranžová lišta). Na mobilu (< 768 px) záložky nahrazuje sticky tlačítko pod hlavičkou s ikonou a názvem aktuální sekce a šipkou („Přehled“), které otevře menu se všemi sekcemi s ikonami; aktuální sekce má značku navigace A (lišta 4 × 24) místo fajfky (F5 `18359:20490`). Drobečková navigace na stránkách akce není, podstránky mají „← Zpět na …“ a nadpis H2.

**Obsah stránek:** jedna primární akce na pohled (vpravo v záhlaví sekce nebo karty), další akce Secondary / Quiet. Souhrny jako řada DS / Metric. Tabulky: záhlaví sloupců `bg/subtle` 40 px, řádky min. 56 px s hairline, částky vpravo, akce v řádku jako ikonová tlačítka (DS / Icon button: pencil, trash, ⋯ pro DropdownMenu, chevron pro detail). Filtry jsou toolbar nad tabulkou (hledání + Selecty). Potvrzení úspěchu je toast (Sonner, vpravo dole; na mobilu dole přes šířku), ne alert v obsahu; změněný řádek se zvýrazní `bg/selected`.

**Dialogy:** karta s ink hranou, radius 20 (`rounded-xl`) a tvrdým ink stínem 6 px, padding 24, desktop obvykle 520 px (na 360 px celá šířka s okrajem 16). Nadpis 24 px Bold v jednom řádku se zavíracím křížkem (44 px), pod ním popis; souhrn v boxu `bg/subtle`, výsledek („Po uložení …“) oddělený hairline. Patička: dvě stejně široká tlačítka (Figma 48 px, v aplikaci 44 px: `Button size="lg"`, DESIGN.md „Forms“), Secondary (Zrušit) vlevo a Primary / Destructive vpravo; na 360 px pod sebou, hlavní akce nahoře. Destruktivní akce uvnitř editačního dialogu (Zrušit termín, Smazat pokoj) je červený Quiet vlevo. Ve Figmě se kreslí nad ztmavenou stránkou, ze které se otevírají.

Příklady z nástěnky akce v Design system v2

- **Upravit příspěvek** má předvyplněný nadpis a text, „Vybrat všechny termíny“, rolovací seznam termínů a tlačítka Zrušit a Uložit. [Desktop](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27824-66319) · [Mobil 360 px](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27824-66514)
- **Smazat příspěvek?** vysvětluje, komu příspěvek zmizí, a nabízí tlačítka Zrušit a Smazat. [Desktop](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27824-66692) · [Mobil 360 px](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27824-66764)

## Umístění sekcí na plátně

Sekce daleko od počátku plátna (0, 0) rozbíjí navigaci: po otevření odkazu na rámec pohled při posunu nebo zoomu odskočí jinam. Stalo se to u #1206 a #1207 na Y kolem 500 000 a u #186 na Y = 689 000; přesun k počátku pomohl.

- **Nová sekce** patří do 100 000 px od počátku na ose X i Y (opatrná hranice, přesný limit Figmy neznáme). Polohu počítej ze sekcí na téže stránce: vedle nich nebo pod ně s mezerou aspoň 2 000 px. Neodvozuj ji z čísla ticketu ani z pořadí návrhu.
- **Stránka je plná?** Založ novou a začni u počátku.
- **Vzdálenou sekci přesuň celou** v rámci její stránky: změň jen její X / Y, nic nekopíruj ani nevytvářej znovu. ID rámců zůstanou stejná a odkazy v ticketech a PR fungují dál.
- **Před předáním odkazů** přečti X / Y a velikost sekce a ověř, že je v limitu a s ničím se nepřekrývá.

## Postup práce

1. Načti aktuální rámec v2 z podkladů issue (u staršího `// Figma:` odkazu nejdřív ověř soubor a cílový rámec) a jeho texty read-only skriptem.
2. Uprav ho podle vzorů výše; kostru aplikace a veřejnou hlavičku přebírej z hotových obrazovek (O01, V07).
3. Zkontroluj screenshot: oříznuté texty, stíny, zalomení nadpisů.
4. Ukaž dávku tech leadovi a vyjmenuj odchylky. Kód měň až po schválení.

Plugin API: `skillNames: "figma-use,figma-generate-design"`, jedna stránka na volání, fonty Inter „Regular / Medium / Semi Bold / Bold“ načíst před úpravou textu, `resize()` před nastavením `HUG` / `FILL`. Verzi souboru ukládej ručně (File → Save to version history), plugin to neumí.

## Stav (2026-10-21)

Hotové jsou všechny obrazovky na stránkách HF / 01–06 kromě e-mailů S17: komponenty, landing V08 / M07, systémové stránky S01–S16, přihláška V02–V07h a M02–M06, organizátor O01–O34, účastník U01 / U04 / U13 a dialogy X16–X23. Účastnické přihlášení odpovídá magic linku: S10 (+ S10a odesláno, S10b chyba), S15 neplatný odkaz, nová S18 vstup odkazem, S09 bez jednorázového hesla, e-maily S17 a potvrzení V04 / M06 s odkazem. Logo je všude „togena“ malými písmeny. Přibyly komponenty DS / Theme switcher, DS / Icon / menu a sun; přepínač jazyka a motivu je ve všech hlavičkách a horních lištách.

**21. 10.:**

- Barvy: DS / Primitives mají hodnoty z tématu Togena Remake (Light / Dark) s výjimkami popsanými v Rozsahu; primární barva je `#007f72`. V kódu #130 a #131.
- U01 Přihlášky: karty přihlášek podle karty akce z O01, stavy termínů jako DS / Badge (Success, Waitlist), bez rohů loga (seznam bez výběru).
- Termíny všude s rokem a pod datem s názvem termínu (U01, U04, komponenty DS / Term option a DS / Event term row v přihlášce V02–V07h a M02–M06).
- Účastník se dozví, že je náhradník (pořadí se nesděluje): termín ve stavu náhradník má neutrální štítek „Náhradník“, potvrzený „Potvrzeno“ (i v DS / Registration term status na V04 / V06 / M06). U přihlášky je štítek stavu platby: Nezaplaceno, Částečně zaplaceno (Warning), Zaplaceno (Success), Přeplatek (Info). Mobilní U01 a U04 (360 px, stavy částečně zaplaceno / zaplaceno / přeplatek) jsou ve stejném vzhledu jako desktop.
- U04 Moje přihláška: odkaz „← Všechny přihlášky“ je DS / Button Quiet bez levého odsazení, zarovnaný pod nadpisem; termíny jsou řádky oddělené hairline se štítkem stavu a částkou; platba má nadpis H2, tři DS / Metric bez pomocného řádku a samostatnou kartu „Údaje pro doplatek“ s řádky popisek–hodnota (popisky bez dvojtečky).

**Známé odchylky v kódu:**

- Odkaz „Podpora Togeny“ v sidebaru chybí, dokud neexistuje kanál podpory.
- Text „Otevřít navigaci“ u tlačítka menu je jen pro čtečky, ve Figmě je to název vrstvy.
- U04: karta „Údaje přihlášky“ (jméno, narození, zákonný zástupce) chybí, API tyto údaje nevrací; poznámka o placení potvrzeného termínu je pod termíny.
- Hover primárního tlačítka je v kódu `bg-primary/90`, ve Figmě `raw/teal-hover` `#006f63`.

## Stav (2026-10-23)

Oprava obrazovek z posledních US podle původních návrhů O01 / U01 / U04 a nová navigace (čeká na schválení, kód zatím beze změny). Původní podoba je na stránce **ARCHIV / Před úpravou 23. 10.** Rámce jsou přestavěné na místě, ID uzlů v `// Figma:` komentářích platí dál.

- Nové komponenty v sekci „DS / Doplnění 23. 10.“ na DS / 02: ikony (more-horizontal, pencil, trash, copy, link, arrow-left, globe, moon, monitor, external-link, circle-check, circle, chevron-right, filter, eye, ban, banknote, gauge), DS / Icon button, DS / Toggle item, DS / App sidebar, DS / App top bar, DS / Mobile top bar, DS / Mobile drawer, O / Event tabs.
- Organizátor desktop: O02 / O02a (seznam akcí jako tabulka s toolbarem, toast po založení), O03a (formulář 784 px, Název první, Organizace + Typ vedle sebe, patička Zrušit / Založit akci), O04 rodina, O05 rodina (25 rámců), O08 Kapacity, O09, O12 Platby, O18 / O18a / O18b Ubytování, O24 Nastavení (Termíny první, patička Zrušit akci | Náhled přihlášky | Uložit nastavení), O34a–O34o detail platby.
- Dialogy X16–X24c nad ztmavenou stránkou O24 / O18a.
- Mobil: M08 / M09 s novou horní lištou a drawerem, nové M10 Přehled akce, M11 drawer v detailu akce, M12 Přihlášky akce, M13 Detail platby; U01 / U04 360 px s DS / Mobile top bar.

## Stav (2026-10-25)

Návrh N1–N9 schválil tech lead; je na stránce **HF / 07 Návrh 25. 10.** (uzel `14178:1377`) a v kódu je hotový. Má přednost před odstavci výše, kde si odporují.

- **Dashboard zrušen.** Organizátor po přihlášení přistane na Akcích; sidebar má Akce a Organizace. Panel „Co vyžaduje pozornost“ se nad seznam akcí doplní, až budou data z US-29 / US-52 (N1).
- **Účet dole v sidebaru** (vzor ChatGPT / shadcn NavUser): avatar s iniciálami, jméno, e-mail, ikona ⇅. Klik otevře menu nad sebou (Nastavení účtu, Odhlásit se; „Podpora Togeny“ až bude kanál podpory). Stejný blok je dole v mobilním draweru a z horní lišty účet zmizel (N2, N7).
- **Horní lišta:** desktop role vlevo, jazyk a vzhled vpravo; mobil (56 px) menu, logo, jazyk a vzhled. Volby jazyka a vzhledu už nejsou v draweru (N6).
- **Mobilní detail akce:** místo posuvných záložek jedno tlačítko s názvem aktuální sekce a šipkou, menu se všemi sekcemi s ikonami a zaškrtnutou aktivní (N8, N9). Desktop zůstává se záložkami.
- **Kapacity:** seznam všech termínů (N4) s Progress pro ženy a muže (u společných pokojů jeden sloupec), celý řádek vede na detail termínu (`?termId=`); detail (N3) má karty s čísly „x / y“, Progress a šipkou, karta vede na filtrované přihlášky. Žádná podtržená čísla ani procenta textem.
- **Co chybí ke zpřístupnění:** kroužkový checklist bez „1 / “, počítadlo „0 ze 2 hotovo“ (N5 = O04a).

## Úprava mobilního přehledu (#176, 2026-10-28)

- Přepínač sekcí zobrazuje pouze aktuální sekci a šipku; údaj o pořadí („1 z 5“) se odstraňuje. Nabídka dál obsahuje všechny sekce a označuje aktivní položku.
- Kopírování odkazu je pouze v kartě pro sdílení; duplicitní tlačítko vedle nadpisu přehledu se odstraňuje na všech šířkách. Nadpis a popis mají dostupnou šířku. U nepřipravené akce zůstává checklist bez kopírování.
- Návrh změny je odsouhlasený v #176. Ve Figmě je upravený N / Event section switcher (`14179:986`); změnu převzaly instance N8 / N9 a oba náhledy byly vizuálně zkontrolované. Tato úprava má pro implementaci přednost před starším zobrazením pořadí.

## Značka (2026-11-25)

Brand základ schválil uživatel 25. 11. 2026 (Komponenty, sekce `27355:3504`; Motion `27361:3600`). V kódu: tokeny v `global.css`, ilustrace v `apps/frontend/src/assets/illustrations`, atom `Sticker`, pravidla v [`DESIGN.md`](../DESIGN.md) („Brand layer and motion“).

- **Teplá oranžová** `color/brand/warm` (`#f08a3c`, tmavý `#f5a05f`) je jen výplň s inkoustovým obsahem. Od 27. 11. 2026 platí **systém B** ([porovnání](https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27699-32354)): teal = akce, oranžová = „tady jsi / tohle je tvoje“ — vybraný pilulkový tab a segment (s inkoustovou hranou), lišta a podtržení navigace A, avatar, počet nepřečtených, puntík loga, `BrandDivider`, Cenovka (`27719:4276`), pruh Datovky (`27719:4271`), 4px „Pruh úkolu“ bílé karty, ilustrace, zvýrazňovač v nadpisu a plocha nálepky. Nikdy text, tlačítko, odkaz, fokus ani nositel stavu; s tealem se nedotýká. Světlá broskvová `brand-warm-subtle` není plocha panelu, jen hover outline a secondary ovládacích prvků. Statická značka (štítek, počet, cenovka, avatar) nemá inkoustovou hranu, aby nevypadala jako tlačítko.
- **Logo a favicon** (`27714:4261`, `27720:4269`): puntík vždy oranžový, tloušťka „Výrazně tučné“ (oblouk 3,4, puntík r 3,84 ve 40jednotkovém boxu); favicon bez dlaždice, průhledný, s tmavou variantou; ikony aplikace na bílé dlaždici se značkou na 75 %.
- **Ilustrace** (Togena / Brand / Illustration, 12 motivů) jsou jen z výplní a geometrie loga, s jednou zemní linkou; patří na veřejné stránky a milníky, ne na pracovní obrazovky organizátora.
- **Nálepka** (Togena / Brand / Sticker): bílý okraj 4 px, tvrdý stín 3 / 4 px, −2° v aplikaci, −8° jen v ilustraci landingu.
- **Pohyb:** tokeny `--ease-*` a `--duration-*`; M31 (oblouky se složí) jednou na landingu, M32 (nálepka se přilepí) jednou u milníku. Při omezeném pohybu rovnou konečný stav.
