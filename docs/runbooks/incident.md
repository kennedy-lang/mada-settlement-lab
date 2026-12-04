# Procédures d'incident

Environnement : Docker Compose (api, web, db, minio). La sauvegarde et la reprise après sinistre sont du
périmètre du Projet 3 : aucune procédure de restauration n'est fournie ici.

## 1. L'interface répond mais l'API est injoignable depuis Windows
Symptôme : `curl` renvoie `000`, `docker compose ps` montre les conteneurs `healthy`.
Diagnostic : `docker compose exec api curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/health`.
Si `200` à l'intérieur, le relais de ports de Docker Desktop est en cause.
Action : `docker compose restart api db web`, sinon `docker compose down` puis `up -d` (**jamais `-v`**,
qui supprime les données), sinon redémarrer Docker Desktop. Utiliser `127.0.0.1` plutôt que `localhost`.

## 2. La chaîne d'audit signale une rupture
Symptôme : `python -m apps.api.audit_cli verify` renvoie `[ALERTE]` et un index.
Action : ne rien modifier ; exporter le rapport (`GET /audit/report`) ; comparer avec l'ancre conservée
hors de la base ; identifier la cause (altération, suppression, mauvaise clé `AUDIT_HMAC_KEY`) ;
documenter. Une clé modifiée provoque une rupture dès l'événement 1.

## 3. Un dépôt reste à l'état ACCEPTE
Cause : la consolidation a échoué (voir les journaux de l'API).
Action : un administrateur relance `POST /submissions/{id}/consolidate` (idempotent).

## 4. Un compte est verrouillé (429)
Cause : 5 échecs en 10 minutes. Le verrou expire seul au bout de 10 minutes ; en laboratoire,
`docker compose restart api` remet les compteurs à zéro.

## 5. L'API ne démarre plus après un changement de mot de passe de la base
Cause : PostgreSQL n'applique `POSTGRES_PASSWORD` qu'à la création du volume.
Action : remettre l'ancien mot de passe dans `.env`, ou recréer la base avec `docker compose down -v`
(perte des données de test).

## 6. Le stockage objet est indisponible
Symptôme : les dépôts échouent ; `GET /submissions/{id}/consolidate` renvoie 502.
Action : `docker compose ps minio`, puis `docker compose logs minio --tail=30` ; redémarrer le service.
