import logging
import re
from datetime import datetime, timedelta, timezone

from app.modules.auth.models import PasswordReset, RefreshToken
from tests.conftest import PATIENT, make_staff

API = "/api/v1"
STAFF = {"email": "nurse@clinic.example.com", "password": "StaffPass123!"}


def login(client, kind="staff", **over):
    body = {**(STAFF if kind == "staff" else {"email": PATIENT["email"], "password": PATIENT["password"]}), **over}
    return client.post(f"{API}/auth/{'staff/login' if kind == 'staff' else 'login'}", json=body)


# ------------------------------------------------------------------ rate limiting


def test_login_locks_after_repeated_failures(client, seeded, db_session):
    make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    for _ in range(5):
        assert login(client, password="wrong-password").status_code == 401
    r = login(client, password="wrong-password")
    assert r.status_code == 429 and "Retry-After" in r.headers
    # even the right password is refused while locked
    assert login(client).status_code == 429
    # a different email is not affected
    assert login(client, email="someone.else@clinic.example.com", password="x").status_code == 401


def test_success_resets_the_failure_count(client, seeded, db_session):
    make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    for _ in range(4):
        login(client, password="wrong-password")
    assert login(client).status_code == 200
    for _ in range(4):
        assert login(client, password="wrong-password").status_code == 401  # counter started again


# ------------------------------------------------------------------ refresh tokens


def test_login_returns_refresh_token_and_it_rotates(client, seeded, db_session):
    make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    first = login(client).json()
    from app.core.config import get_settings

    assert first["refresh_token"] and first["expires_in"] == get_settings().access_token_minutes * 60
    second = client.post(f"{API}/auth/refresh", json={"refresh_token": first["refresh_token"]})
    assert second.status_code == 200
    new = second.json()
    assert new["refresh_token"] != first["refresh_token"]
    me = client.get(f"{API}/auth/staff/me", headers={"Authorization": f"Bearer {new['access_token']}"})
    assert me.status_code == 200


def test_reusing_an_old_refresh_token_kills_the_whole_login(client, seeded, db_session):
    make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    first = login(client).json()
    second = client.post(f"{API}/auth/refresh", json={"refresh_token": first["refresh_token"]}).json()
    # the old one is replayed (as a thief might)
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": first["refresh_token"]}).status_code == 401
    # ...and now even the newest one is dead
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": second["refresh_token"]}).status_code == 401


def test_refresh_rejects_garbage_expired_and_deactivated(client, seeded, db_session):
    staff = make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": "nope"}).status_code == 401
    t = login(client).json()
    row = db_session.query(RefreshToken).one()
    row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db_session.commit()
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401
    t2 = login(client).json()
    staff.account_status = "inactive"
    db_session.commit()
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": t2["refresh_token"]}).status_code == 401


def test_logout_revokes_the_refresh_token(client, seeded, db_session):
    make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    t = login(client).json()
    assert client.post(f"{API}/auth/logout", json={"refresh_token": t["refresh_token"]}).status_code == 204
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401
    assert client.post(f"{API}/auth/logout", json={"refresh_token": "unknown"}).status_code == 204  # never reveals anything


def test_patient_registration_also_returns_refresh_token(client, seeded):
    body = client.post(f"{API}/auth/register", json=PATIENT).json()
    assert body["refresh_token"]
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": body["refresh_token"]}).status_code == 200


# ------------------------------------------------------------------ password reset


def request_code(client, caplog, **body):
    with caplog.at_level(logging.INFO, logger="clinicconnect.email"):
        caplog.clear()
        r = client.post(f"{API}/auth/password-reset/request", json=body)
    m = re.search(r"reset code is ([A-Z0-9]{10})", caplog.text)
    return r, (m.group(1) if m else None)


def test_patient_password_reset_flow(client, seeded, caplog):
    client.post(f"{API}/auth/register", json=PATIENT)
    old = login(client, "patient").json()
    r, code = request_code(client, caplog, email=PATIENT["email"], account_type="patient")
    assert r.status_code == 202 and code
    bad = client.post(f"{API}/auth/password-reset/confirm", json={"email": PATIENT["email"], "code": "WRONGCODE9", "new_password": "BrandNewPass99"})
    assert bad.status_code == 400
    ok = client.post(f"{API}/auth/password-reset/confirm", json={"email": PATIENT["email"], "code": code.lower(), "new_password": "BrandNewPass99"})
    assert ok.status_code == 204
    assert login(client, "patient").status_code == 401  # old password
    assert login(client, "patient", password="BrandNewPass99").status_code == 200
    # every device was signed out
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": old["refresh_token"]}).status_code == 401
    # the code works only once
    again = client.post(f"{API}/auth/password-reset/confirm", json={"email": PATIENT["email"], "code": code, "new_password": "AnotherPass123"})
    assert again.status_code == 400


def test_reset_request_does_not_reveal_whether_an_account_exists(client, seeded, caplog):
    r, code = request_code(client, caplog, email="nobody@example.com", account_type="patient")
    assert r.status_code == 202 and code is None
    assert r.json()["message"].startswith("If that email has an account")


def test_staff_reset_and_expiry_and_new_code_replaces_old(client, seeded, db_session, caplog):
    make_staff(db_session, **{"email": STAFF["email"], "role": "nurse"})
    _, first = request_code(client, caplog, email=STAFF["email"], account_type="staff")
    _, second = request_code(client, caplog, email=STAFF["email"], account_type="staff")
    body = {"email": STAFF["email"], "account_type": "staff", "new_password": "BrandNewPass99"}
    assert client.post(f"{API}/auth/password-reset/confirm", json={**body, "code": first}).status_code == 400  # replaced
    row = db_session.query(PasswordReset).filter(PasswordReset.used_at.is_(None)).one()
    row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db_session.commit()
    assert client.post(f"{API}/auth/password-reset/confirm", json={**body, "code": second}).status_code == 400  # expired
    _, third = request_code(client, caplog, email=STAFF["email"], account_type="staff")
    assert client.post(f"{API}/auth/password-reset/confirm", json={**body, "code": third}).status_code == 204
    assert login(client, password="BrandNewPass99").status_code == 200


def test_reset_is_rate_limited(client, seeded):
    for _ in range(3):
        assert client.post(f"{API}/auth/password-reset/request", json={"email": "a@example.com"}).status_code == 202
    assert client.post(f"{API}/auth/password-reset/request", json={"email": "a@example.com"}).status_code == 429


def test_guessing_reset_codes_is_locked_out(client, seeded, caplog):
    client.post(f"{API}/auth/register", json=PATIENT)
    _, code = request_code(client, caplog, email=PATIENT["email"], account_type="patient")
    body = {"email": PATIENT["email"], "new_password": "BrandNewPass99"}
    for _ in range(5):
        assert client.post(f"{API}/auth/password-reset/confirm", json={**body, "code": "AAAAAAAAAA"}).status_code == 400
    assert client.post(f"{API}/auth/password-reset/confirm", json={**body, "code": code}).status_code == 429
