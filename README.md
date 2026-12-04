# Mada Settlement Lab

![CI](https://github.com/kennedy-lang/mada-settlement-lab/actions/workflows/ci.yml/badge.svg)
![API integration](https://github.com/kennedy-lang/mada-settlement-lab/actions/workflows/api-integration.yml/badge.svg)
![Web CI](https://github.com/kennedy-lang/mada-settlement-lab/actions/workflows/web.yml/badge.svg)

**Plateforme sécurisée de contrôle qualité, de traçabilité et d'audit des données financières.**

Application Web qui reçoit des déclarations financières **fictives**, vérifie leur conformité, détecte les
incohérences et assure leur traçabilité de bout en bout.

> **Disclaimer.** Projet académique indépendant. Toutes les organisations, transactions et données sont
> fictives. Ce projet ne représente ni l'architecture, ni les procédures, ni les systèmes internes d'une
> institution financière réelle.

Vidéo de démonstration (3 à 5 minutes) : en cours 

## Ce que fait la plateforme

- Dépôt de fichiers CSV par des banques fictives, avec empreinte SHA-256 et détection des doublons.
- Validation du schéma, des types et des règles métier, puis contrôle des incohérences entre lignes
  (doublons, ratios hors bornes). Rapport d'erreurs par ligne et par champ.
- Consolidation idempotente dans PostgreSQL (une ligne n'est jamais écrite deux fois).
- Cloisonnement par organisation : un déclarant ne peut ni lire ni deviner le dépôt d'une autre banque.
- Journal d'audit chaîné par HMAC-SHA256 : toute altération est détectée avec l'index de rupture.
- Accusé de réception et rapport d'audit **signés**, vérifiables hors ligne.
- Interface responsive, mode clair/sombre, trois langues (Malagasy, Français, English).

## Architecture

```mermaid
flowchart LR
  U[Utilisateur] --> W[Next.js<br/>proxy, cookie httpOnly]
  W --> A[API FastAPI]
  A --> V[Validation Pandera]
  A --> M[(MinIO)]
  A --> P[(PostgreSQL)]
  A --> L[Journal d'audit HMAC]
  L --> P
```

| Couche | Choix |
|---|---|
| Interface | Next.js (React), TypeScript, Tailwind CSS |
| API | Python, FastAPI, SQLAlchemy, Alembic |
| Données | PostgreSQL, MinIO (stockage objet) |
| Qualité | pandas, Pandera |
| Exécution | Docker, Docker Compose |
| CI | GitHub Actions : tests unitaires et d'intégration, Gitleaks, Trivy, build de l'image |

## Démarrage rapide

Prérequis : Docker Desktop, Python 3.

    git clone https://github.com/kennedy-lang/mada-settlement-lab.git
    cd mada-settlement-lab
    python scripts/init_env.py
    docker compose up -d --build
    docker compose exec api alembic -c alembic.ini upgrade head
    docker compose exec api python -m apps.api.seed_demo

Interface : http://localhost:3000. Documentation de l'API : http://localhost:8001/docs.
Le dernier script crée cinq comptes fictifs (`admin`, `auditeur`, `analyste`, `decl.a`, `decl.b`, tous en
`@msl.local`) et **affiche leur mot de passe une seule fois**. Les fichiers d'exemple sont dans `data/synthetic/`.

## Sécurité

| Sujet | Mesure |
|---|---|
| Authentification | JWT dans un cookie `httpOnly`, `SameSite=Strict` ; bcrypt ; limitation des tentatives (429) |
| Autorisation | Quatre rôles ; 404 sur le dépôt d'une autre organisation ; liste blanche du proxy |
| Intégrité | Journal d'audit HMAC, accusés et rapports signés, contraintes d'unicité en base |
| Entrées | `.csv` uniquement, 5 Mo maximum, requêtes paramétrées (tests d'injection) |
| Secrets | `.env` hors dépôt, script d'initialisation, Gitleaks en CI |
| Navigateur | CSP, `X-Frame-Options`, `nosniff`, contrôle de l'origine sur les écritures |

Modèle de menaces : [docs/threat-model.md](docs/threat-model.md). Politique : [SECURITY.md](SECURITY.md).

## Qualité et mesures

Mesures réelles sur un PC portable (Docker Desktop). Source et méthode : `docs/RAPPORT_FINAL.md`.

| Indicateur | Résultat |
|---|---|
| Validation et consolidation de 10 000 lignes | [À COMPLÉTER] |
| Vérification du journal d'audit | [OK] 19 evenements, chaine intacte, duree 0.15 s
[OK] 19 evenements, chaine intacte, duree 0.06 s
[OK] 19 evenements, chaine intacte, duree 0.06 s |
| Tests Python (unitaires et d'intégration) | mada-settlement-lab-api:latest 1.57GB |
| Tests web | mada-settlement-lab-web:latest 335MB |

## Documentation

- Décisions d'architecture : [docs/adr/](docs/adr/)
- Procédures d'incident : [docs/runbooks/incident.md](docs/runbooks/incident.md)
- Scénario de démonstration : [docs/demo-script.md](docs/demo-script.md)
- Rapport final : [docs/RAPPORT_FINAL.md](docs/RAPPORT_FINAL.md)

## Limites connues

- Les accusés et rapports utilisent un HMAC (symétrique) : seule la plateforme peut les vérifier.
- La limitation des connexions est en mémoire (un seul processus).
- La CSP autorise encore `'unsafe-inline'` pour les scripts (pas de CSP à nonce).
- Le stockage MinIO est simulé dans les tests d'intégration.
- Traduction malagasy à faire relire par un locuteur natif.
- Déploiement Kubernetes, supervision, sauvegarde et reprise : hors périmètre de ce projet.

## Suite

Ce dépôt est le **Projet 1**. Le Projet 2 (chaîne DevSecOps) et le Projet 3 (infrastructure supervisée et
résiliente) reprendront cette application.

## Licence

MIT, voir [LICENSE](LICENSE).
