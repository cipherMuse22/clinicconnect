"""Email sending. Simulated: the message is printed in the API console so you can copy the code during development.

To send real email later, replace the body of send_email() with SMTP or a provider SDK. Nothing else changes.
"""
import logging
import sys

logger = logging.getLogger("clinicconnect.email")
if not logger.handlers:
    _h = logging.StreamHandler(sys.stdout)
    _h.setFormatter(logging.Formatter("%(levelname)s:     [SIMULATED EMAIL] %(message)s"))
    logger.addHandler(_h)
    logger.setLevel(logging.INFO)
    logger.propagate = False


def send_email(to: str, subject: str, body: str) -> None:
    logger.info("to=%s subject=%r | %s", to, subject, body)
