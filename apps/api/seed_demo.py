"""Amorçage de démonstration : organisations et comptes fictifs (développement uniquement).

  python -m apps.api.seed_demo

Idempotent : un compte existant n'est jamais modifié. Le mot de passe est aléatoire et affiché une
seule fois (ou fourni par DEMO_PASSWORD, 12 caractères minimum). Refuse de s'exécuter hors APP_ENV=dev.
"""
import os
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from .audit import record_event
from .config import get_settings
from .db import SessionLocal
from .models import Organization, User
from .security import hash_password

ORGS = [("BANK-A", "Banque Fictive A"), ("BANK-B", "Banque Fictive B")]
USERS = [
    ("admin@msl.local", "Administrateur", "admin", None),
    ("auditeur@msl.local", "Auditeur", "auditeur", None),
    ("analyste@msl.local", "Analyste", "analyste", None),
    ("decl.a@msl.local", "Déclarant A", "declarant", "BANK-A"),
    ("decl.b@msl.local", "Déclarant B", "declarant", "BANK-B"),
]


def ensure_dev() -> None:
    if get_settings().APP_ENV != "dev":
        raise SystemExit("Refus : l'amorçage de démonstration n'est autorisé qu'avec APP_ENV=dev.")


def pick_password() -> str:
    password = os.getenv("DEMO_PASSWORD") or secrets.token_urlsafe(12)
    if len(password) < 12:
        raise SystemExit("DEMO_PASSWORD doit contenir au moins 12 caractères.")
    return password


def seed(db: Session, password: str) -> dict:
    created_orgs: list[str] = []
    created_users: list[str] = []
    org_ids = {}
    for code, name in ORGS:
        org = db.scalar(select(Organization).where(Organization.code == code))
        if org is None:
            org = Organization(code=code, name=name)
            db.add(org)
            db.commit()
            db.refresh(org)
            org_id = org.id
            created_orgs.append(code)
            record_event(db, action="ORGANIZATION_CREATED", resource_type="organization",
                         resource_id=str(org_id), payload={"code": code, "seeded": True})
        else:
            org_id = org.id
        org_ids[code] = org_id
    for email, full_name, role, org_code in USERS:
        if db.scalar(select(User).where(User.email == email)) is not None:
            continue
        user = User(email=email, full_name=full_name, role=role, password_hash=hash_password(password),
                    organization_id=org_ids.get(org_code))
        db.add(user)
        db.commit()
        db.refresh(user)
        user_id = user.id
        created_users.append(email)
        record_event(db, action="USER_CREATED", resource_type="user", resource_id=str(user_id),
                     payload={"email": email, "role": role, "seeded": True})
    return {"organizations": created_orgs, "users": created_users}


def main() -> int:
    ensure_dev()
    password = pick_password()
    with SessionLocal() as db:
        result = seed(db, password)
    if not result["users"]:
        print("Comptes déjà présents : rien à créer.")
        return 0
    print("Comptes créés (démonstration uniquement, ne jamais réutiliser ce mot de passe) :")
    for email in result["users"]:
        print("  -", email)
    print("Mot de passe commun (affiché une seule fois) :", password)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
