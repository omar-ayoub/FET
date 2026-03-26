# Contract: Authentication Frontend

**Feature**: 003-pin-authentication-full | **Date**: 2026-03-25

## Routes

| Path | Component | Auth Required | Description |
|------|-----------|---------------|-------------|
| `/login` | LoginPage | NO | PIN pad login screen |
| `/` | HomePage | YES | Home (existing) |
| `/expenses` | ExpensesPage | YES | Expenses (existing) |
| `/record` | RecordPage | YES | Record (existing) |
| `/settings` | SettingsPage | YES | Settings (existing) |

## AuthContext Interface

```typescript
interface AuthContextValue {
  employee: { id: number; name: string } | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;  // true during initial token verification
  login: (pin: string) => Promise<LoginResult>;
  logout: () => void;
}

type LoginResult =
  | { success: true }
  | { success: false; error: 'invalid_credentials' }
  | { success: false; error: 'rate_limited'; retryAfter: number }
  | { success: false; error: 'network_error' };
```

## localStorage Keys

| Key | Value | Description |
|-----|-------|-------------|
| `pillars-auth-token` | JWT string | Session credential |
| `pillars-auth-employee` | JSON `{ id, name }` | Cached employee info for offline |
| `pillars-auth-expiry` | ISO 8601 timestamp | Local expiry for offline check |
| `pillars-lang` | `"ar"` or `"en"` | Existing language preference |

## PinPad Component Props

```typescript
interface PinPadProps {
  onSubmit: (pin: string) => void;
  disabled?: boolean;
  error?: string | null;
  maxLength?: number;  // default 4
}
```

- Renders 3×4 grid: digits 1-9, then [clear, 0, submit]
- Submit button disabled until `maxLength` digits entered
- PIN indicator: filled/empty circles (●/○), never shows digits
- All buttons ≥ 44×44px
- Uses logical properties (ps-*, pe-*) for RTL support

## i18n Keys (namespace: `auth`)

```json
{
  "login_title": "Login / تسجيل الدخول",
  "enter_pin": "Enter your PIN / أدخل رقم التعريف",
  "submit": "Submit / إرسال",
  "clear": "Clear / مسح",
  "invalid_pin": "Invalid PIN. Please try again. / رقم التعريف غير صحيح",
  "rate_limited": "Too many attempts. Try again in {{minutes}} minutes. / محاولات كثيرة. حاول مرة أخرى بعد {{minutes}} دقائق",
  "network_error": "Cannot connect to server / لا يمكن الاتصال بالخادم",
  "session_expired": "Session expired. Please log in again. / انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى"
}
```

## App Launch Flow

```
App Opens
  → Check localStorage for token + expiry
  → If no token → redirect to /login
  → If token exists:
      → If online: call GET /auth/verify
          → If valid → proceed to requested route
          → If invalid → clear storage, redirect to /login
      → If offline: check local expiry
          → If not expired → proceed (offline mode)
          → If expired → redirect to /login
```

## 401 Interceptor

An HTTP client wrapper (e.g., axios interceptor or fetch wrapper) catches all 401 responses from any API call and triggers `logout()` from AuthContext, redirecting to `/login` with the current path preserved in `location.state.from`.
