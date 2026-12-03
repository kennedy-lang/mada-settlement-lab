"""Accusé de réception signé (US-15) et vérification."""
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..audit import get_key, record_event
from ..audit_chain import canonical_json, iso_utc
from ..db import get_db
from ..models import FinancialRecord, Organization, Submission, User
from ..receipt_doc import RECEIPT_PURPOSE, build_receipt
from ..security import can_access_submission, get_current_user
from ..signing import sign_document, verify_document
from .submissions import _get_accessible_submission

router = APIRouter()
MAX_RECEIPT_CHARS = 10_000


class ReceiptVerifyRequest(BaseModel):
    receipt: dict[str, Any]
    signature: dict[str, Any]


@router.get("/{submission_id}/receipt")
def get_receipt(
    submission_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    s = _get_accessible_submission(db, submission_id, user)
    uid, sid = user.id, s.id
    org = db.get(Organization, s.organization_id) if s.organization_id else None
    count = db.scalar(select(func.count()).select_from(FinancialRecord).where(FinancialRecord.submission_id == sid)) or 0
    document = build_receipt(
        submission=s, organization_code=None if org is None else org.code,
        records_count=count, issued_at=datetime.now(timezone.utc),
    )
    signature = sign_document(get_key(), RECEIPT_PURPOSE, document)
    record_event(
        db, action="RECEIPT_ISSUED", resource_type="submission", resource_id=str(sid), actor_id=uid,
        payload={"checksum": document["checksum_sha256"], "status": document["status"]},
    )
    return {"receipt": document, "signature": signature}


@router.post("/receipt/verify")
def verify_receipt(
    payload: ReceiptVerifyRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Vérifie la signature, puis la concordance avec le dépôt (réservé à qui peut le consulter)."""
    if len(canonical_json(payload.receipt)) > MAX_RECEIPT_CHARS:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Accusé trop volumineux")
    value = str(payload.signature.get("value", ""))
    if not verify_document(get_key(), RECEIPT_PURPOSE, payload.receipt, value):
        return {"signature_valid": False, "matches_record": None}

    try:
        sid = uuid.UUID(str(payload.receipt.get("submission_id")))
    except ValueError:
        return {"signature_valid": True, "matches_record": False}
    s = db.get(Submission, sid)
    if s is None or not can_access_submission(user, s):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Déclaration introuvable")
    org = db.get(Organization, s.organization_id) if s.organization_id else None
    matches = (
        payload.receipt.get("checksum_sha256") == s.checksum
        and payload.receipt.get("filename") == s.filename
        and payload.receipt.get("organization_code") == (None if org is None else org.code)
        and payload.receipt.get("received_at") == iso_utc(s.received_at)
    )
    return {"signature_valid": True, "matches_record": matches}
