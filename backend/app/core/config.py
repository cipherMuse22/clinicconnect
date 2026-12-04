from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://clinic:clinic_dev_pw@localhost:5432/clinicconnect"
    secret_key: str = "change-me-use-a-long-random-string"
    access_token_minutes: int = 15  # short, because the app renews it quietly with the refresh token
    refresh_token_days: int = 14
    password_reset_minutes: int = 30
    login_max_failures: int = 5  # per email + address, then locked for the window below
    login_ip_max_failures: int = 30  # per address across all emails
    login_window_minutes: int = 15
    reset_max_requests_per_hour: int = 3  # per email
    privacy_notice_version: str = "2026-11-v1"
    cors_origins: list[str] = ["http://localhost:5173"]
    # Development convenience: allow any localhost port (Flutter web picks a random one). Set to "" in production.
    cors_origin_regex: str = r"https?://(localhost|127\.0\.0\.1)(:\d+)?"
    clinic_timezone: str = "Africa/Johannesburg"
    cancellation_cutoff_hours: int = 2  # patients cannot cancel or reschedule closer than this
    notification_channels: list[str] = ["in_app"]  # add "sms" and/or "email" once real providers exist
    # Real sending. Leave the keys empty to keep sms/email simulated.
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""  # your Twilio number, e.g. +1555...
    resend_api_key: str = ""
    email_from: str = ""  # e.g. "ClinicConnect <onboarding@resend.dev>"
    reminder_hours_before: int = 24
    scheduler_enabled: bool = True
    scheduler_interval_minutes: int = 15
    checkin_window_minutes: int = 60  # patients may check in this long before the slot starts
    checkin_grace_minutes: int = 30  # ...and up to this long after it ends

    @field_validator("database_url")
    @classmethod
    def _use_psycopg_driver(cls, v: str) -> str:
        # Hosts such as Render hand out postgres:// or postgresql:// URLs; SQLAlchemy needs the psycopg driver named.
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                return "postgresql+psycopg://" + v[len(prefix):]
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
