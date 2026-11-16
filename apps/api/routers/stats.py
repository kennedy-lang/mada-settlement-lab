"""Statistiques du tableau de bord (calculées en SQL, isolées par organisation)."""
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import FinancialRecord, Submission, User
from ..models import ValidationError as ValidationErrorRow
from ..security import READ_ALL_ROLES, get_current_user

router = APIRouter()
PENDING = ("RECU", "EN_VALIDATION")


@router.get("/overview")
def overview(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Synthèse : dépôts par statut, taux de rejet, lignes consolidées, règles en erreur."""
    scoped = user.role not in READ_ALL_ROLES
    if scoped and user.organization_id is None:
        return {"scope": "organization", "by_status": {}, "total": 0,
                "rejection_rate_pct": None, "records_total": 0, "top_rules": []}

    by_status_q = select(Submission.status, func.count()).group_by(Submission.status)
    records_q = select(func.count()).select_from(FinancialRecord)
    rules_q = (
        select(ValidationErrorRow.rule_code, func.count().label("n"))
        .select_from(ValidationErrorRow)
        .join(Submission, Submission.id == ValidationErrorRow.submission_id)
        .group_by(ValidationErrorRow.rule_code)
        .order_by(func.count().desc())
        .limit(8)
    )
    if scoped:
        by_status_q = by_status_q.where(Submission.organization_id == user.organization_id)
        records_q = records_q.where(FinancialRecord.organization_id == user.organization_id)
        rules_q = rules_q.where(Submission.organization_id == user.organization_id)

    by_status = {s: n for s, n in db.execute(by_status_q).all()}
    total = sum(by_status.values())
    processed = total - sum(by_status.get(s, 0) for s in PENDING)
    rejected = by_status.get("REJETE", 0)
    return {
        "scope": "organization" if scoped else "all",
        "by_status": by_status,
        "total": total,
        "rejection_rate_pct": round(rejected / processed * 100, 1) if processed else None,
        "records_total": db.scalar(records_q) or 0,
        "top_rules": [{"rule_code": r, "count": n} for r, n in db.execute(rules_q).all()],
    }
