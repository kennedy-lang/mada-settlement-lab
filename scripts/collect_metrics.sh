#!/usr/bin/env bash
# Collecte des mesures reelles (aucune valeur inventee) -> metrics.txt (non versionne)
set -u
OUT=metrics.txt; : > "$OUT"
say(){ echo "$*" | tee -a "$OUT"; }
say "date : $(date -Iseconds)"
say "commits : $(git rev-list --count HEAD)"
say "--- tests Python (unitaires)"
pytest -q 2>&1 | tail -1 | tee -a "$OUT"
say "--- tests Python (integration, base msl_test)"
PW=$(grep -E '^POSTGRES_PASSWORD=' .env | cut -d= -f2- | tr -d '\r')
( export DATABASE_URL="postgresql+psycopg://msl:${PW}@127.0.0.1:5433/msl_test"
  RUN_INTEGRATION=1 pytest tests/integration -q 2>&1 | tail -1 ) | tee -a "$OUT"
say "--- tests web"
( cd apps/web && npm test 2>&1 | grep -E "^ +Tests " ) | tee -a "$OUT"
say "--- verification du journal d'audit (3 mesures, base de developpement)"
for i in 1 2 3; do python -m apps.api.audit_cli verify | head -1 | tee -a "$OUT"; done
say "--- images Docker"
docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}' | grep -E 'mada-settlement-lab-(api|web)' | tee -a "$OUT"
