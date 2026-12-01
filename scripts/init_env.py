#!/usr/bin/env python3
"""Prépare le fichier .env (jamais versionné).

  python scripts/init_env.py                    crée les variables manquantes avec des secrets aléatoires
  python scripts/init_env.py --keep-dev-values  environnement existant : reprend les anciennes valeurs de dev
  python scripts/init_env.py --rotate           régénère POSTGRES_PASSWORD, MINIO_ROOT_PASSWORD, JWT_SECRET_KEY

Les valeurs existantes ne sont jamais écrasées (sauf --rotate) et jamais affichées.
"""
import os
import secrets
import sys
from pathlib import Path
from urllib.parse import urlsplit

ENV = Path(".env")
EXAMPLE = Path(".env.example")

FIXED = {
    "APP_ENV": "dev",
    "POSTGRES_USER": "msl",
    "POSTGRES_DB": "msl",
    "MINIO_ROOT_USER": "msl-minio",
    "JWT_ALGORITHM": "HS256",
    "JWT_EXPIRE_MINUTES": "60",
}
RANDOM = {
    "POSTGRES_PASSWORD": lambda: secrets.token_hex(24),
    "MINIO_ROOT_PASSWORD": lambda: secrets.token_hex(20),
    "JWT_SECRET_KEY": lambda: secrets.token_urlsafe(48),
    "AUDIT_HMAC_KEY": lambda: secrets.token_urlsafe(48),
}
# Anciennes valeurs de développement (déjà publiques) : uniquement avec --keep-dev-values.
LEGACY = {
    "POSTGRES_PASSWORD": "msl_dev_password",
    "MINIO_ROOT_USER": "minioadmin",
    "MINIO_ROOT_PASSWORD": "minioadmin",
}
ROTATABLE = ("POSTGRES_PASSWORD", "MINIO_ROOT_PASSWORD", "JWT_SECRET_KEY")  # jamais AUDIT_HMAC_KEY


def load() -> list[str]:
    src = ENV if ENV.exists() else EXAMPLE
    return src.read_text(encoding="utf-8").splitlines() if src.exists() else []


def get(lines: list[str], key: str):
    for line in lines:
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip()
    return None


def put(lines: list[str], key: str, value: str) -> None:
    for i, line in enumerate(lines):
        if line.startswith(key + "="):
            lines[i] = f"{key}={value}"
            return
    lines.append(f"{key}={value}")


def missing(value) -> bool:
    return value is None or value == "" or value.startswith("change-me")


def main(argv: list[str]) -> int:
    keep, rotate = "--keep-dev-values" in argv, "--rotate" in argv
    lines = load()
    changed: list[str] = []

    for key, value in FIXED.items():
        if missing(get(lines, key)):
            put(lines, key, LEGACY[key] if keep and key in LEGACY else value)
            changed.append(key)

    url = get(lines, "DATABASE_URL")
    url_password = None if missing(url) else urlsplit(url).password
    for key, make in RANDOM.items():
        if rotate and key in ROTATABLE:
            put(lines, key, make())
            changed.append(key + " (renouvelé)")
        elif missing(get(lines, key)):
            if key == "POSTGRES_PASSWORD" and not missing(url_password):
                put(lines, key, url_password)  # la base existante utilise déjà ce mot de passe
            elif keep and key in LEGACY:
                put(lines, key, LEGACY[key])
            else:
                put(lines, key, make())
            changed.append(key)

    if missing(url) or rotate:
        user, pw, db = (get(lines, k) for k in ("POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB"))
        put(lines, "DATABASE_URL", f"postgresql+psycopg://{user}:{pw}@127.0.0.1:5433/{db}")
        changed.append("DATABASE_URL")

    ENV.write_text("\n".join(lines) + "\n", encoding="utf-8")
    try:
        os.chmod(ENV, 0o600)
    except OSError:
        pass
    print(".env mis à jour :", ", ".join(changed) if changed else "rien à changer")
    if rotate:
        print("ATTENTION : le mot de passe PostgreSQL est figé dans le volume. Réinitialisez la base :")
        print("  docker compose down -v   (supprime les données de test)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
