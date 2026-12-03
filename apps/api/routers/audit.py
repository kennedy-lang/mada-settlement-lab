"""Consultation, vérification et rapport du journal d'audit (rôles auditeur et admin)."""
import json
import time
from dataclasses import asdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..audit import get_key, iter_events, record_event
from ..audit_chain import GENESIS_HASH, iso_utc, verify_chain
from ..db import get_db
from ..exports import events_to_csv
from ..models import AuditEvent, User
from ..security import require_role
from ..signing import sign_document

router = APIRouter()
AUDIT_ROLES = ("auditeur", "admin")
MAX_REPORT_EVENTS = 10_000
REPORT_PURPOSE = "audit-report-v1"


def _payload(text: str):
    try:
        return json.loads(text)
    except ValueError:
        return text


def _range_query(from_seq: int | None, to_seq: int | None):
    q = select(AuditEvent).order_by(AuditEvent.seq)
    if from_seq is not None:
        q = q.where(AuditEvent.seq >= from_seq)
    if to_seq is not None:
        q = q.where(AuditEvent.seq <= to_seq)
    return q


@router.get("/events")
def list_events(
    action: str | None = None,
    before_seq: int | None = None,
    limit: int = 50,
    db: Session = Depends(get_db),
    _user: User = Depends(require_role(*AUDIT_ROLES)),
):
    """Evenements du plus recent au plus ancien."""
    limit = max(1, min(limit, 200))
    q = select(AuditEvent).order_by(AuditEvent.seq.desc()).limit(limit)
    if action:
        q = q.where(AuditEvent.action == action.upper())
    if before_seq is not None:
        q = q.where(AuditEvent.seq < before_seq)
    return [
        {
            "seq": e.seq, "timestamp": e.timestamp, "actor_id": e.actor_id, "action": e.action,
            "resource_type": e.resource_type, "resource_id": e.resource_id, "outcome": e.outcome,
            "payload": _payload(e.payload), "event_hash": e.event_hash,
        }
        for e in db.scalars(q).all()
    ]


@router.get("/head")
def head(db: Session = Depends(get_db), _user: User = Depends(require_role(*AUDIT_ROLES))):
    """Tete de chaine : a conserver hors de la base comme ancre de confiance."""
    last = db.scalar(select(AuditEvent).order_by(AuditEvent.seq.desc()).limit(1))
    if last is None:
        return {"seq": 0, "event_hash": GENESIS_HASH}
    return {"seq": last.seq, "event_hash": last.event_hash, "timestamp": last.timestamp}


@router.get("/verify")
def verify(
    expect_seq: int | None = None,
    expect_hash: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(require_role(*AUDIT_ROLES)),
):
    if (expect_seq is None) != (expect_hash is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "expect_seq et expect_hash vont ensemble")
    uid = user.id
    start = time.perf_counter()
    result = verify_chain(iter_events(db), get_key(), expect_seq, expect_hash)
    elapsed = time.perf_counter() - start
    record_event(
        db, action="AUDIT_VERIFIED", resource_type="audit_log", actor_id=uid,
        outcome="SUCCESS" if result.ok else "FAILURE",
        payload={"ok": result.ok, "count": result.count, "break_seq": result.break_seq},
    )
    return {**asdict(result), "duration_s": round(elapsed, 3)}


@router.get("/report")
def report(
    from_seq: int | None = Query(None, ge=1),
    to_seq: int | None = Query(None, ge=1),
    limit: int = Query(5000, ge=1, le=MAX_REPORT_EVENTS),
    db: Session = Depends(get_db),
    user: User = Depends(require_role(*AUDIT_ROLES)),
):
    """Rapport d'audit signé : vérification de la chaîne, synthèse et événements de la plage."""
    uid, email = user.id, user.email
    key = get_key()
    start = time.perf_counter()
    result = verify_chain(iter_events(db), key)
    elapsed = round(time.perf_counter() - start, 3)

    rows = db.scalars(_range_query(from_seq, to_seq).limit(limit + 1)).all()
    truncated = len(rows) > limit
    rows = rows[:limit]
    by_action: dict[str, int] = {}
    by_outcome: dict[str, int] = {}
    for e in rows:
        by_action[e.action] = by_action.get(e.action, 0) + 1
        by_outcome[e.outcome] = by_outcome.get(e.outcome, 0) + 1

    document = {
        "report_version": 1,
        "generated_at": iso_utc(datetime.now(timezone.utc)),
        "generated_by": {"user_id": str(uid), "email": email},
        "verification": {
            "ok": result.ok, "events_verified": result.count, "break_seq": result.break_seq,
            "reason": result.reason, "head_seq": result.head_seq, "head_hash": result.head_hash,
            "duration_s": elapsed,
        },
        "range": {
            "from_seq": rows[0].seq if rows else None, "to_seq": rows[-1].seq if rows else None,
            "count": len(rows), "truncated": truncated,
        },
        "summary": {"by_action": by_action, "by_outcome": by_outcome},
        "events": [
            {
                "seq": e.seq, "timestamp": iso_utc(e.timestamp),
                "actor_id": None if e.actor_id is None else str(e.actor_id), "action": e.action,
                "resource_type": e.resource_type, "resource_id": e.resource_id, "outcome": e.outcome,
                "payload": _payload(e.payload), "event_hash": e.event_hash,
            }
            for e in rows
        ],
    }
    signature = sign_document(key, REPORT_PURPOSE, document)
    record_event(
        db, action="AUDIT_REPORT_EXPORTED", resource_type="audit_log", actor_id=uid,
        payload={"format": "json", "events": len(document["events"]), "chain_ok": result.ok},
    )
    return {"report": document, "signature": signature}


@router.get("/report/csv")
def report_csv(
    from_seq: int | None = Query(None, ge=1),
    to_seq: int | None = Query(None, ge=1),
    db: Session = Depends(get_db),
    user: User = Depends(require_role(*AUDIT_ROLES)),
):
    uid = user.id
    rows = db.scalars(_range_query(from_seq, to_seq).limit(MAX_REPORT_EVENTS)).all()
    content = ("\ufeff" + events_to_csv(rows)).encode("utf-8")  # BOM : Excel lit l'UTF-8
    count = len(rows)
    record_event(
        db, action="AUDIT_REPORT_EXPORTED", resource_type="audit_log", actor_id=uid,
        payload={"format": "csv", "events": count},
    )
    return Response(
        content=content, media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="audit-events.csv"', "Cache-Control": "no-store"},
    )
