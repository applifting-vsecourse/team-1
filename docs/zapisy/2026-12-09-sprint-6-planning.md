# Status s PO – plánování sprintu 6 (9. 12. 2026)

## Plán sprintu

> - Cílem závěrečného sprintu je dotáhnout stávající funkce do podoby prodejného produktu.
> - Monetizace má nejvyšší prioritu.
> - Následují technické dodělávky, další kolo UX auditu a vybraná vylepšení.
> - Zbytek se vezme podle kapacity.

> - Tomáš Kříž nepřidává nový modul.
> - Chce stávající funkce propojit a na závěrečné prezentaci ukázat jejich návaznost na Product Discovery a Lean Canvas z pohledu jednotlivých rolí v organizaci.
> - Ocenil dosavadní konzistenci aplikace a srozumitelnost dem.

### Monetizace

Orientační odhad z přípravy agendy podle doby dodání ekonomického modulu je 6–8 dní.

> - Cena za účastníka se odvíjí od zapnutých modulů.
> - Tým počítá jednoho fyzického účastníka na akci jednou, i při více termínech.
> - Jeden formulář může zahrnovat více účastníků.
> - Pravidelné předplatné tým v Product Discovery vyřadil kvůli nárazovému využívání platformy.

> - Tomáš považuje platbu za účastníka za schůdnou.
> - Chce, aby šlo část aplikace volně vyzkoušet.
> - Jednou z možností je první akce zdarma se všemi moduly.
> - Podoba zkoušky zůstává otevřená.

> - Tomáš souhlasí se čtyřmi moduly a doporučuje u každého stručně vysvětlit, co přináší.
> - Otevřená zůstává úroveň zapínání modulů.
> - Jedna organizace může pořádat akce s odlišnými potřebami.
> - Implementace vyžaduje technickou podporu pro zapínání a vypínání funkcí.

#### Základ

Přihlášky, vyhodnocení a náhradníci jsou hotové.

#### Platby

Ceny za termín, QR kódy, import výpisu a evidence plateb jsou hotové.

Zbývá doplnit upomínky na nedoplatky.

#### Ubytování v základu

Pokoje, lůžka a rozdělování účastníků jsou hotové. Vyhodnocení přihlášek využívá obsazenost lůžek pro výpočet kapacity.

> - Tomáš souhlasí se zařazením ubytování do základu.
> - Vidí v tom výhodu oproti přihlašovacím systémům, které ubytování nepokrývají.
> - Podpořil také kapacitu akce nezávislou na lůžkách, například pro jednodenní workshopy.
> - Její priorita se neurčila.

#### Dokumenty a logistika (doprava, kuchyň)

Doprava a stravování jsou součástí tohoto modulu. Zbývá nahrávání dokumentů od účastníků, kde lze využít stávající funkci pro nahrávání.

#### Ekonomika

Modul je funkční, zbývají drobná vylepšení.

> - Ekonomika díky většímu rozsahu funkcí může mít vyšší cenu než ostatní placené moduly.
> - Konkrétní ceny zůstávají otevřené.

### Technický základ

#### Opravy z code review

> - Příští týden proběhne další code review s cvičícími.
> - Z něj se očekávají další úkoly pro sprint.

#### Zálohování a obnova dat

> - Zálohování a obnova dat zůstávají v backlogu technického základu.

#### Monitoring a logování

> - Code review upozornilo na chybějící dohledatelnost toho, kdo citlivé zdravotní údaje zobrazil nebo zadal.
> - Tomáš navrhl dohledávat také změny a to, kdo je provedl.
> - Adam potvrdil, že se tomu tým bude věnovat v rámci stávajícího ticketu pro monitoring platformy a logování po organizacích.
> - S realizací pravděpodobně pomůže Honza jako tech lead.

#### Import z Google tabulek

> - Organizátor by vyplnil připravenou tabulku například údaji o pokojích v areálu.
> - Po importu by z ní vznikla šablona akce.
> - Návrh má nižší prioritu.

### UX audit v2

> - Složité operace rozdělit do více kroků, zejména tam, kde jsou dnes velká dialogová okna.
> - Přepsat strojově znějící texty do srozumitelného jazyka a méně důležité prvky skrýt nebo vypustit.

### Dodělávky a vylepšení

- Zapracovat zpětnou vazbu ze sprintu 5.
- Organizátorský tým — priorita 1.

- Komunita a komunikace. Viz [Komunita v Product Refinementu](2026-11-17-product-refinement-a-status-s-po.md#komunita).
- Ukládání šablon, například nastavení pokojů. Viz [Opakovatelnost v Product Refinementu](2026-11-17-product-refinement-a-status-s-po.md#opakovatelnost).

- Upomínky na nedoplatky — priorita 1.

> - Tomáš upozornil na rozsah sprintu.
> - Více organizátorských účtů v jedné organizaci považuje za nejdůležitější vylepšení pro platformu.
> - Pro jeho vlastní akce by největší hodnotu měly upomínky na nedoplatky.
> - Adam je předběžně vidí jako menší rozšíření plateb.

> - Komunita a šablony mají nižší prioritu.
> - Komunita může propojovat účastníky před akcí i po ní.
> - Šablony mají usnadnit opakování akcí ve stejném areálu bez nového nastavování pokojů.

## Otázky

Jaké údaje účastníci uvidí při vstupu do chatu nebo fóra a bude potřeba výslovný souhlas?

Dnes účastníci v přehledu spolubydlících vidí křestní jméno a první písmeno příjmení.

> - Tomáš doporučil zobrazovat údaje jen účastníkům stejné akce.
> - V chatu má být možné vystupovat pod zvolenou přezdívkou a skutečné jméno může účastník zobrazit volitelně.
> - Při vstupu má aplikace účastníka informovat, které údaje uvidí ostatní.

> - Adam tento přístup přijal.
> - Volba mezi fórem a chatem i to, zda vyžadovat a zaznamenávat výslovný souhlas, zůstaly otevřené.

## Statusy přes svátky

> - Sync příští týden zůstává a tým na něm ukáže, co dodal.
> - Předvánoční pravidelný status odpadá.
> - Další průběžné informace dostane Tomáš asynchronně formou krátkého videa a changelogu.
> - Podle potřeby je k dispozici i přes svátky.

## Tickety k založení

- Na stránce přihlášky doplnit funkční odkaz na veřejně dostupné zásady zpracování osobních údajů.

## Další kroky

- Adam připraví tickety a konkrétní plán sprintu 6.
- Adam rozpracuje zapínání modulů na úrovni organizace nebo jednotlivé akce, včetně dopadů na účtování a implementaci.
- Adam na příštím syncu ukáže dodané změny. Potom bude Tomášovi posílat krátké video a changelog.
- Adam zkontroluje Petrův PR k dopravě.
- Petr upraví ekonomiku pro druhý PR.
- Tým může před dokončením plánu podle kapacity začít na zbývajících ticketech ze sprintu 5, včetně odložených úprav s prioritou 3.
