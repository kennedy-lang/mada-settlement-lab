from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..audit import record_event
from ..db import get_db
from ..models import User
from ..rate_limit import login_key, login_limiter
from ..security import create_access_token, hash_password, verify_password

router = APIRouter()

# On vérifie toujours un mot de passe, même si l'e-mail est inconnu, pour que le temps de
# réponse ne révèle pas l'existence d'un compte.
_DUMMY_HASH = hash_password("mot-de-passe-factice-pour-egaliser-le-temps")
MAX_PASSWORD_LEN = 128


@router.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    email = form_data.username[:200]
    password = form_data.password[:MAX_PASSWORD_LEN]
    key = login_key(email)

    wait = login_limiter.retry_after(key)
    if wait > 0:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Trop de tentatives de connexion. Réessayez plus tard.",
            headers={"Retry-After": str(wait)},
        )

    user = db.scalar(select(User).where(User.email == email))
    user_id = None if user is None else user.id
    password_ok = verify_password(password, user.password_hash if user else _DUMMY_HASH)

    if user is None or not password_ok:
        locked = login_limiter.register_failure(key)
        record_event(
            db, action="LOGIN_FAILED", resource_type="user",
            resource_id=None if user_id is None else str(user_id),
            outcome="FAILURE", payload={"email": email, "reason": "bad_credentials"},
        )
        if locked:  # un seul événement au déclenchement, pas un par tentative bloquée
            record_event(
                db, action="LOGIN_LOCKED", resource_type="user",
                resource_id=None if user_id is None else str(user_id),
                outcome="DENIED", payload={"email": email, "reason": "too_many_failures"},
            )
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email ou mot de passe incorrect")

    role, inactive = user.role, not user.active
    if inactive:
        record_event(
            db, action="LOGIN_FAILED", resource_type="user", resource_id=str(user_id),
            actor_id=user_id, outcome="FAILURE", payload={"email": email, "reason": "inactive"},
        )
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Compte désactivé")

    token = create_access_token(subject=str(user_id), role=role)
    login_limiter.reset(key)
    record_event(
        db, action="LOGIN_SUCCESS", resource_type="user", resource_id=str(user_id),
        actor_id=user_id, payload={"role": role},
    )
    return {"access_token": token, "token_type": "bearer"}
