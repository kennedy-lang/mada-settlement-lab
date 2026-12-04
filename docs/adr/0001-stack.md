# ADR-0001 : choix de la pile technique

## Décision
FastAPI (API), PostgreSQL (données), MinIO (fichiers), Next.js + TypeScript + Tailwind CSS (interface),
Docker Compose (exécution).

## Raisons
- **PostgreSQL plutôt qu'une base NoSQL** : les contraintes d'unicité et d'intégrité référentielle portent
  l'idempotence et l'isolation des données ; les transactions rendent la consolidation atomique ; le SQL
  sert directement aux analyses.
- **MinIO plutôt que des fichiers dans PostgreSQL** : objets volumineux et immuables, API compatible S3,
  pas de gonflement de la base, cycle de vie et rétention possibles plus tard.
- **FastAPI** : typage, validation, documentation OpenAPI générée.
- **Next.js** : ses routes serveur permettent de garder le jeton dans un cookie `httpOnly` et de ne jamais
  exposer l'API directement au navigateur (pas de CORS à ouvrir).

## Conséquences
Plusieurs composants à orchestrer (couvert par Docker Compose). Les tests d'intégration simulent MinIO.
