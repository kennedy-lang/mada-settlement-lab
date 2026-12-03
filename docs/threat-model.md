# Modèle de menaces (STRIDE simplifié)

Périmètre : API, interface web, base, stockage objet, CI. Données fictives. Les « preuves » sont des tests
ou des contrôles reproductibles du dépôt.

| STRIDE | Menace | Contrôle | Preuve | Risque résiduel |
|---|---|---|---|---|
| Spoofing | Deviner un mot de passe | bcrypt, limitation (5 échecs, verrou 10 min, 429), message d'erreur identique, temps de réponse égalisé | `test_rate_limit.py`, `test_login_rate_limit.py` | Compteur en mémoire ; verrou exploitable pour gêner une victime |
| Spoofing | Voler la session par XSS | Cookie `httpOnly`, `SameSite=Strict`, CSP | Contrôle `curl` des en-têtes (J+11, J+13) | CSP avec `'unsafe-inline'` |
| Tampering | Modifier un événement d'audit | Chaîne HMAC-SHA256, `seq` continu, CLI et API de vérification, ancre externe | `test_audit_chain.py`, `test_api_flow.py` (altération, suppression, troncature) | Clé et base sur la même machine |
| Tampering | Falsifier un accusé ou un rapport | Signature HMAC par usage (`receipt-v1`, `audit-report-v1`) | `test_signing_exports.py`, `test_receipt_report.py` | Vérification réservée à la plateforme |
| Tampering | Rejouer ou dupliquer un dépôt | Unicité (organisation, checksum), idempotence de la consolidation | `test_api_flow.py` | Aucun |
| Repudiation | Nier une action | Journal d'audit des connexions, dépôts, validations, consolidations, administration, accès refusés | `test_api_flow.py`, `test_security_flow.py` | Événement écrit juste après la transaction métier |
| Information disclosure | Lire la déclaration d'une autre banque | RBAC, filtre par organisation, 404 au lieu de 403 | `test_api_flow.py` | Aucun connu |
| Information disclosure | Fuite de secrets ou de hachages | `.env` hors dépôt, Gitleaks, aucune route ne renvoie de hash | `test_init_env.py`, CI Gitleaks | Valeurs de développement dans l'historique d'un ancien dépôt public |
| Information disclosure | Injection SQL | ORM, requêtes paramétrées, paramètres typés | `test_security_flow.py` | Aucun connu |
| Denial of service | Fichier géant, rafale d'erreurs, requêtes lourdes | 5 Mo, 1 000 erreurs maximum, limites de pagination, limitation de connexion | Tests d'upload, `test_rate_limit.py` | Un seul processus, pas de pare-feu applicatif |
| Elevation of privilege | Utiliser une route d'un autre rôle | `require_role`, liste blanche du proxy (`admin` restreint à deux chemins) | `test_api_flow.py`, `tests/proxy.test.ts` | Aucun connu |
| Chaîne d'approvisionnement | Dépendance ou image compromise | Gitleaks, Trivy, versions épinglées (image MinIO), lockfiles | CI | SBOM, scan d'image, signature : Projet 2 |

## Ce qui n'est pas couvert (reporté)

Supervision et alertes, sauvegarde et reprise, segmentation réseau, gestion dynamique des secrets,
signature asymétrique, déploiement Kubernetes : Projets 2 et 3.
