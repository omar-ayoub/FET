import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import structlog

from app.config import settings

logger = structlog.get_logger(__name__)


def _is_configured() -> bool:
    return bool(settings.mail_server and settings.mail_username and settings.mail_from)


def send_email(to: str, subject: str, body_html: str, body_text: str) -> None:
    if not _is_configured():
        logger.warning("email_not_configured", to=to, subject=subject)
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{settings.mail_from_name} <{settings.mail_from}>"
    msg["To"] = to
    msg.attach(MIMEText(body_text, "plain", "utf-8"))
    msg.attach(MIMEText(body_html, "html", "utf-8"))

    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE

    try:
        with smtplib.SMTP(settings.mail_server, settings.mail_port, timeout=15) as s:
            s.ehlo()
            s.starttls(context=ctx)
            s.login(settings.mail_username, settings.mail_password)
            s.sendmail(settings.mail_from, [to], msg.as_bytes())
        logger.info("email_sent", to=to, subject=subject)
    except Exception as e:
        logger.error("email_send_failed", to=to, subject=subject, error=str(e))
        raise


def send_setup_password_email(to: str, name: str, token: str) -> None:
    link = f"{settings.app_url}/setup-password?token={token}"
    subject = "Set up your Pillars account password"
    body_text = (
        f"Hi {name},\n\n"
        f"Your Pillars Voice Ops account is ready. Set your password here:\n{link}\n\n"
        f"This link expires in {settings.auth_setup_token_expiry_hours} hours.\n\n"
        "If you didn't request this, please ignore this email."
    )
    body_html = f"""
<html><body style="font-family:sans-serif;color:#111;max-width:500px;margin:0 auto;padding:24px">
  <h2>Welcome to Pillars Voice Ops</h2>
  <p>Hi {name},</p>
  <p>Your account is ready. Click the button below to set your password:</p>
  <p style="margin:32px 0">
    <a href="{link}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
      Set Password
    </a>
  </p>
  <p style="color:#666;font-size:13px">This link expires in {settings.auth_setup_token_expiry_hours} hours.<br>
  If you didn't request this, you can ignore this email.</p>
</body></html>"""
    send_email(to, subject, body_html, body_text)


def send_credentials_email(to: str, name: str, login_email: str, password: str) -> None:
    subject = "Your Pillars Voice Ops account credentials"
    app_url = settings.app_url or "https://omarahmedayoub.xyz"
    body_text = (
        f"Hi {name},\n\n"
        f"Your Pillars Voice Ops account has been created. Here are your login credentials:\n\n"
        f"  Email:    {login_email}\n"
        f"  Password: {password}\n\n"
        f"Login at: {app_url}\n\n"
        "Please keep these credentials safe. You can change your password after logging in."
    )
    body_html = f"""
<html><body style="font-family:sans-serif;color:#111;max-width:500px;margin:0 auto;padding:24px">
  <h2>Welcome to Pillars Voice Ops</h2>
  <p>Hi {name},</p>
  <p>Your account has been created. Here are your login credentials:</p>
  <table style="border-collapse:collapse;margin:16px 0;background:#f9fafb;border-radius:8px;padding:16px;width:100%">
    <tr><td style="padding:8px 16px;color:#6b7280;font-size:14px">Email</td>
        <td style="padding:8px 16px;font-weight:600;font-size:14px">{login_email}</td></tr>
    <tr><td style="padding:8px 16px;color:#6b7280;font-size:14px">Password</td>
        <td style="padding:8px 16px;font-weight:600;font-size:14px;font-family:monospace">{password}</td></tr>
  </table>
  <p style="margin:24px 0">
    <a href="{app_url}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
      Login Now
    </a>
  </p>
  <p style="color:#666;font-size:13px">Please keep these credentials safe.</p>
</body></html>"""
    send_email(to, subject, body_html, body_text)


def send_reset_password_email(to: str, name: str, token: str) -> None:
    link = f"{settings.app_url}/reset-password?token={token}"
    subject = "Reset your Pillars account password"
    body_text = (
        f"Hi {name},\n\n"
        f"A password reset was requested for your account. Use this link:\n{link}\n\n"
        f"This link expires in {settings.auth_reset_token_expiry_hours} hour(s).\n\n"
        "If you didn't request this, your password has not been changed."
    )
    body_html = f"""
<html><body style="font-family:sans-serif;color:#111;max-width:500px;margin:0 auto;padding:24px">
  <h2>Reset your password</h2>
  <p>Hi {name},</p>
  <p>A password reset was requested for your Pillars account. Click below to reset it:</p>
  <p style="margin:32px 0">
    <a href="{link}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
      Reset Password
    </a>
  </p>
  <p style="color:#666;font-size:13px">This link expires in {settings.auth_reset_token_expiry_hours} hour(s).<br>
  If you didn't request this, your password has not been changed.</p>
</body></html>"""
    send_email(to, subject, body_html, body_text)
