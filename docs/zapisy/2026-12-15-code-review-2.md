# Code review 2 (15. 12. 2026)

## Shrnutí

Pro závěrečné hodnocení se počítá stav větve `main` ke konci neděle 3. 1. 2027. Do stejného termínu tým pošle výsledek e-mailem. Hodnocení proběhne 4. 1. a závěrečná prezentace 5. 1.

## Výsledky code review

- Backend dopadl podle očekávání týmu. Hlavním otevřeným bodem je struktura frontendu.
- Stránky zatím vracejí komponenty přímo. Navržený refaktor má rozdělit strukturu na root a feature root. Tým úpravu odložil kvůli redesignu a tempu okolo 20 PR za sprint. Do odevzdání plánuje dokončit monetizaci a refaktor.
- Matyas Mihalka potvrdil, že odložení refaktoru do odevzdání je v pořádku. Frontend plánuje posoudit stejným postupem jako v předchozím review a případně se podívat i na celkový vzhled.

## Proces pull requestů

- Změny kódu procházejí schválením druhým členem týmu. Výjimkou mohou být změny dokumentace.
- Tým posílá PR ke kontrole všem členům. Review si vezme ten, kdo má kapacitu.
- Automatizace doplňuje do PR screenshoty, popis funkce a checklist. Samostatný agent následně provádí automatické review.

## Interní sync týmu

- Automatické zálohování je rozpracované v PR a potřebuje cílové úložiště. Jan Kudrlička chce zálohování dokončit. Supabase zazněl jako možnost. Monitoring a zálohování mohou být součástí závěrečné prezentace.
- Monetizační model je navržený a část funkcí už je nasazená. Ukázka je v prvních přibližně dvou minutách videa pro Tomáše v týmovém kanálu. Tým se drží dohodnutého modelu, pokud Tomáš nenavrhne změnu.

## Další kroky

- Jan Kudrlička zrefaktoruje strukturu frontendu do odevzdání.
- Jan zkontroluje rozpracovaný PR k zálohování a prověří možnosti cílového úložiště.
- Tým do termínu odevzdání ideálně zapracuje všechny připomínky z obou kol code review a pošle výsledek e-mailem.
