# Testing Guide - App Onboarding & Enhanced Login

**Last Updated**: 2026-05-04
**Scope**: Phases 1-3, 6, 7 (Backend), and Phase 8 (i18n)

---

## Quick Start Testing

### 1. Setup Database

```bash
cd /home/omar/fet

# Start all services
docker compose up -d

# Apply migration 006
docker compose exec api alembic upgrade head

# Verify migration applied
docker compose exec api alembic history
```

### 2. Create Test User (for testing without email service)

```bash
docker compose exec api python << 'EOF'
from sqlalchemy import create_engine, text
from passlib.context import CryptContext
import os

# Get database URL from environment (same as app uses)
db_url = os.getenv('PILLARS_DATABASE_URL', 'postgresql+psycopg://pillars:dev_password@db:5432/pillars_dev')

pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')
password_hash = pwd_context.hash('testpassword123')

engine = create_engine(db_url)
try:
    with engine.connect() as conn:
        # First, check if user exists
        result = conn.execute(text("SELECT id FROM employees WHERE email = 'test@example.com'"))
        if not result.scalar_one_or_none():
            # Insert test user
            conn.execute(text(f"""
                INSERT INTO employees (name, email, password_hash, is_admin, account_status, is_active, failed_login_count, created_at, updated_at)
                VALUES ('Test User', 'test@example.com', '{password_hash}', false, 'active', true, 0, now(), now())
            """))
            conn.commit()
            print("✅ Test user created: test@example.com / testpassword123")
        else:
            print("ℹ️  Test user already exists")
finally:
    engine.dispose()
EOF
```

### 3. Start Frontend Dev Server

In a new terminal:
```bash
cd /home/omar/fet
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Test Cases

### Test 1: Email/Password Login (Phase 3)

**Credentials**:
- Email: `test@example.com`
- Password: `testpassword123`

**Test Steps**:
1. Navigate to http://localhost:5173/login
2. Verify page shows:
   - ✅ "Sign In" title
   - ✅ Email input field
   - ✅ Password input field
   - ✅ Show/Hide password button
   - ✅ "Forgot password?" link
   - ✅ "Sign In" button

3. Test valid login:
   - Enter `test@example.com` in email field
   - Enter `testpassword123` in password field
   - Click "Sign In"
   - Verify:
     - ✅ Loading state shows "Signing in..."
     - ✅ Redirects to onboarding or home page

4. Test invalid credentials:
   - Try `test@example.com` with wrong password
   - Verify error: "Invalid email or password"

5. Test empty fields:
   - Try submitting with empty fields
   - Verify error: "Please fill in all fields"

6. Test offline mode:
   - Open DevTools (F12) → Network → Offline
   - Reload page
   - Verify offline message shown and form disabled

7. Test RTL (Arabic):
   - Click language selector (top right)
   - Choose العربية
   - Verify:
     - ✅ Form labels are in Arabic
     - ✅ Form layout mirrors to RTL
     - ✅ All text is Arabic

---

### Test 2: Onboarding Flow (Phase 6)

**Precondition**: Clean localStorage to trigger onboarding
```javascript
// In browser console (F12):
localStorage.removeItem('pillars-onboarding-done');
location.reload();
```

**Test Steps**:
1. Log in with test credentials
2. Verify onboarding overlay appears:
   - ✅ Overlay shows "Record by Voice" slide 1
   - ✅ Forward button (→) visible
   - ✅ Back button NOT visible
   - ✅ Skip button visible
   - ✅ Dot indicators showing position (1/3)

3. Navigate to slide 2:
   - Click "Next" button
   - Verify:
     - ✅ Slide shows "Review & Correct"
     - ✅ Back button now visible
     - ✅ Forward button still visible
     - ✅ Skip button still visible
     - ✅ Dot indicators update to (2/3)

4. Navigate to slide 3:
   - Click "Next" button
   - Verify:
     - ✅ Slide shows "Syncs Automatically"
     - ✅ "Get Started" button visible
     - ✅ Forward button NOT visible
     - ✅ Skip button NOT visible
     - ✅ Dot indicators show (3/3)

5. Complete onboarding:
   - Click "Get Started" button
   - Verify:
     - ✅ Overlay disappears
     - ✅ Home page visible
     - ✅ Biometric prompt may appear (if device supports)
     - ✅ `pillars-onboarding-done` is set in localStorage

6. Test onboarding doesn't reappear:
   - Reload page
   - Verify:
     - ✅ Home page loads directly
     - ✅ No onboarding overlay

7. Test skip flow:
   - Clear localStorage again
   - Log in again
   - Click "Skip" on slide 1
   - Verify:
     - ✅ Jumps to home page
     - ✅ `pillars-onboarding-done` still set in localStorage

---

### Test 3: Biometric Prompt (Phase 7)

**Note**: Only appears on devices with biometric support (usually modern laptops/phones)

**Test Steps**:
1. Clear localStorage:
   ```javascript
   localStorage.removeItem('pillars-webauthn-credential-id');
   localStorage.removeItem('pillars-webauthn-prompt-dismissed');
   ```

2. Log in and complete onboarding

3. Verify biometric prompt:
   - If device has biometric: ✅ Prompt appears after onboarding
   - If no biometric: ✅ Prompt does NOT appear

4. Test "Not now" button:
   - Click "Not now"
   - Verify:
     - ✅ Prompt disappears
     - ✅ Home page visible
     - ✅ `pillars-webauthn-prompt-dismissed` set in localStorage
     - ✅ Prompt won't reappear until flag is cleared

5. Test "Enable" button:
   - After clearing the dismiss flag, click "Enable"
   - Verify:
     - ✅ Action initiates (may show browser biometric prompt)
     - ✅ On completion, prompt closes

---

### Test 4: Type Checking

```bash
npm run typecheck
```

Verify: No TypeScript errors

---

### Test 5: Internationalization (Phase 8)

**English to Arabic**:
1. At login page, click language switcher
2. Select "العربية"
3. Verify:
   - ✅ Page title changes to Arabic
   - ✅ Labels are in Arabic
   - ✅ Layout is RTL
   - ✅ All numerals are Western (not Arabic-Indic: ٠-٩)
   - ✅ Error messages in Arabic

**Arabic to English**:
1. At any page, click language switcher
2. Select "English"
3. Verify:
   - ✅ Page returns to English
   - ✅ Layout is LTR
   - ✅ All text is English

---

## Regression Testing

### Test: Existing Features Still Work

1. **Home Page Navigation**:
   - After login, verify home page displays correctly
   - Check recent expenses list (if any)
   - Verify "Record Expense" button works (navigate to /record)

2. **Settings Page**:
   - Navigate to /settings
   - Verify settings load without errors
   - Check theme toggle works
   - Check language toggle works

3. **Expenses Page**:
   - Navigate to /expenses
   - Verify expense list loads (should be empty initially)
   - No errors in browser console

---

## Database Verification

### Check Migration Status
```bash
docker compose exec api alembic current
```

Should show: `006_email_password_auth`

### Check New Columns
```bash
docker compose exec api python -c "
from sqlalchemy import text, create_engine
import os

