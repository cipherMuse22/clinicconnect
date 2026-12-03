import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.audit import write_audit
from app.core.config import get_settings
from app.core.email import send_email
from app.core.security import hash_password
from app.modules.accounts.models import Patient, Staff
from app.modules.auth import tokens
from app.modules.auth.models import PasswordReset

# No 0/O/1/I so the code is easy to read out or type from an email.
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
BAD_CODE = HTTPException(status.HTTP_400_BAD_REQUEST, "That code is wrong or has expired. Request a new one.")


def _hash(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _find(db: Session, account_type: str, email: str):
    model = Staff if account_type == "staff" else Patient
    acct = db.scalar(select(model).where(model.email == email.lower()))
    return acct if acct is not None and acct.account_status == "active" else None


def _account_id(acct) -> int:
    return acct.staff_id if isinstance(acct, Staff) else acct.patient_id


def request_reset(db: Session, account_type: str, email: str) -> None:
    """Always succeeds from the caller's point of view, so nobody can use this to find out who has an account."""
    acct = _find(db, account_type, email)
    if acct is None:
        return
    aid = _account_id(acct)
    db.execute(
        update(PasswordReset)
        .where(PasswordReset.account_type == account_type, PasswordReset.account_id == aid, PasswordReset.used_at.is_(None))
        .values(used_at=_now())
    )  # older codes stop working
    code = "".join(secrets.choice(ALPHABET) for _ in range(10))
    minutes = get_settings().password_reset_minutes
    db.add(PasswordReset(token_hash=_hash(code), account_type=account_type, account_id=aid, expires_at=_now() + timedelta(minutes=minutes)))
    db.commit()
    send_email(
        acct.email,
        "Reset your ClinicConnect password",
        f"Your reset code is {code}. It works once and expires in {minutes} minutes. If you did not ask for this, ignore this email.",
    )


def confirm_reset(db: Session, account_type: str, email: str, code: str, new_password: str, ip: str | None) -> None:
    acct = _find(db, account_type, email)
    if acct is None:
        raise BAD_CODE
    aid = _account_id(acct)
    row = db.scalar(
        select(PasswordReset).where(
            PasswordReset.token_hash == _hash(code.strip().upper().replace(" ", "").replace("-", "")),
            PasswordReset.account_type == account_type,
            PasswordReset.account_id == aid,
        )
    )
    if row is None or row.used_at is not None:
        raise BAD_CODE
    expires = row.expires_at if row.expires_at.tzinfo else row.expires_at.replace(tzinfo=timezone.utc)  # SQLite is naive
    if expires < _now():
        raise BAD_CODE
    acct.password_hash = hash_password(new_password)
    row.used_at = _now()
    tokens.revoke_all_for(db, account_type, aid)  # sign out every device
    write_audit(
        db,
        actor_staff_id=aid if account_type == "staff" else None,
        action=f"{account_type}.password_reset_completed",
        entity_type=account_type,
        entity_id=aid,
        details={"email": acct.email},
        ip_address=ip,
    )
    db.commit()
