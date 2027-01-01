# Kritéria pilotu

Cíle potvrdil a upravil PM 1. 1. 2027 po pilotu. Pilot sám se hodnotil podle původních, viz `out/tabulka.md`. Před dalším během přidejte do úlohy L2 přihlášku se dvěma termíny (zadání, `klic.md`, `reference.mjs`).

| #   | Hledisko        | Jak se měří                                                                                          | Cíl                                                                   | Kde                |
| --- | --------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------ |
| 1   | Dokončení       | cílový stav a odpovědi podle `klic.md`                                                               | 18 z 18 průchodů, 0 slepých uliček                                    | průchod            |
| 2   | Efektivita      | kroky (klik, pis, text, klavesa, soubor) ÷ kroky v `out/reference/kroky.json`                        | ≤ 1,2, nebo nejvýš 2 kroky navíc (P4 jen zaznamenat)                  | průchod            |
| 3   | Orientace       | obrazovky, které k odpovědi nepomohly; záznamy `mysl`                                                | 0 bloudění na úlohu, nejvýš 1 primární tlačítko                       | průchod, měření    |
| 4   | Srozumitelnost  | odpovědi na závěrečné otázky; věty proti pravidlům Copy v `DESIGN.md`; pojmy podle `docs/SLOVNIK.md` | všechny odpovědi správně; 0 zbytečných vět; 0 pojmů mimo slovník      | průchod, posouzení |
| 5   | Chyby a jistota | formulář s chybami, L2, odolnost v měření                                                            | hláška říká, co udělat; data zůstanou; u opravy je předem vidět dopad | vše                |
| 6   | Zpětná vazba    | po každém kliku viditelná změna; načítání, prázdný a chybový stav                                    | 100 %                                                                 | posouzení          |
| 7   | Konzistence     | stejná akce a stejný údaj na různých obrazovkách                                                     | 0 neodůvodněných odchylek                                             | posouzení          |
| 8   | Mobil           | vodorovný posun cs i en; velikost cílů                                                               | 0 px; 44 px (24 px je minimum WCAG 2.2 AA)                            | měření             |
| 9   | Přístupnost     | axe WCAG 2.2 A a AA; úloha P4                                                                        | 0 porušení; dokončeno a fokus je vždy vidět                           | měření, průchod    |
| 10  | Rychlost        | LCP / INP / CLS, běžná a zátěžová data                                                               | ≤ 2,5 s / ≤ 200 ms / ≤ 0,1                                            | měření             |

Hodnocení buňky úloha × hledisko: splněno / částečně / nesplněno / netýká se.

## Závažnost

- **Blokuje:** úloha nejde dokončit, nebo hrozí ztráta dat či peněz, případně špatně zapsaná platba.
- **Brzdí:** jde dokončit s omylem nebo oklikou, nebo je závěrečná odpověď chybná.
- **Drobnost:** neovlivní dokončení ani pochopení.

Nález z obou nezávislých běhů má přednost před nálezem z jednoho.

## Tvar nálezu (`out/nalezy.json`, pole objektů)

`id`, `uloha`, `obrazovka`, `displej`, `hledisko` (1–10), `zavaznost`, `co_se_deje`, `dukaz` (cesta ke snímku, řádek záznamu nebo číslo), `dopad`, `navrh`, `zdroj` (průchod / posouzení / měření), `overeno` (ano / ne / vyvráceno + důvod).
