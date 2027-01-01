**L4-a: splněno, výzva odeslána.** Relace je ukončena příkazem `konec`.

**Odpovědi**

1. **Komu a kolik:** 5 lidem (v aplikaci „5 přihlášek v termínu“): Jan Novák, Tomáš Čermáková, Ondřej Novák, Tomáš Němec, Ludmila Procházková. Všichni jsou z termínu 1.–7. 3. 2026. Dohromady dluží **7 500 Kč** (po 1 500 Kč).
   - Viděno v Platbách na kartě „Po lhůtě“ (004), v dialogu výzvy (008) a v hlášce po odeslání (009).
   - Po obnovení je u řádků „Výzva k zaplacení: Odeslána 31. 12. 2026“ (010).
   - Že „nezaplatili včas“ znamená filtr „Po lhůtě“, si **domýšlím**. Dialog k tomu říká, že výzvu lze poslat jen u dluhu po splatnosti (007).
2. **Jak poznám, kdo nereagoval:**
   - V Platbách ukazuje karta „Po odeslané výzvě“, kolik přihlášek po výzvě stále dluží a kolik (009, 010).
   - Stejný přehled dá filtr „Výzva k zaplacení“ → „Výzva odeslána, dluh trvá“ (011, jen jsem viděl možnost, nevybral ji).
   - Lhůtu, do kdy mají na výzvu reagovat, jsem v aplikaci neviděl.

**Co mě zdrželo nebo zmátlo**

1. Akce je v seznamu označená „Zdarma“, a přitom má dluhy 4,87 mil. Kč. Nebylo jasné, jestli jde o správnou akci a jestli se v ní vůbec platí (002).
2. „Dluhy celé akce“ jsou 4 871 054 Kč (534 účastníků), ale „Po lhůtě“ jen 7 500 Kč (5 přihlášek). Musel jsem si domyslet, koho mám upomínat (004).
3. Hláška po odeslání říkala „Výzva k zaplacení odeslána“, ale u řádků stálo „Čeká na odeslání“. Až po obnovení stránky se změnilo na „Odeslána“ (009, 010).
4. Zadání mluví o lidech, aplikace počítá „přihlášky v termínu“, a v souhrnu dluhů navíc „účastníky“ (004, 008).
5. Dlouhý název akce zabírá většinu první obrazovky v Platbách, takže seznam dlužníků začíná až úplně dole (004).

Snímky: `out/pruchody/L4-a/`

Kód, dokumentaci, klíč ani referenční výstupy jsem nečetl. Filtr z bodu 2 jsem nevyzkoušel a doručení e-mailů jsem neověřil jinak než ze stavu v aplikaci.
