from decimal import Decimal

import pytest


def test_full_flow_upload_validate_consolidate(client, make_org, make_user, auth, upload, valid_csv):
    org = make_org("BANK-A")
    make_user("decl.a@test.local", "declarant", org)
    make_user("analyste@test.local", "analyste")
    a = auth("decl.a@test.local")

    r = upload(a, valid_csv)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["status"] == "CONSOLIDE"
    assert body["records_consolidated"] == 3
    assert body["error_count"] == 0

    rows = client.get("/records/", headers=a).json()
    assert {x["indicator_code"] for x in rows} == {"DEPOSITS", "LOANS", "NPL_RATIO"}
    deposits = next(x for x in rows if x["indicator_code"] == "DEPOSITS")
    assert Decimal(deposits["amount"]) == Decimal("1500000.50")

    assert client.get(f"/submissions/{body['id']}", headers=a).json()["status"] == "CONSOLIDE"
    quality = client.get(f"/submissions/{body['id']}/quality", headers=a).json()
    assert quality["conforme"] is True and quality["anomalies"] == 0

    summary = client.get("/records/summary", headers=auth("analyste@test.local")).json()
    ratio = next(s for s in summary if s["indicator_code"] == "NPL_RATIO")
    assert ratio["total"] is None  # un ratio ne s'additionne pas


def test_invalid_file_is_rejected_with_a_report_and_nothing_is_consolidated(
    client, make_org, make_user, auth, upload, invalid_csv, db_exec
):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    a = auth("decl.a@test.local")
    r = upload(a, invalid_csv)
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "REJETE" and body["error_count"] == 5
    errors = client.get(f"/submissions/{body['id']}/errors", headers=a).json()["errors"]
    assert [e["row_number"] for e in errors] == [3, 4, 5, 6, 7]
    assert db_exec("SELECT COUNT(*) FROM financial_records")[0][0] == 0


def test_duplicate_detection_is_per_organization(make_org, make_user, auth, upload, valid_csv):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    make_user("decl.b@test.local", "declarant", make_org("BANK-B"))
    a, b = auth("decl.a@test.local"), auth("decl.b@test.local")
    assert upload(a, valid_csv).status_code == 201
    assert upload(a, valid_csv).status_code == 409
    assert upload(b, valid_csv).status_code == 201


def test_other_organization_gets_404_and_each_denial_is_audited(
    client, make_org, make_user, auth, upload, valid_csv, db_exec
):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    make_user("decl.b@test.local", "declarant", make_org("BANK-B"))
    a, b = auth("decl.a@test.local"), auth("decl.b@test.local")
    sid = upload(a, valid_csv).json()["id"]

    for suffix in ("", "/errors", "/quality"):
        assert client.get(f"/submissions/{sid}{suffix}", headers=b).status_code == 404
    assert client.get(f"/submissions/{sid}", headers=a).status_code == 200
    assert client.get("/submissions/", headers=b).json() == []
    assert client.get("/records/", headers=b).json() == []
    assert db_exec("SELECT COUNT(*) FROM audit_events WHERE action='ACCESS_DENIED'")[0][0] == 3


def test_roles_are_enforced(client, make_org, make_user, auth, upload, valid_csv):
    make_user("decl@test.local", "declarant", make_org("BANK-A"))
    make_user("analyste@test.local", "analyste")
    make_user("auditeur@test.local", "auditeur")
    decl, ana, aud = auth("decl@test.local"), auth("analyste@test.local"), auth("auditeur@test.local")

    assert upload(ana, valid_csv).status_code == 403
    assert client.post("/admin/users", headers=decl, json={}).status_code == 403
    assert client.post("/admin/users", headers=aud, json={}).status_code == 403
    assert client.get("/organizations/", headers=decl).status_code == 403
    assert client.get("/organizations/", headers=ana).status_code == 200
    assert client.get("/audit/events", headers=decl).status_code == 403
    assert client.get("/audit/events", headers=ana).status_code == 403
    assert client.get("/audit/events", headers=aud).status_code == 200
    assert client.get("/stats/overview", headers=decl).status_code == 200


