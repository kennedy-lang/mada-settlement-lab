import json
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from apps.api import doc_cli
from apps.api.exports import CSV_COLUMNS, csv_safe, events_to_csv
from apps.api.receipt_doc import build_receipt
from apps.api.signing import derive_key, sign_document, verify_document

DOC = {"b": 1, "a": ["x", {"c": None}]}


def test_roundtrip_ignores_key_order():
    sig = sign_document("cle", "receipt-v1", DOC)
    assert verify_document("cle", "receipt-v1", {"a": DOC["a"], "b": 1}, sig["value"])


def test_any_change_breaks_the_signature():
    sig = sign_document("cle", "receipt-v1", DOC)
    assert not verify_document("cle", "receipt-v1", {**DOC, "b": 2}, sig["value"])
    assert not verify_document("cle", "receipt-v1", {**DOC, "extra": 1}, sig["value"])


def test_purpose_and_key_are_separated():
    sig = sign_document("cle", "receipt-v1", DOC)
    assert not verify_document("cle", "audit-report-v1", DOC, sig["value"])
    assert not verify_document("autre", "receipt-v1", DOC, sig["value"])
    assert derive_key("cle", "receipt-v1") != derive_key("cle", "audit-report-v1")


@pytest.mark.parametrize("value", ["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"])
def test_csv_safe_neutralizes_formulas(value):
    assert csv_safe(value) == "'" + value


@pytest.mark.parametrize("value", ["texte", "", 12, None, "a=b"])
def test_csv_safe_leaves_normal_values(value):
    assert csv_safe(value) == value


def test_events_to_csv_has_header_and_safe_cells():
    ts = datetime(2026, 1, 1, tzinfo=timezone.utc)
    e = SimpleNamespace(seq=1, timestamp=ts, actor_id=None, action="LOGIN_FAILED", resource_type="user",
                        resource_id="=cmd", outcome="FAILURE", payload='{"a":1}', event_hash="h" * 64)
    lines = events_to_csv([e]).strip().split("\r\n")
    assert lines[0] == ",".join(CSV_COLUMNS)
    assert "'=cmd" in lines[1] and lines[1].startswith("1,2026-01-01")


def test_build_receipt_fields():
    sub = SimpleNamespace(id=uuid.uuid4(), filename="a.csv", checksum="c" * 64, status="CONSOLIDE",
                          received_at=datetime(2026, 1, 1, 8, tzinfo=timezone.utc), processed_at=None)
    doc = build_receipt(submission=sub, organization_code="BANK-A", records_count=3,
                        issued_at=datetime(2026, 1, 2, tzinfo=timezone.utc))
    assert doc["organization_code"] == "BANK-A" and doc["records_consolidated"] == 3
    assert doc["processed_at"] is None and doc["checksum_sha256"] == "c" * 64


def _write(tmp_path, data):
    p = tmp_path / "doc.json"
    p.write_text(json.dumps(data), encoding="utf-8")
    return p


def test_doc_cli_valid_then_tampered(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(doc_cli, "get_key", lambda: "cle-test")
    receipt = {"submission_id": "x", "status": "CONSOLIDE"}
    sig = sign_document("cle-test", "receipt-v1", receipt)
    path = _write(tmp_path, {"receipt": receipt, "signature": sig})
    assert doc_cli.main(["verify", str(path)]) == 0
    path = _write(tmp_path, {"receipt": {**receipt, "status": "REJETE"}, "signature": sig})
    assert doc_cli.main(["verify", str(path)]) == 1
    assert "cle-test" not in capsys.readouterr().out


def test_doc_cli_usage_errors(tmp_path, monkeypatch):
    monkeypatch.setattr(doc_cli, "get_key", lambda: "cle-test")
    bad = tmp_path / "bad.json"
    bad.write_text("pas du json", encoding="utf-8")
    assert doc_cli.main(["verify", str(bad)]) == 2
    assert doc_cli.main(["verify", str(tmp_path / "absent.json")]) == 2
    assert doc_cli.main(["verify", str(_write(tmp_path, {"autre": {}, "signature": {}}))]) == 2
