# ADR-0003 : limitation des tentatives de connexion

## Décision
Fenêtre glissante en mémoire, clé = e-mail normalisé (que le compte existe ou non) : 5 échecs en
10 minutes, puis verrou de 10 minutes (HTTP 429 + Retry-After), y compris avec le bon mot de passe.
Un seul événement `LOGIN_LOCKED` est journalisé au déclenchement. Un hash factice est vérifié quand
l'e-mail est inconnu pour égaliser le temps de réponse.

## Limites assumées
- Compteur en mémoire : perdu au redémarrage, valable pour un seul worker.
- Un attaquant peut verrouiller le compte d'une victime (verrou court, remis à zéro par une connexion réussie).
- Pas de limitation par IP : l'API ne voit que l'adresse du conteneur web.
- Évolution : stockage partagé (Redis), limitation par IP de confiance, délai exponentiel, CAPTCHA.
