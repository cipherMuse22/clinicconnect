import re
from datetime import date
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

PHONE_RE = re.compile(r"^\+?\d{9,15}$")
ID_RE = re.compile(r"^[A-Za-z0-9]{6,20}$")


def luhn_ok(digits: str) -> bool:
    """Luhn check used by South African ID numbers (13th digit)."""
    total = 0
    for i, ch in enumerate(reversed(digits)):
        d = int(ch)
        if i % 2 == 1:
            d *= 2
            if d > 9:
                d -= 9
        total += d
    return total % 10 == 0


def check_sa_id(id_number: str, dob: date) -> None:
    """A 13-digit number is treated as a South African ID and fully checked. Anything else is a passport number."""
    if not (id_number.isdigit() and len(id_number) == 13):
        return
    yy, mm, dd = int(id_number[0:2]), int(id_number[2:4]), int(id_number[4:6])
    try:
        # the ID holds only two year digits, so try both centuries
        date(2000 + yy, mm, dd)
    except ValueError:
        raise ValueError("This is not a valid South African ID number (the date part is wrong)")
    if id_number[10] not in "01":
        raise ValueError("This is not a valid South African ID number")
    if not luhn_ok(id_number):
        raise ValueError("This is not a valid South African ID number (check the digits)")
    if (dob.year % 100, dob.month, dob.day) != (yy, mm, dd):
        raise ValueError("The date of birth does not match the ID number")


class PatientRegister(BaseModel):
    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)
    id_number: str = Field(description="South African ID or passport number")
    date_of_birth: date
    email: EmailStr
    phone: str
    password: str = Field(min_length=8, max_length=128)
    consent: bool = Field(description="Must be true: patient accepted the privacy notice (POPIA)")

    @field_validator("id_number")
    @classmethod
    def check_id(cls, v: str) -> str:
        v = v.strip()
        if not ID_RE.match(v):
            raise ValueError("ID or passport number must be 6 to 20 letters or digits")
        return v.upper()

    @model_validator(mode="after")
    def check_id_matches_dob(self):
        check_sa_id(self.id_number, self.date_of_birth)
        return self

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str) -> str:
        v = re.sub(r"[\s-]", "", v)
        if not PHONE_RE.match(v):
            raise ValueError("Phone number must be 9 to 15 digits, optionally starting with +")
        return v

    @field_validator("date_of_birth")
    @classmethod
    def check_dob(cls, v: date) -> date:
        if v >= date.today():
            raise ValueError("Date of birth must be in the past")
        return v

    @field_validator("consent")
    @classmethod
    def check_consent(cls, v: bool) -> bool:
        if not v:
            raise ValueError("You must accept the privacy notice to register")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    expires_in: int | None = None  # seconds until the access token stops working
    token_type: str = "bearer"


class SignInResponse(TokenResponse):
    kind: Literal["staff", "patient"]  # which pages the website should open


class MembershipOut(BaseModel):
    membership_number: str
    qr_token: str
    issued_date: date
    status: str

    model_config = {"from_attributes": True}


class RegisterResponse(TokenResponse):
    membership: MembershipOut


class PatientOut(BaseModel):
    patient_id: int
    first_name: str
    last_name: str
    email: EmailStr
    phone: str

    model_config = {"from_attributes": True}


class RefreshRequest(BaseModel):
    refresh_token: str


class ResetRequest(BaseModel):
    email: EmailStr
    account_type: Literal["patient", "staff"] = "patient"


class ResetConfirm(BaseModel):
    email: EmailStr
    account_type: Literal["patient", "staff"] = "patient"
    code: str = Field(min_length=6, max_length=20)
    new_password: str = Field(min_length=8, max_length=128)


class ChangePassword(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
