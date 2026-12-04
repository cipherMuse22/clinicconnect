"""Sending notifications (FR-041 to FR-045).

Each channel is a provider. In the prototype only "in_app" is real: the stored row IS the notification
the patient sees. "sms" and "email" are simulated (they log what they would send). To add a real
provider (NFR-023), write a class with `channel` and `send(patient, message)` and call `register_provider`.
"""
import logging
import re
from datetime import datetime
from typing import Protocol

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.modules.accounts.models import Patient
from app.modules.notifications.models import Notification

log = logging.getLogger("clinicconnect.notifications")


class NotificationProvider(Protocol):
    channel: str

    def send(self, patient: Patient, message: str) -> bool: ...


class InAppProvider:
    channel = "in_app"

    def send(self, patient: Patient, message: str) -> bool:
        return True  # nothing to deliver: the app reads the stored row


class SimulatedProvider:
    """Stands in for a real SMS or email gateway. Logs only the patient id, never contact details or text."""

    def __init__(self, channel: str):
        self.channel = channel

    def send(self, patient: Patient, message: str) -> bool:
        log.info("[simulated %s] would notify patient %s", self.channel, patient.patient_id)
        return True


PROVIDERS: dict[str, NotificationProvider] = {
    p.channel: p for p in (InAppProvider(), SimulatedProvider("sms"), SimulatedProvider("email"))
}


def to_e164(phone: str) -> str:
    """South African cell numbers are stored as 0821234567 or +27821234567: sending needs +27821234567."""
    digits = re.sub(r"[^\d+]", "", phone)
    if digits.startswith("+"):
        return digits
    if digits.startswith("0"):
        return "+27" + digits[1:]
    return "+" + digits


class TwilioSmsProvider:
    channel = "sms"

    def __init__(self, sid: str, token: str, sender: str):
        self.sid, self.token, self.sender = sid, token, sender

    def send(self, patient: Patient, message: str) -> bool:
        r = httpx.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{self.sid}/Messages.json",
            auth=(self.sid, self.token),
            data={"To": to_e164(patient.phone), "From": self.sender, "Body": message[:300]},
            timeout=8,
        )
        if r.status_code >= 300:
            log.warning("twilio refused sms for patient %s: HTTP %s", patient.patient_id, r.status_code)
        return r.status_code < 300


class ResendEmailProvider:
    channel = "email"

    def __init__(self, api_key: str, sender: str):
        self.api_key, self.sender = api_key, sender

    def send(self, patient: Patient, message: str) -> bool:
        r = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {self.api_key}"},
            json={"from": self.sender, "to": [patient.email], "subject": "ClinicConnect", "text": message},
            timeout=8,
        )
        if r.status_code >= 300:
            log.warning("resend refused email for patient %s: HTTP %s", patient.patient_id, r.status_code)
        return r.status_code < 300


def _register_real_providers() -> None:
    cfg = get_settings()
    if cfg.twilio_account_sid and cfg.twilio_auth_token and cfg.twilio_from_number:
        PROVIDERS["sms"] = TwilioSmsProvider(cfg.twilio_account_sid, cfg.twilio_auth_token, cfg.twilio_from_number)
    if cfg.resend_api_key and cfg.email_from:
        PROVIDERS["email"] = ResendEmailProvider(cfg.resend_api_key, cfg.email_from)


_register_real_providers()


def register_provider(provider: NotificationProvider) -> None:
    PROVIDERS[provider.channel] = provider


def notify(
    db: Session, patient_id: int, notification_type: str, message: str, appointment_id: int | None = None
) -> list[Notification]:
    """Record and send a notification on every configured channel. Added to the caller's transaction,
    so a booking and its notification are saved together or not at all. A failing provider never
    blocks the booking: that channel is just recorded as failed."""
    patient = db.get(Patient, patient_id)
    rows = []
    for channel in get_settings().notification_channels:
        provider = PROVIDERS.get(channel)
        if provider is None:
            continue
        try:
            ok = provider.send(patient, message)
        except Exception:  # noqa: BLE001
            log.exception("notification provider %s failed", channel)
            ok = False
        row = Notification(
            patient_id=patient_id,
            appointment_id=appointment_id,
            notification_type=notification_type,
            message=message[:500],
            channel=channel,
            status="sent" if ok else "failed",
            sent_at=datetime.now().astimezone(),
        )
        db.add(row)
        rows.append(row)
    return rows
