from apps.api.audit import get_key
from apps.api.signing import verify_document


def _setup(make_org, make_user, auth, upload, valid_csv):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    make_user("decl.b@test.local", "declarant", make_org("BANK-B"))
    make_user("auditeur@test.local", "auditeur")
    make_user("analyste@test.local", "analyste")
    a = auth("decl.a@test.local")
    return a, upload(a, valid_csv).json()["id"]


def test_receipt_is_signed_and_describes_the_submission(client, make_org, make_user, auth, upload, valid_csv):
    a, sid = _setup(make_org, make_user, auth, upload, valid_csv)
    r = client.get(f"/submissions/{sid}/receipt", headers=a)
    assert r.status_code == 200, r.text
    doc, sig = r.json()["receipt"], r.json()["signature"]
    assert doc["submission_id"] == sid and doc["organization_code"] == "BANK-A"
    assert doc["records_consolidated"] == 3 and doc["status"] == "CONSOLIDE"
    assert len(doc["checksum_sha256"]) == 64
    assert verify_document(get_key(), "receipt-v1", doc, sig["value"])


def test_receipt_verification_endpoint(client, make_org, make_user, auth, upload, valid_csv):
    a, sid = _setup(make_org, make_user, auth, upload, valid_csv)
    body = client.get(f"/submissions/{sid}/receipt", headers=a).json()
    ok = client.post("/submissions/receipt/verify", headers=a, json=body)
    assert ok.json() == {"signature_valid": True, "matches_record": True}

    forged = {"receipt": {**body["receipt"], "checksum_sha256": "0" * 64}, "signature": body["signature"]}
    bad = client.post("/submissions/receipt/verify", headers=a, json=forged)
    assert bad.json() == {"signature_valid": False, "matches_record": None}

    b = auth("decl.b@test.local")
    assert client.post("/submissions/receipt/verify", headers=b, json=body).status_code == 404


def test_receipt_access_rules_and_audit(client, make_org, make_user, auth, upload, valid_csv, db_exec):
    a, sid = _setup(make_org, make_user, auth, upload, valid_csv)
    assert client.get(f"/submissions/{sid}/receipt", headers=auth("decl.b@test.local")).status_code == 404
    assert client.get(f"/submissions/{sid}/receipt", headers=auth("analyste@test.local")).status_code == 200
    assert client.get(f"/submissions/{sid}/receipt").status_code == 401
    assert db_exec("SELECT COUNT(*) FROM audit_events WHERE action='RECEIPT_ISSUED'")[0][0] == 1


def test_audit_report_is_signed_and_includes_chain_verification(client, make_org, make_user, auth, upload, valid_csv, db_exec):
    a, _ = _setup(make_org, make_user, auth, upload, valid_csv)
    aud = auth("auditeur@test.local")
    r = client.get("/audit/report", headers=aud)
    assert r.status_code == 200, r.text
    report, sig = r.json()["report"], r.json()["signature"]
    assert report["verification"]["ok"] is True
    assert report["range"]["count"] == len(report["events"]) > 0
    assert verify_document(get_key(), "audit-report-v1", report, sig["value"])
    assert not verify_document(get_key(), "receipt-v1", report, sig["value"])
    assert db_exec("SELECT COUNT(*) FROM audit_events WHERE action='AUDIT_REPORT_EXPORTED'")[0][0] == 1


def test_audit_report_flags_tampering(client, make_org, make_user, auth, upload, valid_csv, db_exec):
    _setup(make_org, make_user, auth, upload, valid_csv)
    aud = auth("auditeur@test.local")
    db_exec("UPDATE audit_events SET action = action || '_X' WHERE seq = 2")
    v = client.get("/audit/report", headers=aud).json()["report"]["verification"]
    assert v["ok"] is False and v["break_seq"] == 2


def test_audit_report_roles(client, make_org, make_user, auth, upload, valid_csv):
    a, _ = _setup(make_org, make_user, auth, upload, valid_csv)
    for path in ("/audit/report", "/audit/report/csv"):
        assert client.get(path, headers=a).status_code == 403
        assert client.get(path, headers=auth("analyste@test.local")).status_code == 403
        assert client.get(path).status_code == 401


def test_audit_csv_export(client, make_org, make_user, auth, upload, valid_csv):
    _setup(make_org, make_user, auth, upload, valid_csv)
    aud = auth("auditeur@test.local")
    r = client.get("/audit/report/csv", headers=aud, params={"from_seq": 2, "to_seq": 3})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert r.content.startswith(b"\xef\xbb\xbf")
    lines = r.content.decode("utf-8-sig").strip().splitlines()
    assert lines[0].startswith("seq,timestamp") and len(lines) == 3
