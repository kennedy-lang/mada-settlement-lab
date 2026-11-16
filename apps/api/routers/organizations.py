"""Annuaire des organisations (lecture seule, hors déclarants)."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Organization, User
from ..security import READ_ALL_ROLES, require_role

router = APIRouter()


@router.get("/")
def list_organizations(
    db: Session = Depends(get_db),
    _user: User = Depends(require_role(*READ_ALL_ROLES)),
):
    rows = db.scalars(select(Organization).order_by(Organization.code)).all()
    return [{"id": o.id, "code": o.code, "name": o.name, "status": o.status} for o in rows]
