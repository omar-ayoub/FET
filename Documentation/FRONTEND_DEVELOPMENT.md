# Frontend Development Guide

## Quick Reference

### Project Tech Stack
- **React 18** — Functional components + hooks only
- **Vite 6** — Lightning-fast dev server
- **TypeScript** — Strict mode required
- **Tailwind CSS 4** — Logical properties (RTL-safe)
- **react-i18next** — Bilingual (AR/EN)
- **Dexie.js v4** — IndexedDB wrapper
- **React Router 6** — Client-side routing

---

## File Organization

```
src/
├── pages/             # Routed pages (5 pages + admin dashboard)
├── components/        # Reusable UI components
├── hooks/             # Custom React hooks (business logic)
├── services/          # Non-React utilities (API, sync, logging)
├── db/                # Dexie.js IndexedDB database
├── contexts/          # React Context providers
├── utils/             # Helper functions
├── i18n/              # Translations (ar.json, en.json)
├── admin/             # Admin dashboard (lazy-loaded)
├── App.tsx            # Root router
└── main.tsx           # Entry point
```

---

## Core Patterns

### 1. Context API (Global State)

**Example: AuthContext**

```typescript
// src/contexts/AuthContext.tsx
import { createContext, useContext, ReactNode } from 'react';

interface AuthContextType {
  user: Employee | null;
  isLoading: boolean;
  login(pin: string): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Employee | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const login = async (pin: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/auth/login', { pin });
      localStorage.setItem('pillars-token', response.access_token);
      setUser(response.user);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
```

**Usage in components**:
```typescript
function MyComponent() {
  const { user, login, logout } = useAuth();

  if (!user) return <LoginPage />;

  return (
    <div>
      <h1>Welcome, {user.name}</h1>
      <button onClick={logout}>Logout</button>
    </div>
  );
}
```

### 2. Custom Hooks (Business Logic)

All business logic goes in hooks, not components.

**Example: useExpenses**

```typescript
// src/hooks/useExpenses.ts
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { LocalExpense } from '../db/types';

export function useExpenses() {
  // useLiveQuery returns reactive data from IndexedDB
  const expenses = useLiveQuery(() => db.expenses.toArray());
  const isLoading = expenses === undefined;

  const add = async (expense: LocalExpense) => {
    await db.expenses.add(expense);
  };

  const update = async (uuid: string, patch: Partial<LocalExpense>) => {
    await db.expenses.update(uuid, patch);
  };

  const deleteExpense = async (uuid: string) => {
    await db.expenses.delete(uuid);
  };

  return {
    expenses: expenses || [],
    isLoading,
    add,
    update,
    deleteExpense,
  };
}
```

**Usage in components**:
```typescript
function ExpensesList() {
  const { expenses, isLoading, deleteExpense } = useExpenses();

  if (isLoading) return <Spinner />;

  return (
    <div>
      {expenses.map((exp) => (
        <div key={exp.device_uuid}>
          {exp.vendor} — {exp.amount} EGP
          <button onClick={() => deleteExpense(exp.device_uuid)}>Delete</button>
        </div>
      ))}
    </div>
  );
}
```

### 3. i18n (Bilingual Support)

**Setup** (src/i18n/index.ts):
```typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './ar.json';
import en from './en.json';

const savedLang = localStorage.getItem('pillars-lang') || 'ar';

i18n
  .use(initReactI18next)
  .init({
    resources: { ar: { translation: ar }, en: { translation: en } },
    lng: savedLang,
    fallbackLng: 'ar',
    interpolation: { escapeValue: false },
    ns: 'translation',
    defaultNS: 'translation',
  });

export default i18n;
```

**Translation files** (ar.json / en.json):
```json
{
  "button": {
    "submit": "إرسال",
    "cancel": "إلغاء"
  },
  "page": {
    "title": "الرئيسية"
  }
}
```

**Usage in components**:
```typescript
import { useTranslation } from 'react-i18next';

function MyComponent() {
  const { t, i18n } = useTranslation();

  return (
    <div>
      <h1>{t('page.title')}</h1>
      <button onClick={() => i18n.changeLanguage('en')}>
        {i18n.language === 'ar' ? 'English' : 'العربية'}
      </button>
    </div>
  );
}
```

### 4. Styling with Tailwind CSS 4

**Logical Properties** (RTL/LTR safe):

