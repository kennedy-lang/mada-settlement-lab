# ADR-0007 : politique de la chaîne d'intégration

## Décision
| Contrôle | Effet |
|---|---|
| Tests unitaires, lint, types | Bloquant |
| Tests d'intégration (PostgreSQL, migrations rejouées depuis zéro) | Bloquant |
| Gitleaks (historique complet) | Bloquant ; exceptions limitées à des **valeurs exactes** factices (`.gitleaks.toml`) |
| Trivy (système de fichiers) | Bloquant sur CRITICAL |
| Build de l'image web | Bloquant |

Protection de `main` et `develop` : Pull Request obligatoire, force-push et suppression interdits, checks
obligatoires. Pas d'approbation requise (projet à un seul auteur). Les commentaires automatiques sur les PR
sont désactivés (jeton en lecture seule).

## Reporté au Projet 2
Semgrep, SBOM, scan d'image, épinglage des actions par hash, signature d'images, politiques de déploiement.