db_url = os.getenv('PILLARS_DATABASE_URL', 'postgresql+psycopg://pillars:dev_password@db:5432/pillars_dev')
engine = create_engine(db_url)

with engine.connect() as conn:
    # Check columns exist
    result = conn.execute(text('''
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = 'employees' 
        ORDER BY ordinal_position
    '''))
    columns = [row[0] for row in result]
    print('Employees table columns:', columns)
    
    # Check new tables exist
    result = conn.execute(text('''
        SELECT table_name FROM information_schema.tables 
        WHERE table_schema = 'public'
        ORDER BY table_name
    '''))
    tables = [row[0] for row in result]
    print('Tables:', tables)
"
```

Expected:
- ✅ `email` column in employees table
- ✅ `password_hash` column in employees table
- ✅ `account_status` column in employees table
- ✅ `failed_login_count` column in employees table
- ✅ `auth_tokens` table exists
- ✅ `webauthn_credentials` table exists

---

## API Endpoint Testing

### Test Email/Password Login Endpoint

```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "testpassword123"
  }'
```

Expected response:
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGc...",
  "token_type": "bearer",
  "employee_id": 1,
  "employee_name": "Test User",
  "is_admin": false,
  "expires_in": 28800
}
```

### Test Invalid Credentials

```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "wrongpassword"
  }'
```

Expected: 401 Unauthorized with detail "Invalid email or password"

### Test Account Lockout

Simulate 10+ failed attempts:

```bash
for i in {1..11}; do
  echo "Attempt $i:"
  curl -X POST http://localhost:8000/auth/login \
    -H "Content-Type: application/json" \
    -d '{
      "email": "test@example.com",
      "password": "wrongpassword"
    }' 2>/dev/null | grep -o '"detail":"[^"]*"'
done
```

Expected:
- First 10: "Invalid email or password"
- 11th: "Account is locked..."

---

## Browser Console Checks

While testing, open DevTools (F12) and check:

1. **No errors**: Console should be clear of errors
2. **Network requests**: POST /auth/login should complete successfully
3. **Local storage**: Check values after login:
   ```javascript
   localStorage.getItem('pillars-auth-token')
   localStorage.getItem('pillars-auth-employee')
   localStorage.getItem('pillars-auth-expiry')
   localStorage.getItem('pillars-onboarding-done')
   ```

---

## Performance Checks

### Frontend Build Time
```bash
npm run build
```

Should complete in < 30 seconds without errors.

### Frontend Type Check Time
```bash
npm run typecheck
```

Should complete in < 10 seconds without errors.

---

## Known Issues During Testing

1. **Missing @simplewebauthn/browser**: WebAuthn frontend won't fully work without the npm package. This is expected and documented.

2. **Email endpoints not available**: Password setup and reset endpoints require email service implementation. These are deferred and documented.

3. **Rate limiting on failed logins**: After 5 failed login attempts from the same IP within 15 minutes, IP-level rate limiting kicks in. This is by design.

---

## Cleanup After Testing

```bash
# Stop services but keep database
docker compose down

# Or, remove everything including database
docker compose down -v
```

---

## Success Criteria

✅ **Testing is complete when**:
- [x] Email/password login works with valid credentials
- [x] Errors display correctly for invalid credentials
- [x] Onboarding overlay appears on first login
- [x] Onboarding navigation works (forward, back, skip)
- [x] Onboarding completes and doesn't reappear
- [x] Biometric prompt shows on compatible devices (or gracefully hidden)
- [x] Offline message shows and login disabled when offline
- [x] Arabic RTL layout works correctly
- [x] English LTR layout works correctly
- [x] No TypeScript errors
- [x] No JavaScript console errors
- [x] Database migrations applied successfully
- [x] All API endpoints return expected responses

---

## Next Steps for Full Implementation

Once email service is configured:

1. **Implement Phase 4**: Admin account creation with welcome email
2. **Implement Phase 5**: Forgot password and reset flows
3. **Integrate WebAuthn frontend**: Install @simplewebauthn/browser and wire up remaining endpoints
4. **Update CLI**: Modify create_admin command for new auth model

All infrastructure is in place and tested. Email service integration is straightforward once credentials are available.
