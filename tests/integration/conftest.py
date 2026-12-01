"""Fixtures d'intégration : API réelle + PostgreSQL réel (stockage objet simulé en mémoire)."""
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import make_url

DATA = Path(__file__).resolve().parents[2] / "data" / "synthetic"
PASSWORD = "Password-Test-12345"


def pytest_collection_modifyitems(config, items):
    if os.getenv("RUN_INTEGRATION") == "1":
        return
    skip = pytest.mark.skip(reason="intégration : définir RUN_INTEGRATION=1 et pointer DATABASE_URL vers une base *_test")
    for item in items:
        if "integration" in item.path.parts:
            item.add_marker(skip)


@pytest.fixture(autouse=True)
def _clean_database():
    from apps.api.config import get_settings
    from apps.api.db import engine
    from apps.api.rate_limit import login_limiter

    name = make_url(get_settings().DATABASE_URL).database or ""
    if not name.endswith("_test"):
        pytest.exit(f"Refus : '{name}' n'est pas une base de test (nom en _test requis).", returncode=2)
    with engine.begin() as conn:
        conn.execute(text(
            "TRUNCATE audit_events, financial_records, validation_errors, submissions, users, organizations "
            "RESTART IDENTITY CASCADE"
        ))
    login_limiter.reset_all()
    yield


@pytest.fixture(autouse=True)
def fake_storage(monkeypatch):
    store: dict[str, bytes] = {}
    monkeypatch.setattr("apps.api.routers.submissions.upload_file", lambda content, key: store.__setitem__(key, content))
    monkeypatch.setattr("apps.api.routers.submissions.download_file", lambda key: store[key])
    return store


@pytest.fixture
def client():
    from apps.api.main import app

    return TestClient(app)


@pytest.fixture
def password():
    return PASSWORD


@pytest.fixture
def make_org():
    def _make(code):
        from apps.api.db import SessionLocal
        from apps.api.models import Organization

        with SessionLocal() as db:
            org = Organization(code=code, name=f"Banque {code}")
            db.add(org)
            db.commit()
            db.refresh(org)
            return org.id

    return _make


@pytest.fixture
def make_user():
    def _make(email, role, org_id=None, password=PASSWORD):
        from apps.api.db import SessionLocal
        from apps.api.models import User
        from apps.api.security import hash_password

        with SessionLocal() as db:
            user = User(email=email, full_name=email.split("@")[0], role=role,
                        organization_id=org_id, password_hash=hash_password(password))
            db.add(user)
            db.commit()
            db.refresh(user)
            return user.id

    return _make


@pytest.fixture
def auth(client):
    def _auth(email, password=PASSWORD):
        r = client.post("/auth/login", data={"username": email, "password": password})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    return _auth


@pytest.fixture
def upload(client):
    def _upload(headers, content, name="declaration.csv"):
        return client.post("/submissions/", headers=headers, files={"file": (name, content, "text/csv")})

    return _upload


@pytest.fixture
def db_exec():
    def _exec(query, **params):
        from apps.api.db import engine

        with engine.begin() as conn:
            result = conn.execute(text(query), params)
            return result.fetchall() if result.returns_rows else None

    return _exec


@pytest.fixture
def valid_csv():
    return (DATA / "valid" / "declaration_2026_01.csv").read_bytes()


@pytest.fixture
def invalid_csv():
    return (DATA / "invalid" / "business_errors.csv").read_bytes()
