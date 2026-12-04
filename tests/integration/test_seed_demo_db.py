from apps.api.db import SessionLocal
from apps.api.seed_demo import seed

PASSWORD = "Mot-De-Passe-Demo-1"


def test_seed_is_idempotent_and_audited(db_exec):
    with SessionLocal() as db:
        first = seed(db, PASSWORD)
    with SessionLocal() as db:
        second = seed(db, PASSWORD)
    assert len(first["users"]) == 5 and len(first["organizations"]) == 2
    assert second == {"organizations": [], "users": []}
    assert db_exec("SELECT COUNT(*) FROM users")[0][0] == 5
    assert db_exec("SELECT COUNT(*) FROM audit_events WHERE action IN ('USER_CREATED','ORGANIZATION_CREATED')")[0][0] == 7


def test_seeded_accounts_can_log_in(client):
    with SessionLocal() as db:
        seed(db, PASSWORD)
    for email in ("admin@msl.local", "decl.a@msl.local", "auditeur@msl.local"):
        r = client.post("/auth/login", data={"username": email, "password": PASSWORD})
        assert r.status_code == 200, email
