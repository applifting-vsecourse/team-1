# ADR-0003: E-maily z hromadných akcí jdou přes frontu v databázi (outbox)

- **Stav:** přijato
- **Datum:** 27. 11. 2026 ([#737](https://github.com/applifting-vsecourse/team-1/issues/737), PR [#845](https://github.com/applifting-vsecourse/team-1/pull/845))
- **Kde v kódu:** `apps/backend/src/core/email/queue/` (tabulka `email_job`, `EmailQueueWorker`), `QueuedEmailDispatcher`
- **Popis v dokumentaci:** [docs/emaily/REALIZACE.md, „Fronta e-mailů z hromadných akcí“](../emaily/REALIZACE.md#fronta-e-mailů-z-hromadných-akcí-27-11-2026-737), [KATALOG.md](../emaily/KATALOG.md)

## Kontext

Hromadné akce organizátora (hromadné potvrzení, zařazení mezi náhradníky, zamítnutí a vyhodnocení, zrušení termínu, potvrzení zaplacení po importu výpisu) posílaly e-maily synchronně v požadavku, jeden po druhém. U stovek příjemců rostla doba odpovědi (nález D3 z testu extrémních scénářů [#531](https://github.com/applifting-vsecourse/team-1/issues/531)). Resend přijme nejvýš 10 požadavků za sekundu.

Kritérium #737: odesílání neblokuje požadavek, selhání se zaznamená a akci neshodí a každý příjemce dostane e-mail právě jednou.

## Rozhodnutí

Odesílání je řešené jako transakční outbox. Úloha vznikne v tabulce `email_job` ve stejné transakci jako změna, kterou e-mail oznamuje, takže změna bez e-mailu ani e-mail bez změny nevznikne. Odesílá ji worker v procesu backendu: hned po akci a pak každých `EMAIL_QUEUE_INTERVAL_MS` (výchozí 30 s), jednu zprávu po druhé s pauzou 200 ms, tedy asi 5 za sekundu.

- `dedupeKey` je jedinečný pro událost a zprávu a slouží i jako idempotenční klíč u Resendu.
- Úlohu si worker vezme přes compare-and-swap. Úlohu mrtvého workeru převezme po uplynutí leasu (5 min).
- Nejvýš 5 pokusů (po 1 min, 15 min, 2 h a 12 h). `FAILED` znamená jistě nedoručeno, `UNCERTAIN` znamená, že mohlo být doručeno, a proto se neopakuje.
- Zprávu, kterou mezitím překonala novější změna, worker neodešle a zapíše důvod.

Přes frontu jdou jen e-maily z hromadných akcí (varianta A z [komentáře k #737](https://github.com/applifting-vsecourse/team-1/issues/737#issuecomment-7213520010)). Jednotlivé akce, potvrzení po podání přihlášky a e-maily k účtu se dál odesílají hned v požadavku.

## Zvažované alternativy a proč zamítnuté

1. **Posílat dál v požadavku** (stav před #737). Doložené: doba odpovědi roste s počtem příjemců (nález D3 z #531) a selhání poskytovatele nikdo neopakuje.
2. **Úloha na pozadí bez trvalého záznamu** (např. odeslání po odpovědi v paměti procesu). Doložené v [komentáři k #737](https://github.com/applifting-vsecourse/team-1/issues/737#issuecomment-7162997756): bez trvale evidované úlohy s jednoznačným klíčem nejde při restartu nebo opakování stejné události splnit „jeden e-mail na příjemce“.
3. **Varianta B: přes frontu všechny e-maily o změně přihlášky a o platbě, i jednotlivé.** Doložené v komentáři k #737. Zachovala by pořadí zpráv jedné přihlášky. Zvolila se ale menší varianta A. Schválil ji autor PR 27. 11., product manager na komentář neodpověděl.
4. **Externí broker (Redis, BullMQ, SQS)** (rekonstruováno, v dokumentaci není). Do stacku ze starteru ([D-021](../rozhodnuti/README.md#d-021)) by přibyla další služba. Zápis do brokeru navíc nejde udělat ve stejné transakci jako změnu v Postgresu, takže by se znovu otevřel problém dvojího zápisu, který outbox řeší.

## Důsledky a cena

- E-maily se odesílají dvěma cestami: přes frontu a přímo v požadavku. Přímá cesta nemá opakování a selhání jen zaloguje. Review [#935, BE-5](https://github.com/applifting-vsecourse/team-1/issues/935) ukazuje cenu: potvrzení po podání přihlášky, kterého je v náporu nejvíc a které nese jediný odkaz zpět k přihlášce, jde mimo frontu.
- U varianty A může pozdější jednotlivý e-mail téže přihlášky odejít dřív než ten, který ještě čeká ve frontě.
- Nedoručené e-maily jsou vidět jen v databázi a v logu serveru, organizátor je v aplikaci nevidí.
- Worker běží v procesu API. Při více instancích se o úlohy dělí přes lease, ne přes samostatnou službu.
- Rychlost odesílání je pevná (asi 5 za sekundu), takže 500 příjemců čeká zhruba dvě minuty.
- Po odeslání se z úlohy maže obsah zprávy. U nedoručených zůstává kvůli opakování.