| Logical | Physical (Wrong!) | Purpose |
|---------|------------------|---------|
| `ps-4` | `pl-4` | padding-start (right in RTL) |
| `pe-4` | `pr-4` | padding-end (left in RTL) |
| `ms-2` | `ml-2` | margin-start |
| `me-auto` | `mr-auto` | margin-end |
| `text-start` | `text-left` | text alignment |
| `text-end` | `text-right` | text alignment |
| `inset-s-0` | `left-0` | inset positioning |

**Example component**:
```tsx
export function Card({ children }) {
  return (
    <div className="bg-white rounded-lg p-4 shadow-sm
                    dark:bg-surface-secondary dark:text-white">
      {children}
    </div>
  );
}
```

**Dark mode**:
```tsx
function Layout({ children }) {
  const { isDark } = useTheme();

  return (
    <html className={isDark ? 'dark' : ''}>
      <body className="bg-white dark:bg-slate-900">
        {children}
      </body>
    </html>
  );
}
```

### 5. Services (Non-React Utilities)

Services are pure functions/classes, no React dependencies.

**Example: API Client**

```typescript
// src/services/apiClient.ts
export const apiClient = {
  async post(path: string, body: any, options?: any) {
    const token = localStorage.getItem('pillars-token');

    const response = await fetch(`/api${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        ...options?.headers,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'API error');
    }

    return response.json();
  },

  // Similar for GET, PUT, DELETE...
};
```

**Usage in hooks**:
```typescript
export function useLogin() {
  const [error, setError] = useState<string | null>(null);

  const login = async (pin: string) => {
    try {
      const response = await apiClient.post('/auth/login', { pin });
      localStorage.setItem('pillars-token', response.access_token);
      return response.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  return { login, error };
}
```

---

## Component Development

### Page Components (pages/)

Pages are routed via React Router. Each page should:
1. Use relevant hooks (useExpenses, useSyncService, etc.)
2. Call t() for all UI text
3. Render layout + UI
4. Handle loading/error states

**Example: ReviewPage**

```typescript
// src/pages/ReviewPage.tsx
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ReviewForm } from '../components/ReviewForm';
import { useExpenses } from '../hooks/useExpenses';

export function ReviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { add } = useExpenses();

  const handleSave = async (expenseData: any) => {
    try {
      await add({
        ...expenseData,
        device_uuid: crypto.randomUUID(),
        status: 'pending',
        created_at: new Date(),
      });
      navigate('/');
    } catch (error) {
      console.error(t('error.save_failed'), error);
    }
  };

  // Post-confirm navigation depends on context:
  // - New drafts (status 'draft') → /record (fast capture loop)
  // - Edits (status 'pending_sync'/'synced'/'error') → /expenses
  const handleConfirmed = () => {
    const wasEditing = expense && expense.status !== 'draft';
    navigate(wasEditing ? '/expenses' : '/record');
  };

  return (
    <div className="space-y-6 p-4">
      <ReviewForm onSave={handleSave} onConfirmed={handleConfirmed} />
    </div>
  );
}
```

### UI Components (components/)

Reusable components should be:
- **Presentational** (receive props, minimal state)
- **Accessible** (ARIA labels, 44x44px targets)
- **Bilingual** (all text via t())
- **Responsive** (mobile-first, logical properties)

**Example: ReviewForm**

```typescript
// src/components/ReviewForm.tsx
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useClientConfig } from '../contexts/ClientConfigContext';
import { AutocompleteSuggestions } from './AutocompleteSuggestions';

interface ReviewFormProps {
  initialData?: Partial<LocalExpense>;
  onSave: (expense: LocalExpense) => Promise<void>;
}

