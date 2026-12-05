from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.audit import write_audit
from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.core.deps import get_current_staff
from app.core.ratelimit import RateLimiter
from app.db.session import get_db
from app.modules.accounts.models import Staff
from app.modules.admin.router import StaffOut
from app.modules.auth import reset, service, tokens
from app.modules.auth.schemas import (
    ChangePassword,
    LoginRequest,
    MembershipOut,
    PatientRegister,
    RefreshRequest,
    RegisterResponse,
    SignInResponse,
    ResetConfirm,
    ResetRequest,
    TokenResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])

_s = get_settings()
_window = _s.login_window_minutes * 60
login_limiter = RateLimiter(_s.login_max_failures, _window)  # per email + address
ip_limiter = RateLimiter(_s.login_ip_max_failures, _window)  # per address, stops one machine trying many emails
reset_email_limiter = RateLimiter(_s.reset_max_requests_per_hour, 3600)
reset_ip_limiter = RateLimiter(_s.reset_max_requests_per_hour * 5, 3600)
confirm_limiter = RateLimiter(_s.login_max_failures, _window)


def reset_limits() -> None:
    """Used by the tests."""
    for lim in (login_limiter, ip_limiter, reset_email_limiter, reset_ip_limiter, confirm_limiter):
        lim.reset_all()


def _ip(request: Request) -> str:
    # Behind a reverse proxy, configure uvicorn with --proxy-headers so this is the real client address.
    return request.client.host if request.client else "unknown"


def _guarded_login(request: Request, kind: str, data: LoginRequest, authenticate, db: Session):
    ip, key = _ip(request), f"{kind}:{data.email.lower()}:{_ip(request)}"
    ip_limiter.check(ip)
    login_limiter.check(key)
    try:
        account = authenticate(db, data.email, data.password)
    except HTTPException as e:
        if e.status_code == status.HTTP_401_UNAUTHORIZED:
            login_limiter.hit(key)
            ip_limiter.hit(ip)
        raise
    login_limiter.clear(key)
    return account


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(data: PatientRegister, db: Session = Depends(get_db)):
    patient, membership = service.register_patient(db, data)
    return RegisterResponse(
        **tokens.start_session(db, "patient", patient.patient_id),
        membership=MembershipOut.model_validate(membership),
    )


@router.post("/login", response_model=TokenResponse)
def patient_login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    patient = _guarded_login(request, "patient", data, service.authenticate_patient, db)
    return TokenResponse(**tokens.start_session(db, "patient", patient.patient_id))


@router.post("/staff/login", response_model=TokenResponse)
def staff_login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    staff = _guarded_login(request, "staff", data, service.authenticate_staff, db)
    return TokenResponse(**tokens.start_session(db, "staff", staff.staff_id))


@router.post("/signin", response_model=SignInResponse)
def sign_in(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """One sign-in for the website: finds out whether the email belongs to a staff member or a patient.
    A wrong password is counted once (not once per account type), so patients are never locked out by the staff check."""
    ip, key = _ip(request), f"signin:{data.email.lower()}:{_ip(request)}"
    ip_limiter.check(ip)
    login_limiter.check(key)
    for kind, authenticate in (("staff", service.authenticate_staff), ("patient", service.authenticate_patient)):
        try:
            account = authenticate(db, data.email, data.password)
        except HTTPException as e:
            if e.status_code == status.HTTP_401_UNAUTHORIZED:
                continue
            raise
        login_limiter.clear(key)
        who = account.staff_id if kind == "staff" else account.patient_id
        return SignInResponse(**tokens.start_session(db, kind, who), kind=kind)
    login_limiter.hit(key)
    ip_limiter.hit(ip)
    raise service.BAD_LOGIN


@router.post("/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest, db: Session = Depends(get_db)):
    """Swap a refresh token for a new access token and a new refresh token. The old refresh token stops working."""
    return TokenResponse(**tokens.rotate(db, data.refresh_token))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(data: RefreshRequest, db: Session = Depends(get_db)):
    tokens.logout(db, data.refresh_token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/password-reset/request", status_code=status.HTTP_202_ACCEPTED)
def password_reset_request(data: ResetRequest, request: Request, db: Session = Depends(get_db)):
    """Emails a one-time code. The answer is the same whether or not the account exists."""
    ip, key = _ip(request), f"{data.account_type}:{data.email.lower()}"
    reset_ip_limiter.check(ip)
    reset_email_limiter.check(key)
    reset_ip_limiter.hit(ip)
    reset_email_limiter.hit(key)
    reset.request_reset(db, data.account_type, data.email)
    return {"message": "If that email has an account, we have sent a reset code. It expires in 30 minutes."}


@router.post("/password-reset/confirm", status_code=status.HTTP_204_NO_CONTENT)
def password_reset_confirm(data: ResetConfirm, request: Request, db: Session = Depends(get_db)):
    ip, key = _ip(request), f"{data.account_type}:{data.email.lower()}:{_ip(request)}"
    confirm_limiter.check(key)
    try:
        reset.confirm_reset(db, data.account_type, data.email, data.code, data.new_password, ip)
    except HTTPException as e:
        if e.status_code == status.HTTP_400_BAD_REQUEST:
            confirm_limiter.hit(key)
        raise
    confirm_limiter.clear(key)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/staff/me", response_model=StaffOut)
def staff_me(staff: Staff = Depends(get_current_staff)):
    """Who am I? The staff dashboard uses this to decide which menus to show (roles and branches)."""
    return staff


@router.post("/staff/change-password", status_code=status.HTTP_204_NO_CONTENT)
def staff_change_password(
    data: ChangePassword, request: Request, staff: Staff = Depends(get_current_staff), db: Session = Depends(get_db)
):
    """Signed-in staff change their own password. Every device is signed out afterwards."""
    ip = _ip(request)
    key = f"change:{staff.staff_id}"
    confirm_limiter.check(key)  # stops someone with a stolen session from guessing the current password
    if not verify_password(data.current_password, staff.password_hash):
        confirm_limiter.hit(key)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Your current password is not correct.")
    if data.new_password == data.current_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a new password that is different from the current one.")
    confirm_limiter.clear(key)
    staff.password_hash = hash_password(data.new_password)
    tokens.revoke_all_for(db, "staff", staff.staff_id)
    write_audit(db, actor_staff_id=staff.staff_id, action="staff.password_changed", entity_type="staff", entity_id=staff.staff_id, details={"email": staff.email}, ip_address=ip)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
