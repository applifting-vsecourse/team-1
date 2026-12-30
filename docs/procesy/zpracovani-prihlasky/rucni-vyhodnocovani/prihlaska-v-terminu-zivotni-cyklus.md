# Přihláška v termínu (životní cyklus, ruční vyhodnocování)

```mermaid
%%{init: {"state": {"rankSpacing": 90, "nodeSpacing": 40}}}%%
stateDiagram-v2
  state "K vyhodnocení" as n_k_vyhodnoceni
  state "Náhradník" as n_nahradnik
  state "Potvrzená s dluhem" as n_potvrzena_dluh
  state "Potvrzená a zaplacená" as n_potvrzena_zaplacena
  state "Zrušená" as n_zrusena
  state "Archivovaná" as n_archivovana
  [*] --> n_k_vyhodnoceni : Nová přihláška v termínu<br/>přijata / register()
  [*] --> n_potvrzena_dluh : Organizátor přihlášku<br/>přidá ručně a určí stav<br/>termínu /<br/>registerByOrganizer()
  [*] --> n_nahradnik : Organizátor přihlášku<br/>přidá ručně a určí stav<br/>termínu /<br/>registerByOrganizer()
  [*] --> n_potvrzena_dluh : Organizátor přidá termín<br/>nebo schválí žádost o<br/>přidání termínu /<br/>addTerm()
  [*] --> n_k_vyhodnoceni : Přihlašovatel přidá termín<br/>před datem schvalování /<br/>addTerm()
  n_k_vyhodnoceni --> n_potvrzena_dluh : Organizátor vyhodnotí<br/>přihlášku v termínu -<br/>potvrdí / confirm()
  n_k_vyhodnoceni --> n_nahradnik : Organizátor vyhodnotí<br/>přihlášku v termínu -<br/>zařadí jako náhradníka /<br/>putOnWaitlist()
  n_k_vyhodnoceni --> n_zrusena : Organizátor vyhodnotí<br/>přihlášku v termínu -<br/>zamítne / cancel()
  n_k_vyhodnoceni --> n_zrusena : Účastník se odhlásí (nebo<br/>odhlášku zadá organizátor)<br/>/ cancel()
  n_nahradnik --> n_potvrzena_dluh : Uvolní se místo a<br/>organizátor ručně potvrdí<br/>(návrh náhradníka dostane<br/>organizátor jako banner).<br/>Potvrzení den před<br/>začátkem termínu nebo<br/>později je rovnou po<br/>splatnosti (D-363) /<br/>confirm()
  n_nahradnik --> n_zrusena : Nastala půlnoc<br/>(Europe/Prague) prvního<br/>dne termínu akce /<br/>cancel()
  n_nahradnik --> n_zrusena : Organizátor zruší<br/>náhradníka / cancel()
  n_nahradnik --> n_zrusena : Účastník se odhlásí (nebo<br/>odhlášku zadá organizátor)<br/>/ cancel()
  n_potvrzena_dluh --> n_nahradnik : Organizátor přesune<br/>přihlášku mezi náhradníky<br/>/ putOnWaitlist()
  n_potvrzena_dluh --> n_potvrzena_dluh : Lhůta pro zaplacení dluhu<br/>uplynula /<br/>sendPaymentRequest()
  n_potvrzena_dluh --> n_zrusena : Účastník se odhlásí (nebo<br/>odhlášku zadá organizátor)<br/>/ cancel()
  n_potvrzena_dluh --> n_potvrzena_zaplacena : Σ plateb = částka k úhradě<br/>/ recordPayment()
  n_potvrzena_dluh --> n_zrusena : Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu / cancel()
  n_potvrzena_zaplacena --> n_zrusena : Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu / cancel()
  n_potvrzena_zaplacena --> n_zrusena : Účastník se odhlásí (nebo<br/>odhlášku zadá organizátor)<br/>/ cancel()
  n_potvrzena_zaplacena --> n_archivovana : První den po posledním dni<br/>termínu přihlášky v<br/>termínu / archive()
  n_potvrzena_zaplacena --> n_potvrzena_dluh : Organizátor opraví nebo<br/>odstraní platbu a vznikne<br/>dluh (lhůta pro zaplacení<br/>běží znovu, D-101) /<br/>correctPayment()
  n_nahradnik --> n_zrusena : Organizátor zruší termín<br/>akce / cancel()
  n_potvrzena_dluh --> n_zrusena : Organizátor zruší termín<br/>akce / cancel()
  n_potvrzena_zaplacena --> n_zrusena : Organizátor zruší termín<br/>akce / cancel()
  n_k_vyhodnoceni --> n_zrusena : Organizátor zruší termín<br/>akce / cancel()
  n_zrusena --> n_potvrzena_dluh : Organizátor obnoví zrušený<br/>termín přihlášky a platby<br/>u něj nepokrývají částku k<br/>úhradě / addTerm()
  n_zrusena --> n_potvrzena_zaplacena : Organizátor obnoví zrušený<br/>termín přihlášky a platby<br/>u něj pokrývají částku k<br/>úhradě / addTerm()
  n_zrusena --> [*]
  n_archivovana --> [*]
```
