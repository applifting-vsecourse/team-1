Closes #

## Co se mění

<!-- 1–3 věty. Název PR = název story, např. „US-23 Přihláška přes odkaz“. -->

## Jak ověřit

<!-- Kroky pro reviewera / product managera: kam kliknout, s jakým seed účtem, co má být vidět. -->

## Design

<!-- Mění-li se, co uživatel vidí: odkazy na rámce ve Figmě (Design system v2) z „Podklady“ v issue — desktop a 360 px, každý dotčený stav. Bez rámce jeden řádek proč. -->

| Stav | Figma desktop | Figma 360 px |
| ---- | ------------- | ------------ |
|      |               |              |

## Screenshoty

<!-- Mění-li se, co uživatel vidí: desktop a 360 px, u vizuální opravy před/po (postup ve skillu `pr-finish`, krok 3). Jinak jeden řádek, proč tu žádné nejsou. -->

## Checklist

- [ ] Jeden PR na story (BE + FE + testy); je-li větší než cca 400 řádků kódu / 20 souborů, je níže napsáno proč
- [ ] Akceptační kritéria story jsou splněná a odškrtnutá v issue (nebo je níže napsané, co chybí a proč)
- [ ] Story dokončuje cestu z [docs/E2E.md](../docs/E2E.md)? Pak je v PR E2E test, jinak je napsáno „žádná cesta z E2E.md se nemění“
- [ ] Nejasnosti k byznys pravidlům jsou napsané níže a Adam je označený v komentáři k PR (nebo žádné nejsou)
- [ ] Logika má testy, `pnpm check-all` je zelený
- [ ] Na nálezy z posledního AI review je v PR odpověď (`opraveno v <commit>`, nebo `neopravuji — <důvod>`)
- [ ] Mění-li se UI: v „Design“ jsou odkazy na rámce ve Figmě (nebo řádek, proč rámec není) a screenshoty jsou ze stejných stavů a šířek
- [ ] UI odpovídá [DESIGN.md](../DESIGN.md) — žádné vnořené karty, tři stavy seznamu
- [ ] Žádné texty napevno — nové klíče v `en` i `cs` (i18n), chyby API mají `code`
- [ ] Nejvýš jedna migrace, rebasnutá na aktuální `main`
- [ ] Mění se sdílené soubory (`schema.prisma`, `app.module.ts`, `routes.ts`, `components/**`)? Pak je to napsané tady:
- [ ] Review vyžádané od členů týmu; mění-li PR schéma nebo migrace, auth, platby a peníze (cena, dluh, přeplatek), CI nebo závislosti (Ask), merge až po schválení
