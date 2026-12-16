pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        timestamps()
        timeout(time: 120, unit: 'MINUTES')
    }

    environment {
        CI_NETWORK = "msl-ci-${BUILD_NUMBER}"
        PG_CONTAINER = "msl-ci-postgres-${BUILD_NUMBER}"

        MSL_API_IMAGE = "msl-api:${BUILD_NUMBER}"
        MSL_WEB_IMAGE = "msl-web:${BUILD_NUMBER}"

        TRIVY_CACHE_VOLUME = "msl-trivy-cache"
    }

    stages {

        stage('1 - Checkout') {
            steps {
                echo 'Recuperation du code source MSL'
                checkout scm

                sh '''
                    set -eu

                    echo "===== COMMIT ====="
                    git log -1 --oneline

                    echo "===== BRANCHE ====="
                    git branch --show-current

                    echo "===== VERIFICATION FICHIERS ====="

                    test -f requirements.txt
                    test -f alembic.ini
                    test -f apps/web/package.json
                    test -f apps/web/package-lock.json
                    test -f infra/docker/api.Dockerfile
                    test -f infra/docker/web.Dockerfile

                    echo "Fichiers essentiels presents."
                '''
            }
        }

        stage('2 - Backend Tests') {
            steps {
                echo 'Tests backend Python avec PostgreSQL temporaire'

                sh '''
                    set -eu

                    echo "===== CREATION RESEAU CI ====="
                    docker network create "$CI_NETWORK"

                    echo "===== DEMARRAGE POSTGRESQL ====="

                    docker run -d \
                      --name "$PG_CONTAINER" \
                      --network "$CI_NETWORK" \
                      --network-alias postgres \
                      -e POSTGRES_USER=msl \
                      -e POSTGRES_PASSWORD=msl_ci \
                      -e POSTGRES_DB=msl_test \
                      --health-cmd="pg_isready -U msl -d msl_test" \
                      --health-interval=5s \
                      --health-timeout=5s \
                      --health-retries=20 \
                      postgres:16-alpine

                    echo "===== ATTENTE POSTGRESQL ====="

                    READY=0

                    for i in $(seq 1 30); do
                        if docker exec "$PG_CONTAINER" \
                          pg_isready -U msl -d msl_test; then
                            READY=1
                            break
                        fi

                        sleep 2
                    done

                    if [ "$READY" -ne 1 ]; then
                        echo "ERREUR : PostgreSQL ne demarre pas."
                        docker logs "$PG_CONTAINER"
                        exit 1
                    fi

                    echo "PostgreSQL est pret."

                    echo "===== EXECUTION TESTS PYTHON ====="

                    docker run --rm \
                      --network "$CI_NETWORK" \
                      --user "$(id -u):$(id -g)" \
                      -e HOME=/tmp \
                      -e APP_ENV=test \
                      -e DATABASE_URL="postgresql+psycopg://msl:msl_ci@postgres:5432/msl_test" \
                      -e JWT_SECRET_KEY=ci-test-jwt-key-not-a-secret \
                      -e AUDIT_HMAC_KEY=ci-test-audit-key-not-a-secret \
                      -e RUN_INTEGRATION=1 \
                      -e PIP_DISABLE_PIP_VERSION_CHECK=1 \
                      -e PIP_DEFAULT_TIMEOUT=300 \
                      -e PIP_RETRIES=10 \
                      -v "$WORKSPACE:/workspace" \
                      -w /workspace \
                      python:3.11-slim \
                      sh -lc '
                        set -eu

                        echo "===== PYTHON VERSION ====="
                        python --version

                        echo "===== PIP VERSION ====="
                        python -m pip --version

                        echo "===== CREATION ENVIRONNEMENT VIRTUEL ====="
                        python -m venv /tmp/venv

                        echo "===== INSTALLATION DEPENDANCES ====="

                        /tmp/venv/bin/pip install \
                          --retries 10 \
                          --timeout 300 \
                          -r requirements.txt

                        echo "===== MIGRATIONS ALEMBIC ====="
                        /tmp/venv/bin/alembic -c alembic.ini upgrade head

                        echo "===== TESTS PYTEST ====="
                        /tmp/venv/bin/pytest -v

                        echo "===== BACKEND TESTS TERMINES ====="
                      '
                '''
            }
        }

        stage('3 - Frontend Tests') {
            steps {
                echo 'Verification du frontend Next.js'

                sh '''
                    set -eu

                    echo "===== PREPARATION CACHE NPM ====="

                    mkdir -p "$HOME/.cache/msl-npm"

                    docker run --rm \
                      --user "$(id -u):$(id -g)" \
                      -e HOME=/tmp \
                      -e npm_config_cache=/npm-cache \
                      -e NODE_OPTIONS=--max-old-space-size=1536 \
                      -v "$HOME/.cache/msl-npm:/npm-cache" \
                      -v "$WORKSPACE:/workspace" \
                      -w /workspace/apps/web \
                      node:22-alpine \
                      sh -lc '
                        set -eu

                        echo "===== NODE VERSION ====="
                        node --version

                        echo "===== NPM VERSION ====="
                        npm --version

                        echo "===== VERIFICATION LOCKFILE ====="

                        test -f package.json
                        test -f package-lock.json

                        echo "===== INSTALLATION DEPENDANCES ====="

                        npm ci \
                          --no-audit \
                          --no-fund \
                          --prefer-offline \
                          --fetch-retries=10 \
                          --fetch-timeout=900000 \
                          --fetch-retry-mintimeout=20000 \
                          --fetch-retry-maxtimeout=120000 \
                          --maxsockets=2

                        echo "===== LINT ====="
                        npm run lint

                        echo "===== TYPECHECK ====="
                        npm run typecheck

                        echo "===== TESTS FRONTEND ====="
                        npm run test

                        echo "===== BUILD NEXT.JS ====="
                        npm run build

                        echo "===== FRONTEND TESTS TERMINES ====="
                      '
                '''
            }
        }

        stage('4 - Secret Scan') {
            steps {
                echo 'Analyse des secrets avec Gitleaks'

                sh '''
                    set -eu

                    docker run --rm \
                      -v "$WORKSPACE:/repo:ro" \
                      zricethezav/gitleaks:latest \
                      git /repo \
                      --redact \
                      --exit-code 1

                    echo "Analyse Gitleaks terminee."
                '''
            }
        }

        stage('5 - Filesystem Security Scan') {
            steps {
                echo 'Analyse des vulnerabilites du projet avec Trivy'

                sh '''
                    set -eu

                    docker run --rm \
                      -v "$WORKSPACE:/repo:ro" \
                      -v "$TRIVY_CACHE_VOLUME:/root/.cache/trivy" \
                      aquasec/trivy:latest \
                      fs \
                      --cache-dir /root/.cache/trivy \
                      --db-repository ghcr.io/aquasecurity/trivy-db:2 \
                      --timeout 10m \
                      --scanners vuln \
                      --vuln-type os,library \
                      --severity CRITICAL \
                      --ignore-unfixed \
                      --exit-code 1 \
                      /repo

                    echo "Analyse filesystem terminee."
                '''
            }
        }

        stage('6 - Docker Build') {
            steps {
                echo 'Construction des images Docker MSL'

                sh '''
                    set -eu

                    export DOCKER_BUILDKIT=1

                    echo "===== BUILD API ====="

                    docker build \
                      -f infra/docker/api.Dockerfile \
                      -t "$MSL_API_IMAGE" \
                      .

                    echo "===== BUILD WEB ====="

                    docker build \
                      -f infra/docker/web.Dockerfile \
                      -t "$MSL_WEB_IMAGE" \
                      apps/web

                    echo "===== DOCKER BUILD TERMINE ====="
                '''
            }
        }

        stage('7 - Docker Image Security Scan') {
            steps {
                echo 'Analyse des images Docker avec Trivy'

                sh '''
                    set -eu

                    echo "===== SCAN API IMAGE ====="

                    docker run --rm \
                      -v /var/run/docker.sock:/var/run/docker.sock \
                      -v "$TRIVY_CACHE_VOLUME:/root/.cache/trivy" \
                      aquasec/trivy:latest \
                      image \
                      --cache-dir /root/.cache/trivy \
                      --db-repository ghcr.io/aquasecurity/trivy-db:2 \
                      --timeout 10m \
                      --severity CRITICAL \
                      --ignore-unfixed \
                      --exit-code 1 \
                      "$MSL_API_IMAGE"

                    echo "===== SCAN WEB IMAGE ====="

                    docker run --rm \
                      -v /var/run/docker.sock:/var/run/docker.sock \
                      -v "$TRIVY_CACHE_VOLUME:/root/.cache/trivy" \
                      aquasec/trivy:latest \
                      image \
                      --cache-dir /root/.cache/trivy \
                      --db-repository ghcr.io/aquasecurity/trivy-db:2 \
                      --timeout 10m \
                      --severity CRITICAL \
                      --ignore-unfixed \
                      --exit-code 1 \
                      "$MSL_WEB_IMAGE"

                    echo "===== SCANS IMAGES TERMINES ====="
                '''
            }
        }

        stage('8 - Validation') {
            steps {
                sh '''
                    set -eu

                    echo "===== API IMAGE ====="

                    docker image inspect "$MSL_API_IMAGE" \
                      --format '{{.Id}}'

                    echo "===== WEB IMAGE ====="

                    docker image inspect "$MSL_WEB_IMAGE" \
                      --format '{{.Id}}'

                    echo "===== IMAGES MSL CONSTRUITES ====="

                    docker images msl-api
                    docker images msl-web

                    echo "===== VALIDATION TERMINEE ====="
                '''

                echo 'MSL CI/CD : toutes les etapes sont validees.'
            }
        }
    }

    post {
        always {
            echo 'Nettoyage des ressources temporaires de tests'

            sh '''
                docker rm -f "$PG_CONTAINER" 2>/dev/null || true
                docker network rm "$CI_NETWORK" 2>/dev/null || true
            '''
        }

        success {
            echo 'SUCCESS : pipeline MSL termine.'
        }

        failure {
            echo 'FAILURE : consulter les logs de la premiere etape en erreur.'
        }
    }
}
