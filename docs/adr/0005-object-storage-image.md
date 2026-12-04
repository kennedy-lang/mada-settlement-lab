# ADR-0005 : image du stockage objet

## Contexte
Au Jour 6, `minio/minio:latest` n'était plus téléchargeable (`pull access denied` sur Docker Hub, `401` sur
quay.io).

## Décision
Utiliser l'image communautaire `pgsty/minio` avec un **tag épinglé** (existence vérifiée par
`docker manifest inspect`). Aucune étiquette flottante.

## Risques
Provenance d'un fork communautaire non auditée ; absence de mise à jour automatique.

## Atténuations et suite
Tag épinglé, base isolée du réseau public, scan de l'image et copie dans un registre privé prévus au
Projet 2. Alternative à évaluer : autre serveur compatible S3.
