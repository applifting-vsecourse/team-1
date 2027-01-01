# Pilot UX auditu: podání přihlášky a platby

Stav: pilot proběhl 31. 12. 2026 na 76379fcfd, PM 1. 1. 2027 rozhodl o nálezech i cílech (`out/rozhodnuti.md`). Nic v aplikaci se nemění, audit jen vytváří nálezy. Přehled a stav je v ticketu #1543.

## Výsledky

- `out/nalezy.json`: 19 nálezů s ověřením a konečnou závažností, `out/nalezy-posouzeni.json` je stav před ověřením.
- `out/tabulka.md`: úlohy × hlediska, splnění cílů a návrh jejich úprav.
- `out/demo/`: snímky dnes × návrh a stránka pro rozhodnutí PM (`index.html`, otevřít ze staženého repa).
- `out/overeni/`: snímek ověřovatele ke každému nálezu.
- `out/odpovedi/`, `out/pruchody/*/zaznam.jsonl`, `out/efektivita.json`: odpovědi, kroky a poměr k referenci u 18 průchodů.
- `out/mereni-*.json`: rychlost, obrazovky a odolnost.

Ve větvi chybí snímky z jednotlivých kroků (75 MB) a pracovní záznamy posuzovatele a ověřovatele. Odkazy na ně v nálezech a tabulce proto vedou do prázdna.

## Rozsah

| Úloha | Role a displej         | Co prověřuje                                           |
| ----- | ---------------------- | ------------------------------------------------------ |
| P1    | zájemce, 360 px        | běžná přihláška z odkazu, místo a platební údaje       |
| P2    | rodič, 360 px          | dvě děti, různé termíny, oprava před odesláním         |
| P3    | zájemce, 360 px        | 100 termínů, plný termín, náhradník                    |
| P4    | zájemce, desktop       | celá přihláška jen klávesnicí                          |
| L1    | organizátorka, desktop | kdo je po splatnosti a kolik dluží                     |
| L2    | organizátorka, desktop | zápis hotovosti a oprava chybné částky                 |
| L3    | organizátorka, desktop | výpis z banky, ruční přiřazení, nedoplatek a přeplatek |
| L4    | organizátor, desktop   | výzva dlužníkům u akce s 1 500 přihláškami             |
| L5    | organizátorka, 360 px  | rychlé ověření jedné platby                            |

Zpráva o výsledku nepokrývá: výběr akce v katalogu, Moje přihláška, e-maily, vratky a přeplatky.

## Opakování

Pilot běžel bez PR #1502 a ticketu #1481, jejich tlačítka jsou proto vedená jako známá věc (`zname.md`). Opakované měření pusťte až po jejich sloučení a po opravách přijatých nálezů.

## Návrat k práci

Soubory leží ve větvi `chore/ux-audit-pilot`, která se neslučuje do `main`. Do aktuálního `main` je dostanete z kořene repa (přepíše stejnojmenné soubory v `.local/ux-audit/pilot`):

    git fetch origin main chore/ux-audit-pilot
    git restore --source origin/chore/ux-audit-pilot --worktree -- .local/ux-audit/pilot

Musí běžet lokální Postgres projektu a být nainstalované závislosti (`pnpm install`). Logy, sestavení a snímky z měření vytvoří kroky 1–4. Nový běh přepíše výsledky v `out/`. Skripty byly ověřené na verzi z `out/verze.json`; když se obrazovky mezitím změnily, nejdřív opravte `reference.mjs` a `klic.md`.

Skripty, všechny příkazy `pruchod.mjs` i zadání agentů jsou pilotem vyzkoušené. Snímky N05 v `demo.mjs` pouštějte zvlášť po obnovení dat.

## Postup

Příkazy se spouštějí z této složky.

1. **Aplikace:** `node server.mjs --build` z aktuálního `main`. Verze se zapíše do `out/verze.json`. Vlastní databáze `togena_uxaudit`, porty 3290 a 4290, e-maily jen do konzole. Během auditu se nesestavuje znovu.
2. **Kontrola připravenosti:** `node reference.mjs`. Všech 9 úloh musí skončit „ok“. Porovnejte `out/reference/*.txt` s `klic.md` (dluhy po splatnosti se mění s datem sestavení).
3. **Čerstvá data:** zastavit server a spustit `node server.mjs` (vteřiny).
4. **Měření:** `node mereni.mjs`, samostatně, ať se nezkreslí rychlost.
5. **Průchod naslepo, běh a:** 9 agentů podle `role/pruvodce.md`, nejvýš 3 najednou. Pak krok 3 a **běh b** s 9 novými agenty.
6. **Odborné posouzení:** 1 agent podle `role/posuzovatel.md`.
7. **Ověření:** 1 nový agent podle `role/overovatel.md`. Do výsledku jde jen to, co zopakuje.
8. **Předání PM:** nejvýš 15 nálezů seřazených podle závažnosti, klikací demo „dnes × návrh“, tabulka úloh × hledisek a návrh úprav cílů. Tickety až po rozhodnutí PM.

## Pilot je úspěšný, když

- každá úloha má dva dokončené záznamy, nebo popsaný důvod selhání;
- ověřovatel potvrdí aspoň 70 % nálezů (jinak je zadání pro agenty příliš volné);
- PM označí aspoň polovinu nálezů za užitečné;
- u každého cíle s hvězdičkou je rozhodnuto: ponechat, upravit, vypustit.

Potom se rozhodne o zbylých osmi úkolech.

## Omezení

- Agent není člověk: čte strukturu stránky, takže najde i to, co člověk přehlédne. Dokončení úlohy je horní odhad.
- Rychlost se měří na lokálním počítači bez zpomalení sítě. Slouží k porovnání běhů a k zátěži, ne jako údaj z provozu.
- Agenti sdílejí disk s repem. To, že nečtou kód ani klíč, zajišťuje jen zadání; ověřovatel to kontroluje v záznamu.
