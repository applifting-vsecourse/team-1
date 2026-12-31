-- Neutrální názvy a zveřejnění v katalogu: názvy ze seedu prozrazují účel dat.
UPDATE event SET name = 'Letní tábor U Rybníka 2027', "publishedInCatalog" = true,
  description = 'Dva týdenní turnusy u rybníka. V ceně je strava a program, dopravu si můžete přiobjednat.'
  WHERE "publicToken" = 'ekonomika-c-zisk';
UPDATE event SET name = 'Tábor Pod Hájem 2027', "publishedInCatalog" = true,
  description = 'Dva týdenní turnusy na chatě v lese.' WHERE "publicToken" = 'ekonomika-b-ztrata';
UPDATE event SET name = 'Podzimní víkendovky 2026' WHERE "publicToken" = 'ekonomika-d-po-terminech';
UPDATE event SET name = 'Letní tábor 2026' WHERE "publicToken" = 'ekonomika-e-hotovo';
UPDATE event SET name = 'Zimní pobyt 2028' WHERE "publicToken" = 'ekonomika-a-prazdny-stav';
