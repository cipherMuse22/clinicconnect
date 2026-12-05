"""Email sending.

With RESEND_API_KEY and EMAIL_FROM set, mail goes out through Resend (https://resend.com).
Without them it is simulated: the message is printed in the API log, so during development you can copy the code from there.
"""
import logging
import sys

import httpx

from app.core.config import get_settings

logger = logging.getLogger("clinicconnect.email")
if not logger.handlers:
    _h = logging.StreamHandler(sys.stdout)
    _h.setFormatter(logging.Formatter("%(levelname)s:     [EMAIL] %(message)s"))
    logger.addHandler(_h)
    logger.setLevel(logging.INFO)
    logger.propagate = False


def send_email(to: str, subject: str, body: str) -> None:
    cfg = get_settings()
    if cfg.resend_api_key and cfg.email_from:
        try:
            r = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {cfg.resend_api_key}"},
                json={"from": cfg.email_from, "to": [to], "subject": subject, "text": body},
                timeout=10,
            )
            if r.status_code < 300:
                logger.info("sent to=%s subject=%r", to, subject)  # the body (it may hold a reset code) is never logged
            else:
                logger.warning("provider refused mail to=%s subject=%r status=%s %s", to, subject, r.status_code, r.text[:200])
        except Exception:  # noqa: BLE001  a mail problem must never break the request
            logger.exception("could not send mail to=%s", to)
        return
    logger.info("[SIMULATED] to=%s subject=%r | %s", to, subject, body)
