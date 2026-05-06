# Email Service Integration Guide

**Status**: Deferred - Ready when SMTP credentials available  
**Scope**: Phases 4-5 (Account Setup + Password Recovery)

---

## Overview

The infrastructure for email sending is partially implemented but disabled. The following is ready for you to enable:

1. **Dependencies installed**: `fastapi-mail>=1.4.0` in `requirements.txt`
2. **Settings defined**: Mail configuration fields in `config.py`
3. **Email templates**: Directory structure ready for Jinja2 templates
4. **Backend services**: Email service skeleton ready
5. **Endpoints**: Setup password, reset password stubs ready

To activate emails, you need:
- SMTP server credentials (SendGrid, AWS SES, Gmail, etc.)
- Email templates (HTML + plain text)
- Backend service implementation
- Frontend pages (SetupPasswordPage, ResetPasswordPage, ForgotPasswordPage)

---

## Step 1: Get SMTP Credentials

### Option A: SendGrid (Recommended for SaaS)
1. Go to https://sendgrid.com
2. Sign up for free tier (100 emails/day)
3. Create API key
4. Set credentials:
   ```
   PILLARS_MAIL_SERVER=smtp.sendgrid.net
   PILLARS_MAIL_PORT=587
   PILLARS_MAIL_USERNAME=apikey
   PILLARS_MAIL_PASSWORD=SG.xxxxxxxxxxxxx
   PILLARS_MAIL_FROM=noreply@yourdomain.com
   ```

### Option B: AWS SES
1. Set up in AWS console
2. Verify sender email
3. Get SMTP credentials from AWS
4. Set credentials:
   ```
   PILLARS_MAIL_SERVER=email-smtp.region.amazonaws.com
   PILLARS_MAIL_PORT=587
   PILLARS_MAIL_USERNAME=your-smtp-username
   PILLARS_MAIL_PASSWORD=your-smtp-password
   PILLARS_MAIL_FROM=noreply@yourdomain.com
   ```

### Option C: Gmail (Development Only)
1. Enable "Less secure app access" (not recommended for production)
2. Or use Gmail App Passwords
3. Set credentials:
   ```
   PILLARS_MAIL_SERVER=smtp.gmail.com
   PILLARS_MAIL_PORT=587
   PILLARS_MAIL_USERNAME=your-email@gmail.com
   PILLARS_MAIL_PASSWORD=app-specific-password
   PILLARS_MAIL_FROM=your-email@gmail.com
   ```

---

## Step 2: Implement Email Service

Create `backend/app/services/email_service.py`:

```python
from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from jinja2 import Environment, FileSystemLoader
from app.config import settings
import structlog

logger = structlog.get_logger(__name__)

class EmailService:
    def __init__(self):
        self.config = ConnectionConfig(
            mail_server=settings.mail_server,
            mail_port=settings.mail_port,
            mail_username=settings.mail_username,
            mail_password=settings.mail_password,
            mail_from=(settings.mail_from_name, settings.mail_from),
            mail_tls=True,
            mail_ssl=False,
            use_credentials=True,
            validate_certs=True,
        )
        self.fastmail = FastMail(self.config)
        self.env = Environment(
            loader=FileSystemLoader('backend/app/templates')
        )

    async def send_setup_email(
        self,
        to_email: str,
        name: str,
        setup_url: str,
        lang: str = 'ar'
    ) -> bool:
        """Send password setup email to new employee."""
        try:
            template = self.env.get_template(f'email_setup_{lang}.html')
            html_content = template.render(
                name=name,
                setup_url=setup_url,
                expiry_hours=settings.auth_setup_token_expiry_hours,
            )

            subject_text = (
                f"تعيين كلمة المرور - {settings.mail_from_name}" if lang == 'ar'
                else f"Set Your Password - {settings.mail_from_name}"
            )

            message = MessageSchema(
                subject=subject_text,
                recipients=[to_email],
                html=html_content,
                subtype="html",
            )

            await self.fastmail.send_message(message)
            logger.info(
                "setup_email_sent",
                to=to_email,
                lang=lang,
            )
            return True
        except Exception as e:
            logger.error("setup_email_failed", to=to_email, error=str(e))
            return False

    async def send_reset_email(
        self,
        to_email: str,
        name: str,
        reset_url: str,
        lang: str = 'ar'
    ) -> bool:
        """Send password reset email."""
        try:
            template = self.env.get_template(f'email_reset_{lang}.html')
            html_content = template.render(
                name=name,
                reset_url=reset_url,
                expiry_hours=settings.auth_reset_token_expiry_hours,
            )

            subject_text = (
                f"إعادة تعيين كلمة المرور - {settings.mail_from_name}" if lang == 'ar'
                else f"Reset Your Password - {settings.mail_from_name}"
            )

            message = MessageSchema(
                subject=subject_text,
                recipients=[to_email],
                html=html_content,
                subtype="html",
            )

            await self.fastmail.send_message(message)
            logger.info(
                "reset_email_sent",
                to=to_email,
                lang=lang,
            )
            return True
        except Exception as e:
            logger.error("reset_email_failed", to=to_email, error=str(e))
            return False
```

