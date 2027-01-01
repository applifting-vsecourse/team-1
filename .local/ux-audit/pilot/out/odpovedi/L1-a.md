**L1, běh a (relace L1-a): úloha splněna.**

| Jméno            | Dluží                                                  | Splatnost    | Po splatnosti od |
| ---------------- | ------------------------------------------------------ | ------------ | ---------------- |
| Tadeáš Táborník  | 8 000 Kč (3 800 Kč za 1. týden + 4 200 Kč za 2. týden) | 17. 11. 2026 | 18. 11. 2026     |
| Cyrila Cedulková | 3 800 Kč                                               | 28. 11. 2026 | 29. 11. 2026     |
| Ferdinand Fotr   | 3 800 Kč                                               | 1. 12. 2026  | 2. 12. 2026      |
| **Celkem**       | **15 600 Kč**                                          |              |                  |

**Kde jsem to viděl:**

- **Jména a částky po termínech:** Platby → „Po lhůtě“ → „Zobrazit v tabulce“ (snímek 005 a jeho výpis; Cyrila a Ferdinand jsou pod okrajem snímku, četl jsem je z výpisu).
- **Částka za Tadeáše:** 8 000 Kč jsem sečetl sám ze dvou řádků, aplikace ji v tom seznamu neukazuje.
- **Celkem:** dlaždice na Přehledu (snímek 002) a v Platbách (snímky 004 a 005).
- **Splatnost:** sloupec „Splatnost“ na snímku 005.
- **„Po splatnosti od“:** domýšlím si, že je to den po splatnosti. Aplikace ukazuje jen datum splatnosti a štítek „Po lhůtě“.

**Co mě zdrželo:**

1. **Snímek 003:** kliknutí na „Účastníci s dluhem: 3“ vedlo na Přihlášky, kde jsou jen jména a „Nezaplaceno“, bez částek a data splatnosti. Musel jsem přejít do Plateb.
2. **Snímek 005:** Tadeáš je na dvou řádcích bez součtu za osobu.
3. **Snímky 004 a 005:** vedle sebe stojí „3 účastníci s dluhem“ a „4 přihlášky v termínu“, takže je potřeba si domyslet, že jeden člověk je tam dvakrát.
4. **Snímek 005:** není vidět, od kdy je kdo po splatnosti ani kolik dní.

Relace je ukončená příkazem `konec`. Snímky jsou v `out/pruchody/L1-a/`.

Poznámka k nástroji: příkazy po `start` potřebují jméno relace jako první argument (`node pruchod.mjs L1-a klik e110`), průvodce to tak neuvádí. První pokus bez něj skončil chybou a v aplikaci nic neprovedl.