export function ReviewForm({ initialData, onSave }: ReviewFormProps) {
  const { t } = useTranslation();
  const { ai: { allowed_categories } } = useClientConfig();
  const [formData, setFormData] = useState(initialData || {});
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(formData as LocalExpense);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Vendor field with autocomplete */}
      <div>
        <label className="block text-sm font-medium mb-2">
          {t('field.vendor')}
        </label>
        <input
          type="text"
          value={formData.vendor || ''}
          onChange={(e) => setFormData({ ...formData, vendor: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
        />
        <AutocompleteSuggestions
          value={formData.vendor}
          onSelect={(vendor) => setFormData({ ...formData, vendor })}
        />
      </div>

      {/* Amount field */}
      <div>
        <label className="block text-sm font-medium mb-2">
          {t('field.amount')}
        </label>
        <input
          type="number"
          step="0.01"
          value={formData.amount || ''}
          onChange={(e) =>
            setFormData({ ...formData, amount: parseFloat(e.target.value) })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>

      {/* Category dropdown */}
      <div>
        <label className="block text-sm font-medium mb-2">
          {t('field.category')}
        </label>
        <select
          value={formData.category || ''}
          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
        >
          <option value="">{t('placeholder.select')}</option>
          {allowed_categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Submit button */}
      <button
        type="submit"
        disabled={isSaving}
        className="w-full py-3 bg-primary-600 text-white rounded-lg font-semibold
                   disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSaving ? t('button.saving') : t('button.save')}
      </button>
    </form>
  );
}
```

---

## Database (IndexedDB with Dexie)

### Schema

```typescript
// src/db/database.ts
import { Dexie, type EntityTable } from 'dexie';

class PillarsVoiceOps extends Dexie {
  expenses!: EntityTable<LocalExpense, 'device_uuid'>;
  corrections!: EntityTable<LocalCorrection, 'id'>;
  entityGlossary!: EntityTable<LocalGlossaryEntry, 'id'>;

  constructor() {
    super('PillarsVoiceOps');
    this.version(4).stores({
      expenses: 'device_uuid, employee_id, status, synced_at',
      corrections: '++id, expense_device_uuid, field_name, is_synced',
      entityGlossary: '++id, field_name, canonical_value, usage_count',
    });
  }
}

export const db = new PillarsVoiceOps();
```

### CRUD Operations

**Create**:
```typescript
await db.expenses.add({
  device_uuid: crypto.randomUUID(),
  employee_id: 1,
  amount: 150.50,
  vendor: 'Carrefour',
  category: 'Groceries',
  status: 'draft',
  created_at: new Date(),
  synced_at: null,
});
```

**Read**:
```typescript
// Single
const expense = await db.expenses.get('550e8400-e29b-41d4-a716-446655440000');

// Query
const expenses = await db.expenses
  .where('status')
  .equals('pending')
  .toArray();

// Live query (for React)
const expenses = useLiveQuery(() =>
  db.expenses.where('employee_id').equals(userId).toArray()
);
```

**Update**:
```typescript
await db.expenses.update('device_uuid', { status: 'synced' });

// Bulk update
await db.expenses
  .where('status')
  .equals('draft')
  .modify({ status: 'pending' });
```

**Delete**:
```typescript
await db.expenses.delete('device_uuid');

// Bulk delete
await db.expenses.where('synced_at').belowOrEqual(purgeDate).delete();
```

---

## User Flow — Fast Capture Loop

The app is optimized for "capture many, batch-review later":

```
Record → (auto-transcribe) → Review → (quick-confirm) → Record → ...
```

1. **RecordPage**: Large 128px hold-to-record button. Max 2 min per segment with "Continue Recording" option.
2. **Auto-transcription**: Fires automatically when recording finishes (if online).
3. **ReviewForm**: AI pre-fills fields. "Quick confirm" when AI is correct (one tap). Project/vendor autocomplete shows most-used entries on focus. Sticky back header with arrow → navigates to `/expenses`.
4. **Post-confirm**: New drafts navigate to `/record` for the next expense. Edits (existing expenses) navigate to `/expenses` since the user was reviewing past entries.
5. **Batch review**: Users tap "Expenses" in bottom nav to review/edit past entries anytime.

---

## Offline Sync Workflow

### How It Works

1. **User records & edits** → stored in IndexedDB
2. **User saves** → marked as `status: pending`
3. **Sync service runs** (on interval or manual):
   - Check `navigator.onLine`
   - GET `/api/config/client` (for latest rules)
   - POST unsync'd expenses to `/api/expenses`
   - POST corrections to `/api/corrections/batch`
   - GET `/api/glossary/sync` (merge aliases)
4. **On success** → mark `status: synced`, set `synced_at`
5. **On failure** → retry with exponential backoff

### useSyncService Hook

```typescript
// src/hooks/useSyncService.ts
export function useSyncService() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  // Count pending records
  useEffect(() => {
    db.expenses
      .where('status')
      .equals('pending')
      .count()
      .then(setPendingCount);
  }, []);

  const sync = async () => {
    if (!navigator.onLine) {
      setError(new Error('Offline'));
      return;
    }

    setIsSyncing(true);
    try {
      // 1. Sync expenses
      const expenses = await db.expenses
        .where('status')
        .equals('pending')
        .toArray();

      for (const exp of expenses) {
        await apiClient.post('/api/expenses', exp);
        await db.expenses.update(exp.device_uuid, {
          status: 'synced',
          synced_at: new Date(),
        });
      }

      // 2. Sync corrections
      const corrections = await db.corrections
        .where('is_synced')
        .equals(false)
        .toArray();

      if (corrections.length > 0) {
        await apiClient.post('/api/corrections/batch', { corrections });
        await db.corrections.bulkUpdate(
          corrections.map((c) => ({ key: c.id, changes: { is_synced: true } }))
        );
      }

      // 3. Fetch glossary
      const glossary = await apiClient.post('/api/glossary/sync', {});
      await db.entityGlossary.bulkPut(glossary.entries);

      setPendingCount(0);
      setError(null);
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsSyncing(false);
    }
  };

  return { isSyncing, error, pendingCount, sync };
}
```

---

## Testing Components

### Unit Tests (Vitest + RTL)

```typescript
// src/components/__tests__/ReviewForm.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { ReviewForm } from '../ReviewForm';

