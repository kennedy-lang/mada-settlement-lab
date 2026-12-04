# Scénario de démonstration (3 à 5 minutes)

Préparation : base propre (`docker compose down -v`, `up -d`, migration, amorçage). Masquer le fichier
`.env`, l'historique du terminal et tout jeton.

| Temps | Scène |
|---|---|
| 0:00 | Problème et architecture (le schéma du README), 30 s |
| 0:30 | Connexion du déclarant A, passage du mode sombre et d'une autre langue |
| 0:55 | Dépôt d'un fichier invalide : rapport d'erreurs par ligne et par champ |
| 1:25 | Dépôt d'un fichier valide : frise du workflow, empreinte, accusé de réception |
| 2:05 | Le déclarant B ne peut pas ouvrir le dépôt de A |
| 2:25 | Tableau de bord et données consolidées |
| 2:45 | Page Audit : « Vérifier la chaîne » → intacte |
| 3:05 | Altération d'un événement en base, nouvelle vérification → rupture à l'index |
| 3:45 | Accusé modifié d'une lettre : `doc_cli verify` détecte l'altération |
| 4:10 | GitHub Actions et protection des branches |
| 4:30 | Limites et suite (Projets 2 et 3) |
