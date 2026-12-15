# Code review 2 (15. 12. 2026)

## Shrnutí

Pro závěrečné hodnocení se počítá stav zaslaný e-mailem do konce neděle 3. 1. 2027. Hodnocení je plánované na 4. 1. a závěrečná prezentace na 5. 1. Cílem týmu je do odevzdání zapracovat připomínky z obou kol code review.

## Výsledky code review

- Backend dopadl podle očekávání týmu. Hlavním otevřeným bodem je struktura frontendu.
- Stránky zatím vracejí komponenty přímo. Navržený refaktor má rozdělit strukturu na root a feature root. Tým úpravu odložil při redesignu a plánuje ji stihnout do odevzdání.
- Matyas Mihalka potvrdil, že odložení refaktoru do odevzdání je v pořádku. Frontend plánuje posoudit stejným postupem jako v předchozím review.

## Proces pull requestů

- Změny kódu procházejí schválením druhým členem týmu. Výjimkou mohou být změny dokumentace.
- Tým posílá PR ke kontrole všem členům. Review si vezme ten, kdo má kapacitu.
- Automatizace doplňuje do PR screenshoty, popis funkce a checklist. Samostatný agent následně provádí automatické review.

## Práce s AI agenty

- Opakované úpravy návrhu přes konektor Figmy patřily k největším zdrojům spotřeby tokenů. Tým diskutoval o delegování dílčích úloh na úspornější modely.
- Vyučující chtějí pro příští ročník prověřit, která pravidla code review mají při vývoji s agenty největší přínos. Příklady z diskuse zahrnovaly používání `any` a míchání byznysové logiky v rozsáhlých souborech.

## Interní sync týmu

- Automatické zálohování je rozpracované v PR a potřebuje cílové úložiště. Supabase zazněl jako možnost. Monitoring a zálohování mohou být součástí závěrečné prezentace.
- Monetizační model je navržený a část funkcí už je nasazená. Ukázka je v prvních přibližně dvou minutách videa pro Tomáše v týmovém kanálu. Případná sleva při aktivaci všech modulů zůstává otevřená.

## Další kroky

- Jan Kudrlička a tým dokončí refaktor frontendu do odevzdání. Jan prověří rozpracovaný PR k zálohování a možnosti úložiště.
- Tým projde připomínky z obou kol code review a pošle výsledný stav e-mailem do konce 3. 1. 2027.
- Matyas Mihalka plánuje vyhodnotit frontend dosavadním postupem. V interním syncu zaznělo také prověření slevy při aktivaci všech modulů.