---

## Step 3: Create Email Templates

### Template: `backend/app/templates/email_setup_ar.html`
```html
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: Arial, sans-serif; background: #f5f5f5; }
        .container { max-width: 600px; margin: 20px auto; background: white; padding: 20px; border-radius: 8px; }
        .header { text-align: center; color: #333; }
        .button { display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
        .footer { margin-top: 40px; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 20px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>{{ mail_from_name }}</h1>
            <h2>تعيين كلمة المرور</h2>
        </div>
        
        <p>مرحباً {{ name }}،</p>
        <p>تم إنشاء حسابك في {{ mail_from_name }}. يرجى تعيين كلمة المرور الخاصة بك بالنقر على الرابط أدناه:</p>
        
        <a href="{{ setup_url }}" class="button">تعيين كلمة المرور</a>
        
        <p>أو انسخ واللصق هذا الرابط في متصفحك:</p>
        <p><code>{{ setup_url }}</code></p>
        
        <p><strong>ملاحظة مهمة:</strong> هذا الرابط ينتهي بعد {{ expiry_hours }} ساعة. إذا لم تنقر عليه في الوقت المحدد، اطلب من مسؤول النظام إرسال رابط جديد.</p>
        
        <div class="footer">
            <p>هذا بريد آلي. يرجى عدم الرد على هذا البريد الإلكتروني.</p>
        </div>
    </div>
</body>
</html>
```

### Template: `backend/app/templates/email_setup_en.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: Arial, sans-serif; background: #f5f5f5; }
        .container { max-width: 600px; margin: 20px auto; background: white; padding: 20px; border-radius: 8px; }
        .header { text-align: center; color: #333; }
        .button { display: inline-block; background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
        .footer { margin-top: 40px; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 20px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>{{ mail_from_name }}</h1>
            <h2>Set Your Password</h2>
        </div>
        
        <p>Hello {{ name }},</p>
        <p>Your account has been created on {{ mail_from_name }}. Please set your password by clicking the link below:</p>
        
        <a href="{{ setup_url }}" class="button">Set Password</a>
        
        <p>Or copy and paste this link in your browser:</p>
        <p><code>{{ setup_url }}</code></p>
        
        <p><strong>Important:</strong> This link expires in {{ expiry_hours }} hours. If you don't click it in time, ask your system admin to send you a new link.</p>
        
        <div class="footer">
            <p>This is an automated email. Please do not reply to this message.</p>
        </div>
    </div>
</body>
</html>
```

Create similar files for `email_reset_ar.html` and `email_reset_en.html`.

---

## Step 4: Implement Backend Endpoints

Already stubbed in `backend/app/routers/auth.py`. Uncomment and complete:

### Forgot Password Endpoint
```python
@router.post("/forgot-password")
async def forgot_password(
    request: Request,
    data: ForgotPasswordRequest,
    session: AsyncSession = Depends(get_db)
):
    """Send password reset email (returns 200 always to prevent enumeration)."""
    try:
        from app.services.email_service import EmailService
        from app.repositories.auth_token_repo import AuthTokenRepository

        token_repo = AuthTokenRepository(session)
        employee = await token_repo.find_employee_by_email(data.email)

        if employee and employee.account_status != "pending_setup":
            token = await token_repo.token_service.generate_token(
                employee.id, "reset", session
            )
            reset_url = f"{settings.app_url}/reset-password?token={token}"

            email_service = EmailService()
            await email_service.send_reset_email(
                employee.email,
                employee.name,
                reset_url,
                lang=get_language_from_request(request)
            )

        await session.commit()
        return {"message": "If account exists, reset link sent"}
    except Exception as e:
        logger.error("forgot_password_failed", error=str(e))
        await session.rollback()
        return {"message": "If account exists, reset link sent"}
```

### Set Password Endpoint
```python
@router.post("/setup-password")
async def setup_password(
    data: SetPasswordRequest,
    session: AsyncSession = Depends(get_db)
):
    """Complete password setup for new account."""
    try:
        token_repo = AuthTokenRepository(session)
        token = await token_repo.find_auth_token_by_hash(
            # Hash the token...
            "setup"
        )

        if not token or token.expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail="Token expired or invalid")

        employee = token.employee
        employee.password_hash = bcrypt.hashpw(
            data.password.encode(), bcrypt.gensalt()
        ).decode()
        employee.account_status = "active"

        await token_repo.consume_auth_token(token.id)
        await session.commit()

        return {"message": "Password set successfully. You can now log in."}
    except Exception as e:
        await session.rollback()
        raise HTTPException(status_code=400, detail=str(e))
```

---

## Step 5: Frontend Pages

### SetupPasswordPage.tsx
Located at `/setup-password` when user clicks email link.

```tsx
export function SetupPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { t } = useTranslation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(t('auth.passwords_mismatch'));
      return;
    }

    try {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');

      const response = await fetch(`/auth/setup-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      if (response.ok) {
        // Redirect to login with success message
        window.location.href = '/login?setup=success';
      } else {
        setError(t('auth.token_invalid'));
      }
    } catch (err) {
      setError(t('auth.error_network'));
    }
  };

  // Render form with password inputs
  return (
    <form onSubmit={handleSubmit}>
      {/* Password field */}
      {/* Confirm password field */}
      {/* Submit button */}
    </form>
  );
}
```

### ForgotPasswordPage.tsx
Located at `/forgot-password` from login page.

```tsx
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { t } = useTranslation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await fetch(`/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      setSent(true);
    } catch (err) {
      // Show error
    }
  };

  if (sent) {
    return (
      <div>
        <p>{t('auth.forgot_password_email_sent')}</p>
        <a href="/login">{t('auth.back_to_login')}</a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* Email input */}
      {/* Submit button */}
    </form>
  );
}
```

---

## Step 6: Test Email Flow

```bash
# 1. Create admin with email (once implemented)
docker compose exec api python -m app.cli.create_admin \
  --name "Admin" \
  --email "admin@example.com" \
  --password "SecurePass123"

