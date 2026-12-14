
pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
        timestamps()
        timeout(time: 60, unit: 'MINUTES')
    }

    environment {
        CI_NETWORK = "msl-ci-${BUILD_NUMBER}"
        PG_CONTAINER = "msl-ci-postgres-${BUILD_NUMBER}"
        MSL_API_IMAGE = "msl-api:${BUILD_NUMBER}"
        MSL_WEB_IMAGE = "msl-web:${BUILD_NUMBER}"
    }

    stages {

        stage('1 - Checkout') {
            steps {
                echo 'Recuperation du code source MSL'
                checkout scm

                sh '''
                    echo "===== COMMIT ====="
                    git log -1 --oneline

                    echo "===== BRANCHE ====="
                    git branch --show-current
                '''
            }
        }

        stage('2 - Backend Tests') {
            steps {
                echo 'Tests backend Python avec PostgreSQL temporaire'

                sh '''
                    set -eu

                    docker network create "$CI_NETWORK"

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

                    echo "Attente de PostgreSQL..."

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

                    docker run --rm \
                      --network "$CI_NETWORK" \
                      --user "$(id -u):$(id -g)" \
                      -e HOME=/tmp \
                      -e APP_ENV=test \
                      -e DATABASE_URL="postgresql+psycopg://msl:msl_ci@postgres:5432/msl_test" \
                      -e JWT_SECRET_KEY=ci-test-jwt-key-not-a-secret \
                      -e AUDIT_HMAC_KEY=ci-test-audit-key-not-a-secret \
                      -e RUN_INTEGRATION=1 \
                      -v "$WORKSPACE:/workspace" \
                      -w /workspace \
                      python:3.11-slim \
                      sh -lc '
                        python -m venv /tmp/venv &&
                        /tmp/venv/bin/pip install --no-cache-dir -r requirements.txt &&
                        /tmp/venv/bin/alembic -c alembic.ini upgrade head &&
                        /tmp/venv/bin/pytest -v
                      '
                '''
            }
        }

        stage('3 - Frontend Tests') {
            steps {
                echo 'Verification du frontend Next.js'

                sh '''
                    set -eu

                    docker run --rm \
                      --user "$(id -u):$(id -g)" \
                      -e HOME=/tmp \
                      -e npm_config_cache=/tmp/.npm \
                      -e NODE_OPTIONS=--max-old-space-size=1536 \
                      -v "$WORKSPACE:/workspace" \
                      -w /workspace/apps/web \
                      node:22-alpine \
                      sh -lc '
                        npm ci --no-audit --no-fund &&
                        npm run lint &&
                        npm run typecheck &&
                        npm run test &&
                        npm run build
                      '
                '''
            }
        }

        stage('4 - Secret Scan') {
            steps {
                echo 'Analyse des secrets avec Gitleaks'

                sh '''
                    docker run --rm \
                      -v "$WORKSPACE:/repo:ro" \
                      zricethezav/gitleaks:latest \
                      git /repo --redact --exit-code 1
                '''
            }
        }

        stage('5 - Filesystem Security Scan') {
            steps {
                echo 'Analyse des vulnerabilites du projet avec Trivy'

                sh '''
                    docker run --rm \
                      -v "$WORKSPACE:/repo:ro" \
                      aquasec/trivy:latest \
                      fs \
                      --db-repository ghcr.io/aquasecurity/trivy-db:2 \
                      --scanners vuln \
                      --vuln-type os,library \
                      --severity CRITICAL \
                      --ignore-unfixed \
                      --exit-code 1 \
                      /repo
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
                '''
            }
        }

        stage('7 - Docker Image Security Scan') {
            steps {
                echo 'Analyse des images Docker avec Trivy'

                sh '''
                    set -eu

                    docker run --rm \
                      -v /var/run/docker.sock:/var/run/docker.sock \
                      aquasec/trivy:latest \
                      image \
                      --db-repository ghcr.io/aquasecurity/trivy-db:2 \
                      --severity CRITICAL \
                      --ignore-unfixed \
                      --exit-code 1 \
                      "$MSL_API_IMAGE"

                    docker run --rm \
                      -v /var/run/docker.sock:/var/run/docker.sock \
                      aquasec/trivy:latest \
                      image \
                      --db-repository ghcr.io/aquasecurity/trivy-db:2 \
                      --severity CRITICAL \
                      --ignore-unfixed \
                      --exit-code 1 \
                      "$MSL_WEB_IMAGE"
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
