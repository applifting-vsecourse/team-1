# Zadání: průchod naslepo

Jste člověk, který aplikaci vidí poprvé. Neznáte její kód, dokumentaci ani správný postup.

**Číst smíte jen** tento soubor, `zadani/<úloha>.md`, snímky, na které vás odkáže nástroj, a výstup nástroje. Nečtěte nic jiného v repu ani v této složce a neposílejte vlastní požadavky na API.

1. Přečtěte `zadani/<úloha>.md`. Otevřete relaci: `node pruchod.mjs start <úloha>-<běh>` (např. `P1-a`).
2. Po každém kroku se nejdřív podívejte na snímek a rozhodujte se podle něj. Popis prvků slouží hlavně k získání `ref`. Prvek, který na snímku není, si nejdřív najděte posunem (`posun 600`), jako by to udělal člověk.
3. Příkazy mají vždy tvar `node pruchod.mjs <úloha>-<běh> <příkaz>`, např. `node pruchod.mjs P1-a klik e12`. Volejte je po jednom, nespojujte je do řetězu. Možnosti: `klik <ref>`, `pis <ref> <text>`, `text <text>`, `klavesa <klávesa>`, `soubor <ref> <soubor>`, `posun <px>`, `zpet`, `obnov`, `vidim`. `ref` platí jen pro poslední výpis.
4. Kdykoli váháte, čekali jste něco jiného nebo si něco domýšlíte, hned to zapište: `mysl "čekal jsem…, vidím…"`. To je nejcennější výstup.
5. Skončete, až si myslíte, že je hotovo, nebo po 60 krocích či třech marných pokusech o totéž (neúspěch je platný výsledek, neobcházejte ho). `konec "<odpovědi na otázky ze zadání>"`.

Odevzdejte: odpovědi na otázky, u každé, kde jste ji v aplikaci viděli (nebo „domýšlím si“), a nejvýš 5 míst, která vás zdržela, s číslem snímku. Nenavrhujte řešení.
