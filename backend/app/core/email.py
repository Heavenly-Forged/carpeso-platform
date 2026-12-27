import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid

from app.core.config import settings

logger = logging.getLogger("uvicorn.error")
TIMEOUT_SECONDS = 12


class EmailDeliveryError(Exception):
    pass


def send_email(to: str, subject: str, text: str, html: str) -> None:
    message = EmailMessage()
    message["From"] = formataddr((settings.SMTP_FROM_NAME, settings.SMTP_FROM_EMAIL))
    message["To"] = to
    message["Subject"] = subject
    message["Date"] = formatdate()
    message["Message-ID"] = make_msgid(domain=settings.SMTP_FROM_EMAIL.rpartition("@")[2] or None)
    message.set_content(text)
    message.add_alternative(html, subtype="html")

    host, port = settings.SMTP_HOST, settings.SMTP_PORT
    try:
        context = ssl.create_default_context()
        if port == 465:
            smtp = smtplib.SMTP_SSL(host, port, timeout=TIMEOUT_SECONDS, context=context)
        else:
            smtp = smtplib.SMTP(host, port, timeout=TIMEOUT_SECONDS)
        with smtp:
            # Never send the password or codes unencrypted; a local test server is the only exception
            if port != 465 and host not in {"localhost", "127.0.0.1"}:
                smtp.starttls(context=context)
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        logger.error(
            "Could not send email through %s:%s (%s: %s). A timeout usually means the host blocks this port; "
            "Render's free plan blocks 25, 465 and 587, so use a provider that offers 2525.",
            host, port, type(exc).__name__, exc,
        )
        raise EmailDeliveryError from exc
