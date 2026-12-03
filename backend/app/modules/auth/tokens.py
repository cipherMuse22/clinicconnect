import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token
from app.modules.accounts.models import Patient, Staff
from app.modules.auth.models import RefreshToken

BAD_REFRESH = HTTPException(status.HTTP_401_UNAUTHORIZED, "Your session has expired. Please sign in again.")


def _hash(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(d: datetime) -> datetime:
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)  # SQLite returns naive datetimes


def _issue(db: Session, account_type: str, account_id: int, family_id: str) -> str:
    raw = secrets.token_urlsafe(48)
    db.add(
        RefreshToken(
            token_hash=_hash(raw),
            family_id=family_id,
            account_type=account_type,
            account_id=account_id,
            expires_at=_now() + timedelta(days=get_settings().refresh_token_days),
        )
    )
    return raw


def start_session(db: Session, account_type: str, account_id: int) -> dict:
    """Called after a successful login or registration. Returns the fields of TokenResponse."""
    refresh = _issue(db, account_type, account_id, secrets.token_hex(16))
    db.commit()
    return {
        "access_token": create_access_token(account_id, account_type),
        "refresh_token": refresh,
        "expires_in": get_settings().access_token_minutes * 60,
    }


def revoke_family(db: Session, family_id: str) -> None:
    db.execute(
        update(RefreshToken).where(RefreshToken.family_id == family_id, RefreshToken.revoked_at.is_(None)).values(revoked_at=_now())
    )


def revoke_all_for(db: Session, account_type: str, account_id: int) -> None:
    """Sign the account out everywhere (used after a password reset)."""
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.account_type == account_type, RefreshToken.account_id == account_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=_now())
    )


def rotate(db: Session, raw: str) -> dict:
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == _hash(raw)))
    if row is None:
        raise BAD_REFRESH
    if row.revoked_at is not None:
        # An already-used token came back: someone may have copied it. Kill every token from that login.
        revoke_family(db, row.family_id)
        db.commit()
        raise BAD_REFRESH
    if _aware(row.expires_at) < _now():
        raise BAD_REFRESH
    model = Staff if row.account_type == "staff" else Patient
    account = db.get(model, row.account_id)
    if account is None or account.account_status != "active":
        revoke_family(db, row.family_id)
        db.commit()
        raise BAD_REFRESH
    row.revoked_at = _now()
    new_raw = _issue(db, row.account_type, row.account_id, row.family_id)
    db.commit()
    return {
        "access_token": create_access_token(row.account_id, row.account_type),
        "refresh_token": new_raw,
        "expires_in": get_settings().access_token_minutes * 60,
    }


def logout(db: Session, raw: str) -> None:
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == _hash(raw)))
    if row is not None:
        revoke_family(db, row.family_id)
        db.commit()