# 2. Test setup email
curl -X POST http://localhost:8000/admin/employees \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newemployee@example.com",
    "name": "New Employee",
    "role": "employee"
  }'

# 3. Check email server logs (varies by provider)
# - SendGrid: Dashboard → Activity
# - AWS SES: CloudWatch logs
# - Gmail: Gmail inbox (as recipient)

# 4. Click setup link in email
# 5. Set password
# 6. Log in with new credentials
```

---

## Troubleshooting

### Email not sending?

1. **Check credentials**:
   ```python
   from app.config import settings
   print(f"Server: {settings.mail_server}")
   print(f"Port: {settings.mail_port}")
   print(f"Username: {settings.mail_username}")
   ```

2. **Test SMTP connection**:
   ```bash
   docker compose exec api python -c "
   import smtplib
   try:
       with smtplib.SMTP('smtp.sendgrid.net', 587) as server:
           server.starttls()
           server.login('apikey', 'SG.xxx')
           print('✅ SMTP connection successful')
   except Exception as e:
       print(f'❌ {e}')
   "
   ```

3. **Check email templates exist**:
   ```bash
   ls backend/app/templates/
   # Should show: email_setup_ar.html, email_setup_en.html, email_reset_*, etc.
   ```

4. **Check logs**:
   ```bash
   docker compose logs api | grep -i email
   ```

### Email going to spam?

1. **Add SPF/DKIM records** to your domain
2. **Use consistent sender** name and email
3. **Test with** mail tester (https://www.mail-tester.com)
4. **Use reputable provider** (SendGrid > Gmail for production)

---

## After Implementation

Once emails are working:

1. ✅ Users can reset forgotten passwords
2. ✅ Admins can create accounts via email
3. ✅ Employees can set passwords from email links
4. ✅ Account lockout can be recovered via email
5. ✅ Feature 002 is 100% complete

Then proceed to Phase 7.5: WebAuthn frontend integration.

---

## Reference

- **py-webauthn**: https://github.com/duo-labs/py_webauthn
- **fastapi-mail**: https://github.com/sabuhish/fastapi-mail
- **Jinja2**: https://jinja.palletsprojects.com/
- **SendGrid**: https://sendgrid.com
- **AWS SES**: https://aws.amazon.com/ses/

---

**Status**: Ready to implement when SMTP credentials available  
**Effort**: ~4-6 hours (email service + Phase 4 + Phase 5)  
**Blocker**: None - all infrastructure in place