describe('ReviewForm', () => {
  it('renders all fields', () => {
    render(<ReviewForm onSave={vi.fn()} />);

    expect(screen.getByLabelText('Vendor')).toBeInTheDocument();
    expect(screen.getByLabelText('Amount')).toBeInTheDocument();
    expect(screen.getByLabelText('Category')).toBeInTheDocument();
  });

  it('calls onSave when submitted', async () => {
    const onSave = vi.fn();
    render(<ReviewForm onSave={onSave} />);

    fireEvent.change(screen.getByLabelText('Vendor'), {
      target: { value: 'Carrefour' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    await vi.waitFor(() => {
      expect(onSave).toHaveBeenCalled();
    });
  });
});
```

### DB Tests (Dexie)

```typescript
// src/db/__tests__/expenses.test.ts
import { beforeEach, describe, it, expect } from 'vitest';
import { db } from '../database';
import { LocalExpense } from '../types';

describe('Expenses DB', () => {
  beforeEach(async () => {
    await db.expenses.clear();
  });

  it('creates expense', async () => {
    const expense: LocalExpense = {
      device_uuid: crypto.randomUUID(),
      employee_id: 1,
      amount: 150.50,
      vendor: 'Carrefour',
      category: 'Groceries',
      status: 'draft',
      created_at: new Date(),
      synced_at: null,
    };

    await db.expenses.add(expense);

    const result = await db.expenses.get(expense.device_uuid);
    expect(result?.vendor).toBe('Carrefour');
  });

  it('updates expense status', async () => {
    const uuid = crypto.randomUUID();
    await db.expenses.add({
      device_uuid: uuid,
      employee_id: 1,
      amount: 100,
      status: 'draft',
      created_at: new Date(),
    });

    await db.expenses.update(uuid, { status: 'synced' });

    const result = await db.expenses.get(uuid);
    expect(result?.status).toBe('synced');
  });
});
```

---

## Performance Tips

### 1. Code Splitting

Admin dashboard is lazy-loaded:
```typescript
const AdminApp = lazy(() => import('./admin/AdminApp'));
```

### 2. useLiveQuery for Reactive Data

Instead of polling, use Dexie's live queries:
```typescript
// Good — reactive, updates automatically
const expenses = useLiveQuery(() => db.expenses.toArray());

// Bad — stale data
const [expenses, setExpenses] = useState([]);
useEffect(() => {
  db.expenses.toArray().then(setExpenses);
}, []);
```

### 3. Memoization

Avoid re-renders of expensive components:
```typescript
const ReviewForm = memo(function ReviewForm({ onSave }) {
  // ...
});
```

### 4. Bundle Size

Check production bundle:
```bash
npm run build
# dist/index.* is the main bundle
```

---

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| "useAuth must be used within AuthProvider" | Component not wrapped | Add `<AuthProvider>` at root |
| IndexedDB quota exceeded | Too much cached data | Implement purge (auto-delete old synced records) |
| "Permission denied" | Microphone not granted | Ask user to allow microphone in browser settings |
| CORS error | API doesn't allow origin | Check `CORSMiddleware` in FastAPI |
| "Module not found" | Import path wrong | Check file exists in `src/` directory |

---

## Debugging Tips

### Browser DevTools

1. **React DevTools** — Inspect component props, state
2. **Application** tab — Check IndexedDB data
3. **Network** tab — Monitor API calls
4. **Console** — Check for JS errors
5. **Storage** tab — Check localStorage (JWT token)

### Logging

```typescript
import { useLogger } from '../hooks/useLogger';

function MyComponent() {
  const logger = useLogger();

  const handleClick = () => {
    logger.log('Button clicked', { timestamp: Date.now() });
  };

  return <button onClick={handleClick}>Click</button>;
}
```

### React Query DevTools

Not currently in project, but could add for advanced state debugging.

---

**End of Frontend Development Guide**
