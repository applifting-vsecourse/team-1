**L2, běh a (relace L2-a): úkol dokončen a relace ukončena příkazem `konec`.**

**Postup:** Akce → Tábor Pod Hájem 2027 → Platby → hledání „Dobrodružná“ → „Zapsat platbu“ (předvolený doplatek 2 100 Kč) → detail přihlášky → Historie plateb → „Upravit“ u zápisu z 23:01 → 1 000 Kč → „Uložit opravu“.

**Kolik teď Dominika dluží?**
1 100 Kč (k úhradě 4 200 Kč, zaplaceno 3 100 Kč). Viděno na detailu přihlášky: „Platby → Celá přihláška“, karta 2. týdne a řádek termínu („Potvrzená s dluhem“, splatnost 10. 1. 2027). Snímek 011.

**Je záznam správně a podle čeho?**
Ano. Viděla jsem to v aplikaci:

- V „Historii plateb“ je zápis 2 100 Kč z 23:01 zašedlý s popiskem „Opraveno · původní zápis“.
- Pod ním je nový zápis „1 000 Kč · Oprava“.
- Zobrazila se hláška „Oprava je uložená“.
- Součty sedí: předchozích 2 100 + 1 000 = 3 100 Kč (snímek 011).

Domýšlím si:

- Druhý zápis 2 100 Kč z 22:56 je dřívější skutečná platba. Před mým zápisem stálo „Dosud zaplaceno: 2 100 Kč“ (snímek 005).
- Že šlo o hotovost, se nikde nezaznamenalo. Pole pro způsob platby, datum ani poznámku jsem neviděla.

**Místa, která mě zdržela**

1. **Snímek 005:** dialog „Zapsat platbu“, otevřený z řádku 2. týdne, má jako termín předvolenou „Celá přihláška (souhrn)“. Nebylo jasné, jestli mám vybrat týden.
2. **Snímek 005:** nenašla jsem, kam zapsat, že peníze přišly v hotovosti.
3. **Snímky 007–008:** v historii byly dva stejně vypadající zápisy „Platba · 2 100 Kč“ se stejným termínem a autorkou. Ten svůj jsem poznala jen podle času.
4. **Snímky 006–007:** po zápisu je u řádku jen „Zaplaceno“ a tlačítko pro platbu zmizelo. Opravu jsem hledala proklikem přes jméno na detail a posunem až dolů k historii.
5. **Snímek 009:** dialog „Upravit platbu“ má opět termín „Celá přihláška (souhrn)“, přestože zápis je v historii veden u 2. týdne.

Snímky jsou v `out/pruchody/L2-a/`.

Nic dalšího jsem nečetla ani nespouštěla. V datech zůstal zapsaný a opravený doplatek, takže další běh L2 na stejných datech už nezačne s dluhem 2 100 Kč.
