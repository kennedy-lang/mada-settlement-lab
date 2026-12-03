# ADR-0006 : idempotence et consolidation

## Décision
- Un dépôt est unique par `(organisation, checksum SHA-256)` : le doublon renvoie 409.
- La consolidation est **atomique** (une transaction) et protégée par une contrainte
  `UNIQUE (submission_id, row_number)` avec `INSERT ... ON CONFLICT DO NOTHING`.
- Le nombre de lignes insérées vient de `RETURNING` : avec psycopg 3, `rowcount` valait -1 sur un
  `INSERT` multi-lignes (défaut trouvé pendant la recette du Jour 9).
- Si la consolidation échoue, le dépôt reste `ACCEPTE` ; un administrateur la relance (idempotent).
- Montants en `Numeric(20,4)`, jamais en flottant ; un ratio n'est pas additionné.

## Conséquence
Relancer un traitement interrompu ne peut pas créer de doublon, même en cas d'exécutions simultanées :
la garantie est portée par la base, pas par le code Python.
