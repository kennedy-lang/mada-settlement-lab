# ADR-0004 : accusés de réception et rapports d'audit signés

## Décision
L'accusé de réception (US-15) et le rapport d'audit (US-20) sont des JSON signés en HMAC-SHA256.
Une sous-clé par usage (`receipt-v1`, `audit-report-v1`) est dérivée de `AUDIT_HMAC_KEY` : pas de nouveau
secret, et un document ne peut pas être présenté pour un autre. Le rapport inclut la vérification complète
de la chaîne d'audit. L'export CSV neutralise l'injection de formules. Chaque délivrance ou export est journalisé.

## Limites
- Un HMAC est symétrique : seule la plateforme (API ou `doc_cli`) peut vérifier. Une vérification publique
  demanderait une signature asymétrique (clé privée dans Vault, clé publique distribuée).
- Pas de rotation de clé : il faudrait un identifiant de clé dans la signature.
- Le rapport est limité à 10 000 événements ; un horodatage de confiance (RFC 3161) n'est pas utilisé.
