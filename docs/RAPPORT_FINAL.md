# Rapport final : Projet 1 (Mada Settlement Lab)

## 1. Objectif et périmètre
Plateforme sécurisée de contrôle qualité, de traçabilité et d'audit des données financières fictives.
Hors périmètre : déploiement Kubernetes, supervision, sauvegarde et reprise (Projets 2 et 3).

## 2. Réalisations
Dépôt, validation, détection d'incohérences, consolidation idempotente, cloisonnement par organisation,
journal d'audit chaîné, accusés et rapports signés, interface responsive en trois langues,
CI (tests, intégration PostgreSQL, sécurité, image web), documentation.

## 3. Résultats mesurés
Aucune valeur n'est estimée. Source : `scripts/collect_metrics.sh` et trois essais de `scripts/gen_perf.py`,
date et machine indiquées.

| Indicateur | Résultat | Conditions |
|---|---|---|
| Validation et consolidation de 10 000 lignes | [À COMPLÉTER] | 3 essais, système complet |
| Vérification du journal d'audit | [À COMPLÉTER] | 3 mesures, N événements |
| Tests Python unitaires | [À COMPLÉTER] | |
| Tests Python d'intégration | [À COMPLÉTER] | base PostgreSQL de test |
| Tests web | [À COMPLÉTER] | |
| Taille des images Docker | [À COMPLÉTER] | api et web |

## 4. Décisions techniques
Voir `docs/adr/` et `docs/threat-model.md`.

## 5. Incidents rencontrés et leçons
- **Image du stockage objet retirée** : tag épinglé sur un fork, risque documenté (ADR-0005).
- **Compteur de lignes à -1** (psycopg 3) : trouvé par la recette de bout en bout, corrigé par `RETURNING`,
  test de non-régression ajouté (ADR-0006).
- **Conflit de ports sous Windows** : ports hôte 5433 et 8001.
- **Perte du disque virtuel Docker** : sauvegarde par `git bundle`, données de test recréées par amorçage.
- **Dépendance à un seul compte de dépôt** : bundle de sauvegarde et miroir.

## 6. Limites
Voir la section « Limites connues » du README.

## 7. Perspectives
Projet 2 : GitLab, Jenkins, Kubernetes, Helm, Vault, scans et signature d'images. Projet 3 : Terraform,
Ansible, AWS, supervision (Prometheus, Grafana, Loki), sauvegarde et reprise après sinistre.
