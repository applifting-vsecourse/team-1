# Zpracování přihlášky v termínu (ruční vyhodnocování)

```mermaid
flowchart TD
  classDef ev fill:#ffffff,stroke:#333,stroke-width:1px
  classDef timed fill:#ffffff,stroke:#333,stroke-width:1px,stroke-dasharray:2 2
  classDef task fill:#ffffff,stroke:#333
  classDef proc fill:#e6fffa,stroke:#2c7a7b
  classDef st fill:#eef6ff,stroke:#2b6cb0
  classDef endst fill:#fde8e8,stroke:#c53030
  classDef gw_xor fill:#fff1d6,stroke:#c05621,stroke-width:2px
  classDef gw_and fill:#e3ecff,stroke:#2b4acb,stroke-width:2px
  classDef gw_or fill:#e2f7e8,stroke:#2f855a,stroke-width:2px
  classDef note fill:#fffbe6,stroke:#d69e2e,stroke-dasharray:3 3
  classDef unsure stroke-dasharray:4 3,stroke-width:2px,stroke:#d69e2e

  n_e_spusteni(("Organizátor chce<br/>otevřít přihlašování<br/>na akci"))
  n_spustit_prihlasky("Spustit přihlášky<br/>role: organizátor")
  n_n_spusteni["Organizátor spustí<br/>přihlášky ručně pro<br/>připravenou akci nebo<br/>předem zvolí čas<br/>(Europe/Prague). Pokud<br/>v daný čas nejsou<br/>požadavky splněné nebo<br/>už začaly všechny<br/>termíny, systém počká<br/>na splnění podmínek.<br/>Do spuštění lze plán<br/>změnit nebo zrušit<br/>(D-081, D-274, D-279,<br/>D-283)."]
  n_s_prijem(["Akce přijímá přihlášky"])
  n_prihlaska_zaregistrovana(("Nová přihláška v<br/>termínu přijata"))
  n_do_poradniku("Vložit přihlášku v<br/>termínu do pořadníku<br/>role: systém")
  n_chce_vyhodnotit(("Organizátor chce<br/>vyhodnotit přihlášky v<br/>termínu"))
  n_s_k_vyhodnoceni(["Přihláška v termínu: k<br/>vyhodnocení"])
  n_vyhodnotit("Organizátor vyhodnotí<br/>přihlášky v termínu")
  n_g_vysledek{"XOR"}
  n_e_rucni_pridani(("Organizátor přidá<br/>přihlášku ručně a určí<br/>stav každého termínu"))
  n_g_rucni{"XOR"}
  n_n_rucni["Ručně přidaná<br/>přihláška přeskočí K<br/>vyhodnocení.<br/>Organizátor vybere<br/>neprázdnou podmnožinu<br/>aktivních termínů a<br/>potvrdí souhlas<br/>přihlašovatele (D-153;<br/>právní stránka je<br/>otevřená, Q-PRI-24).<br/>Telefon je nepovinný<br/>(D-162). Nad kapacitu<br/>jen vědomě."]
  n_e_pridani_terminu(("Přidá se termín k<br/>existující přihlášce"))
  n_g_pridani{"XOR"}
  n_n_pridani["Od data schvalování<br/>požadavků účastníků<br/>přidá termín<br/>přihlašovatel žádostí<br/>(zadost-o-zmenu). Při<br/>změně termínu se celá<br/>zaplacená částka hned<br/>převede na nový termín<br/>bez ohledu na jeho<br/>stav, při víc nových<br/>termínech od<br/>nejstaršího do výše<br/>ceny, zbytek dostane<br/>poslední (D-361).<br/>Vratka se nevytváří.<br/>Pokryje-li převedená<br/>částka cenu, je<br/>potvrzená přihláška<br/>rovnou zaplacená."]
  n_e_obnoveni(("Organizátor obnoví<br/>zrušený termín<br/>přihlášky"))
  n_g_obnoveni{"XOR"}
  n_n_obnoveni["Jen nezrušený termín<br/>akce do jeho<br/>posledního dne (D-137,<br/>D-228), nad kapacitu<br/>jen vědomě (D-134).<br/>Platby, které u<br/>termínu zůstaly, platí<br/>dál; částka převedená<br/>změnou termínu zůstává<br/>u nového termínu<br/>(D-361)."]
  n_s_zrusena(["Přihláška v termínu:<br/>zrušená"])
  n_s_nahradnik(["Přihláška v termínu:<br/>náhradník"])
  n_s_potvrzena_dluh(["Přihláška v termínu:<br/>potvrzená s dluhem"])
  n_uvolni_se_misto(("Uvolní se místo"))
  n_e_zacatek(("Nastala půlnoc<br/>(Europe/Prague)<br/>prvního dne termínu<br/>akce"))
  n_e_zruseni_terminu_nahradnik(("Organizátor zruší<br/>termín akce"))
  n_e_zruseni_terminu_dluh(("Organizátor zruší<br/>termín akce"))
  n_e_zruseni_terminu_po_vyzve(("Organizátor zruší<br/>termín akce"))
  n_e_zruseni_terminu_zaplacena(("Organizátor zruší<br/>termín akce"))
  n_e_zruseni_terminu_kv(("Organizátor zruší<br/>termín akce"))
  n_e_odhlaska_kv(("Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"))
  n_e_zruseni_nahradnika(("Organizátor zruší<br/>náhradníka"))
  n_e_presun(("Organizátor přesune<br/>přihlášku mezi<br/>náhradníky"))
  n_rucne_potvrdit("Ručně potvrdit<br/>přihlášku v termínu<br/>role: organizátor")
  n_n_kapacita["Zvýšení kapacity<br/>náhradníka nikdy samo<br/>nepotvrdí; organizátor<br/>v administraci akce<br/>dostane banner s<br/>navrženým náhradníkem<br/>(přehled + pohled<br/>Náhradníci) a potvrdí<br/>ho jedním krokem<br/>(D-108)."]
  n_e_platby(("Σ plateb = částka k<br/>úhradě"))
  n_e_lhuta(("Lhůta pro zaplacení<br/>dluhu uplynula"))
  n_e_zamitnuti(("Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu"))
  n_zaucotovat("Zaúčtovat platbu<br/>role: systém / organizátor")
  n_vyzva("Odeslat výzvu k<br/>zaplacení jednou<br/>(automaticky<br/>role: systém / organizátor")
  n_e_platby_po_vyzve(("Σ plateb = částka k<br/>úhradě"))
  n_e_zamitnuti_po_vyzve(("Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu"))
  n_s_potvrzena_zaplacena(["Přihláška v termínu:<br/>potvrzená a zaplacená"])
  n_e_zamitnuti_zaplacena(("Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu"))
  n_e_termin(("Termín přihlášky v<br/>termínu skončil (první<br/>den po jeho posledním<br/>dni, Europe/Prague)"))
  n_e_odhlaska(("Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"))
  n_e_odhlaska_dluh(("Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"))
  n_e_odhlaska_nahradnik(("Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"))
  n_n_zrusena["Při odhlášení a<br/>zamítnutí zůstávají<br/>zaplacené peníze u<br/>termínu jako<br/>přeplatek. Organizátor<br/>je vrátí vratkou, část<br/>zapíše jako ponechanou<br/>nebo je započte proti<br/>dluhu jiného termínu<br/>téže přihlášky (D-051,<br/>D-088, D-103, D-266,<br/>D-362). Při změně<br/>termínu se převedou na<br/>nový termín (D-361)."]
  n_n_zadost["Odhláška a změna<br/>termínu od data<br/>schvalování jde přes<br/>žádost (zadost-o-<br/>zmenu)."]
  n_e_oprava_platby(("Organizátor opraví<br/>nebo odstraní platbu a<br/>vznikne dluh"))
  n_n_lhuta["Lhůta = Event.paymentP<br/>eriodDays (výchozí 10<br/>dní, D-099). Splatnost<br/>je den potvrzení plus<br/>lhůta, nejpozději den<br/>před začátkem termínu.<br/>Potvrzená den před<br/>začátkem nebo později<br/>je rovnou po<br/>splatnosti (D-363).<br/>Výzva odchází jen na<br/>požadavek organizátora<br/>(D-102)."]
  n_n_oprava["Oprava platby spouští<br/>lhůtu znovu (D-101)."]
  n_s_archivovana(["Přihláška v termínu:<br/>archivovaná"])
  n_n_archivovana["Archivovaná je<br/>koncová. Souhrnná<br/>platba se jí nepřidělí<br/>(D-087), oprava platby<br/>zůstává povolená, bez<br/>nového přechodu<br/>(D-110)."]
  n_sync_prihlaska_zaregistrovana{"AND"}
  n_sync_do_poradniku{"AND"}
  n_alt_do_poradniku{"XOR"}
  n_split_do_poradniku{"XOR"}
  n_sync_s_nahradnik{"AND"}
  n_alt_s_nahradnik{"XOR"}
  n_split_s_nahradnik{"XOR"}
  n_sync_s_potvrzena_dluh{"AND"}
  n_alt_s_potvrzena_dluh{"XOR"}
  n_split_s_potvrzena_dluh{"XOR"}
  n_sync_vyzva{"AND"}
  n_alt_vyzva{"XOR"}
  n_split_vyzva{"XOR"}
  n_sync_s_potvrzena_zaplacena{"AND"}
  n_alt_s_potvrzena_zaplacena{"XOR"}
  n_split_s_potvrzena_zaplacena{"XOR"}

  n_e_spusteni --> n_spustit_prihlasky
  n_n_spusteni -.-> n_spustit_prihlasky
  n_spustit_prihlasky --> n_s_prijem
  n_s_prijem --> n_sync_prihlaska_zaregistrovana
  n_sync_prihlaska_zaregistrovana --> n_s_k_vyhodnoceni
  n_s_k_vyhodnoceni --> n_do_poradniku
  n_split_do_poradniku -->|"Organizátor zruší termín<br/>akce"| n_s_zrusena
  n_split_do_poradniku -->|"Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"| n_s_zrusena
  n_split_do_poradniku -->|"Organizátor chce<br/>vyhodnotit přihlášky v<br/>termínu"| n_vyhodnotit
  n_vyhodnotit --> n_g_vysledek
  n_g_vysledek -->|"zamítne"| n_s_zrusena
  n_g_vysledek -->|"potvrdí"| n_s_potvrzena_dluh
  n_g_vysledek -->|"zařadí jako náhradníka"| n_s_nahradnik
  n_e_rucni_pridani --> n_g_rucni
  n_g_rucni -->|"potvrzená s dluhem"| n_s_potvrzena_dluh
  n_g_rucni -->|"náhradník"| n_s_nahradnik
  n_n_rucni -.-> n_e_rucni_pridani
  n_e_pridani_terminu --> n_g_pridani
  n_g_pridani -->|"organizátor přidá termín<br/>(nad kapacitou jen po<br/>vědomém potvrzení)"| n_s_potvrzena_dluh
  n_g_pridani -->|"přihlašovatel přidá<br/>termín před datem<br/>schvalování"| n_s_k_vyhodnoceni
  n_n_pridani -.-> n_e_pridani_terminu
  n_e_obnoveni --> n_g_obnoveni
  n_g_obnoveni -->|"platby nepokrývají<br/>částku k úhradě"| n_s_potvrzena_dluh
  n_g_obnoveni -->|"platby pokrývají částku<br/>k úhradě"| n_s_potvrzena_zaplacena
  n_n_obnoveni -.-> n_e_obnoveni
  n_split_s_nahradnik -->|"Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"| n_s_zrusena
  n_split_s_nahradnik -->|"Organizátor zruší termín<br/>akce"| n_s_zrusena
  n_split_s_nahradnik -->|"Uvolní se místo"| n_rucne_potvrdit
  n_split_s_nahradnik -->|"Nastala půlnoc<br/>(Europe/Prague) prvního<br/>dne termínu akce"| n_s_zrusena
  n_split_s_nahradnik -->|"Organizátor zruší<br/>náhradníka"| n_s_zrusena
  n_rucne_potvrdit --> n_s_potvrzena_dluh
  n_n_kapacita -.-> n_rucne_potvrdit
  n_split_s_potvrzena_dluh -->|"Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"| n_s_zrusena
  n_split_s_potvrzena_dluh -->|"Organizátor zruší termín<br/>akce"| n_s_zrusena
  n_split_s_potvrzena_dluh -->|"Σ plateb = částka k<br/>úhradě"| n_zaucotovat
  n_split_s_potvrzena_dluh -->|"Lhůta pro zaplacení<br/>dluhu uplynula"| n_vyzva
  n_split_s_potvrzena_dluh -->|"Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu"| n_s_zrusena
  n_split_s_potvrzena_dluh -->|"Organizátor přesune<br/>přihlášku mezi<br/>náhradníky"| n_s_nahradnik
  n_split_vyzva -->|"Organizátor zruší termín<br/>akce"| n_s_zrusena
  n_split_vyzva -->|"Σ plateb = částka k<br/>úhradě"| n_zaucotovat
  n_split_vyzva -->|"Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu"| n_s_zrusena
  n_zaucotovat --> n_s_potvrzena_zaplacena
  n_split_s_potvrzena_zaplacena -->|"Organizátor opraví nebo<br/>odstraní platbu a<br/>vznikne dluh"| n_s_potvrzena_dluh
  n_n_oprava -.-> n_e_oprava_platby
  n_n_lhuta -.-> n_e_lhuta
  n_split_s_potvrzena_zaplacena -->|"Organizátor zruší termín<br/>akce"| n_s_zrusena
  n_split_s_potvrzena_zaplacena -->|"Nastaly okolnosti pro<br/>zamítnutí přihlášky v<br/>termínu"| n_s_zrusena
  n_split_s_potvrzena_zaplacena -->|"Účastník se odhlásí<br/>(nebo odhlášku zadá<br/>organizátor)"| n_s_zrusena
  n_n_zrusena -.-> n_s_zrusena
  n_n_zadost -.-> n_s_potvrzena_zaplacena
  n_n_zadost -.-> n_s_potvrzena_dluh
  n_n_zadost -.-> n_s_nahradnik
  n_split_s_potvrzena_zaplacena -->|"Termín přihlášky v<br/>termínu skončil (první<br/>den po jeho posledním<br/>dni, Europe/Prague)"| n_s_archivovana
  n_n_archivovana -.-> n_s_archivovana
  n_prihlaska_zaregistrovana --> n_sync_prihlaska_zaregistrovana
  n_do_poradniku --> n_sync_do_poradniku
  n_alt_do_poradniku --> n_sync_do_poradniku
  n_chce_vyhodnotit --> n_alt_do_poradniku
  n_e_zruseni_terminu_kv --> n_alt_do_poradniku
  n_e_odhlaska_kv --> n_alt_do_poradniku
  n_sync_do_poradniku --> n_split_do_poradniku
  n_s_nahradnik --> n_sync_s_nahradnik
  n_alt_s_nahradnik --> n_sync_s_nahradnik
  n_uvolni_se_misto --> n_alt_s_nahradnik
  n_e_zacatek --> n_alt_s_nahradnik
  n_e_zruseni_nahradnika --> n_alt_s_nahradnik
  n_e_zruseni_terminu_nahradnik --> n_alt_s_nahradnik
  n_e_odhlaska_nahradnik --> n_alt_s_nahradnik
  n_sync_s_nahradnik --> n_split_s_nahradnik
  n_s_potvrzena_dluh --> n_sync_s_potvrzena_dluh
  n_alt_s_potvrzena_dluh --> n_sync_s_potvrzena_dluh
  n_e_platby --> n_alt_s_potvrzena_dluh
  n_e_lhuta --> n_alt_s_potvrzena_dluh
  n_e_zamitnuti --> n_alt_s_potvrzena_dluh
  n_e_presun --> n_alt_s_potvrzena_dluh
  n_e_zruseni_terminu_dluh --> n_alt_s_potvrzena_dluh
  n_e_odhlaska_dluh --> n_alt_s_potvrzena_dluh
  n_sync_s_potvrzena_dluh --> n_split_s_potvrzena_dluh
  n_vyzva --> n_sync_vyzva
  n_alt_vyzva --> n_sync_vyzva
  n_e_platby_po_vyzve --> n_alt_vyzva
  n_e_zamitnuti_po_vyzve --> n_alt_vyzva
  n_e_zruseni_terminu_po_vyzve --> n_alt_vyzva
  n_sync_vyzva --> n_split_vyzva
  n_s_potvrzena_zaplacena --> n_sync_s_potvrzena_zaplacena
  n_alt_s_potvrzena_zaplacena --> n_sync_s_potvrzena_zaplacena
  n_e_zamitnuti_zaplacena --> n_alt_s_potvrzena_zaplacena
  n_e_termin --> n_alt_s_potvrzena_zaplacena
  n_e_odhlaska --> n_alt_s_potvrzena_zaplacena
  n_e_zruseni_terminu_zaplacena --> n_alt_s_potvrzena_zaplacena
  n_e_oprava_platby --> n_alt_s_potvrzena_zaplacena
  n_sync_s_potvrzena_zaplacena --> n_split_s_potvrzena_zaplacena

  class n_e_spusteni,n_prihlaska_zaregistrovana,n_chce_vyhodnotit,n_e_rucni_pridani,n_e_pridani_terminu,n_e_obnoveni,n_uvolni_se_misto,n_e_zruseni_terminu_nahradnik,n_e_zruseni_terminu_dluh,n_e_zruseni_terminu_po_vyzve,n_e_zruseni_terminu_zaplacena,n_e_zruseni_terminu_kv,n_e_odhlaska_kv,n_e_zruseni_nahradnika,n_e_presun,n_e_platby,n_e_zamitnuti,n_e_platby_po_vyzve,n_e_zamitnuti_po_vyzve,n_e_zamitnuti_zaplacena,n_e_odhlaska,n_e_odhlaska_dluh,n_e_odhlaska_nahradnik,n_e_oprava_platby ev
  class n_spustit_prihlasky,n_do_poradniku,n_vyhodnotit,n_rucne_potvrdit,n_zaucotovat,n_vyzva task
  class n_n_spusteni,n_n_rucni,n_n_pridani,n_n_obnoveni,n_n_kapacita,n_n_zrusena,n_n_zadost,n_n_lhuta,n_n_oprava,n_n_archivovana note
  class n_s_prijem,n_s_k_vyhodnoceni,n_s_nahradnik,n_s_potvrzena_dluh,n_s_potvrzena_zaplacena st
  class n_g_vysledek,n_g_rucni,n_g_pridani,n_g_obnoveni,n_alt_do_poradniku,n_split_do_poradniku,n_alt_s_nahradnik,n_split_s_nahradnik,n_alt_s_potvrzena_dluh,n_split_s_potvrzena_dluh,n_alt_vyzva,n_split_vyzva,n_alt_s_potvrzena_zaplacena,n_split_s_potvrzena_zaplacena gw_xor
  class n_s_zrusena,n_s_archivovana endst
  class n_e_zacatek,n_e_lhuta,n_e_termin timed
  class n_sync_prihlaska_zaregistrovana,n_sync_do_poradniku,n_sync_s_nahradnik,n_sync_s_potvrzena_dluh,n_sync_vyzva,n_sync_s_potvrzena_zaplacena gw_and
```
