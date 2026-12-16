# Status s PO (16. 12. 2026)

## Feedback od Tomáše

> Ahoj, diky za ukázku. Ekonomicky modul, upomínky i formulare ok. U monetizace bude potřeba dotáhnout cele flow - zapracovat info o cenách do landing page + ukazat u organizátora jakym zpusobem budou resene platby poplatku - predpokladam, ze to bude bud po dokonceni akce nebo mesicne podle toho kolik se na všechny akce organizátora v tom mesici prihlasilo lidi.
>
> Zaroven bych chtěl videt nejakou motivaci k tomu, aby organizator presel z free verze na placenou - tzn bud v menu nechat zamknute moduly a přesměrovat na dokup nebo nejak jinak navest organizatora k placeni.

## Monetizace

- Na vstupní stránce je nový [ceník](https://team-1.vsepractical.applifting.dev/pricing). Zvýrazňuje variantu se všemi moduly, vysvětluje funkce jednotlivých modulů, za co se platí, a proč Togena nenabízí měsíční předplatné.
  - Tomáš doporučil hned v ceníku zviditelnit možnost vyzkoušení zdarma, například první akci, aby z něj nevznikal dojem, že každý musí zaplatit 80 Kč.
- Vypnuté moduly se dnes zapínají v nastavení. Adam promyslí, jak je nabídnout přímo na relevantních místech v aplikaci. Tomáš doporučil decentní nabídku bez opakovaných bannerů. Adam upozornil, že požadavek na platbu nemá uživateli zabránit v uložení rozpracované práce.
- Na posouzení slevy při zapnutí všech modulů už existuje ticket. Adam ověří, zda dává ekonomický smysl.

### Platby poplatků

- Představený návrh počítá s vyúčtováním po skončení akce. Organizátor by v aplikaci viděl dlužnou částku a období, mohl si stáhnout fakturu v PDF a zaplatit převodem přes stávající QR kód. V nastavení by měl přehled uhrazených a dlužných poplatků. Fakturace je ve fázi návrhu.
- Tomáš upozornil na dlouhé akce, u nichž se přihlášky sbírají měsíce před konáním. Jednorázové vyúčtování může znamenat vysokou platbu najednou a organizátor může účet zrušit ještě před vyúčtováním. Adam zváží průběžné účtování podle přihlášek za jednotlivé měsíce a jeho dopad na složitost implementace.

## Ubytování

- Předvedené ubytování podle Tomáše funkčně pokrývá potřeby jeho akcí. Pro delší seznamy navrhl zpřehlednit označení zámků a zobrazení poznámek, například pomocí ikon.

### Zamykání účastníků

- Při novém automatickém návrhu rozdělení zůstanou na místě zamčení účastníci i osazenstvo zamčených pokojů. V ukázce tak tři pravidelní spolubydlící zůstali pohromadě.

### Tvorba individuálního pokoje

- Organizátor může vytvořit individuální pokoj mimo pravidla obsazování podle pohlaví, například pro rodinu bývalých členů, a následně ho celý zamknout.

### Pohled na individuální požadavky

- Přehled individuálních požadavků nově zobrazuje konkrétní požadavek, přidělený pokoj a spolubydlící. Organizátor si může výsledek ověřit také v pohledu podle pokojů.

## UX

- Potvrzený účastník otevře doplnění údajů tlačítkem „Zařídit“ v checklistu „Co zbývá zařídit“. Formulář je rozdělený do kroků. Nejdřív se ptá na zdravotní omezení. Pole pro popis zobrazí jen po odpovědi „ano“.

## Závěrečné demo a další komunikace

- Prioritou před lednovou prezentací zůstává dokončení monetizace. Zbytek systému je podle Tomáše funkčně dostatečný. Demo má srozumitelně ukázat celý průchod systémem, včetně vyzkoušení základu a nabídky placených modulů.
- Pravidelný status 23. prosince odpadá. Adam bude podle potřeby posílat aktualizace asynchronně, přednostně krátkým videem. Tomáš se pokusí reagovat, pokud dostane dotaz nebo video.
