# Politique de sécurité

Projet académique (Mada Settlement Lab) : toutes les données sont fictives, aucun système réel n'est concerné.

## Signaler une vulnérabilité
Utilisez le signalement privé de GitHub (onglet **Security > Report a vulnerability**).
Merci de ne pas ouvrir d'issue publique pour une faille. Réponse au mieux, sans engagement de délai.

## Périmètre
Code de ce dépôt : API FastAPI, interface Next.js, scripts, configuration Docker et CI.

## Contrôles en place
Gitleaks, Trivy, tests automatisés, protection des branches `main` et `develop`, secrets hors du dépôt (`.env`),
journal d'audit chaîné (HMAC), limitation des tentatives de connexion. Limites connues : voir `docs/adr/`.