def test_admin_creates_an_organization_and_a_user_who_can_log_in(client, make_user, auth):
    make_user("admin@test.local", "admin")
    ad = auth("admin@test.local")
    r = client.post("/admin/organizations", headers=ad, json={"code": "BANK-C", "name": "Banque C"})
    assert r.status_code == 201
    org_id = r.json()["id"]
    assert client.post("/admin/organizations", headers=ad, json={"code": "BANK-C", "name": "Autre"}).status_code == 409

    user = {"email": "new@test.local", "full_name": "Nouveau", "password": "Mot-De-Passe-Long-1",
            "role": "declarant", "organization_id": org_id}
    assert client.post("/admin/users", headers=ad, json=user).status_code == 201
    assert client.post("/admin/users", headers=ad, json={**user, "organization_id": None, "email": "x@test.local"}).status_code == 422

    listing = client.get("/admin/users", headers=ad)
    assert "password" not in listing.text  # aucun hash n'est exposé
    login = client.post("/auth/login", data={"username": "new@test.local", "password": "Mot-De-Passe-Long-1"})
    assert login.status_code == 200


def test_consolidation_is_idempotent_even_when_replayed(client, make_org, make_user, auth, upload, valid_csv, db_exec):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    make_user("admin@test.local", "admin")
    sid = upload(auth("decl.a@test.local"), valid_csv).json()["id"]
    # on simule un redémarrage en cours de route : le dépôt repasse à ACCEPTE alors que les lignes existent
    db_exec("UPDATE submissions SET status='ACCEPTE' WHERE id = CAST(:i AS uuid)", i=sid)

    r = client.post(f"/submissions/{sid}/consolidate", headers=auth("admin@test.local"))
    assert r.status_code == 200
    assert r.json()["status"] == "CONSOLIDE" and r.json()["inserted"] == 0
    assert db_exec("SELECT COUNT(*) FROM financial_records")[0][0] == 3


def _setup_audit_activity(client, make_org, make_user, auth, upload, valid_csv):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    make_user("auditeur@test.local", "auditeur")
    upload(auth("decl.a@test.local"), valid_csv)
    return auth("auditeur@test.local")


def test_audit_chain_is_valid_after_real_activity(client, make_org, make_user, auth, upload, valid_csv):
    aud = _setup_audit_activity(client, make_org, make_user, auth, upload, valid_csv)
    result = client.get("/audit/verify", headers=aud).json()
    assert result["ok"] is True and result["count"] >= 5


@pytest.mark.parametrize("sql, seq, reason", [
    ("UPDATE audit_events SET action = action || '_X' WHERE seq = 2", 2, "EVENT_HASH_MISMATCH"),
    ("UPDATE audit_events SET payload = payload || ' ' WHERE seq = 3", 3, "PAYLOAD_HASH_MISMATCH"),
    ("DELETE FROM audit_events WHERE seq = 3", 3, "SEQUENCE_GAP"),
])
def test_tampering_is_detected_with_the_break_index(
    client, make_org, make_user, auth, upload, valid_csv, db_exec, sql, seq, reason
):
    aud = _setup_audit_activity(client, make_org, make_user, auth, upload, valid_csv)
    assert client.get("/audit/verify", headers=aud).json()["ok"] is True
    db_exec(sql)
    result = client.get("/audit/verify", headers=aud).json()
    assert result["ok"] is False
    assert result["break_seq"] == seq and result["reason"] == reason


def test_truncation_is_detected_with_an_external_anchor(client, make_org, make_user, auth, upload, valid_csv, db_exec):
    aud = _setup_audit_activity(client, make_org, make_user, auth, upload, valid_csv)
    head = client.get("/audit/head", headers=aud).json()
    db_exec("DELETE FROM audit_events WHERE seq = :s", s=head["seq"])
    # la vérification par l'API écrit elle-même un événement : on teste donc avec l'ancre en premier
    result = client.get("/audit/verify", headers=aud,
                        params={"expect_seq": head["seq"], "expect_hash": head["event_hash"]}).json()
    assert result["ok"] is False and result["reason"] == "TRUNCATED"
