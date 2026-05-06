# VPS Phone Test — Server Log Report

**Date:** 2026-04-18
**Tester:** Omar (employee_id: 1)
**Device:** Android phone — Chrome 147.0 Mobile Safari
**IP:** 196.156.172.58

---

## Summary

| Feature | Status | Details |
|---------|--------|---------|
| App load & PWA install | ✅ Working | Full PWA loaded, service worker registered, all assets cached |
| PIN login | ✅ Working | `POST /auth/login` → 200 (246ms) |
| Voice recording + AI | ✅ Working | 3 recordings processed by OpenAI |
| Expense sync to DB | ❌ **FAILED** | `POST /api/expenses` → **500** (PermissionError) |
| Image upload | ❌ **FAILED** | Blocked by same permission error (uploads dir unwritable) |

**Bottom line:** The AI pipeline works perfectly (voice → transcription → extraction), but **no expenses were saved to the database** because the `/app/uploads` directory inside the container is owned by `root` while the app runs as `appuser`. The sync failed with a 500 error.

---

## Timeline of Events

### 17:41:29 — App Load (Phone)
- Phone hit the site, loaded `index.html` (837 bytes)
- CSS + JS bundle loaded (`index-B0aWqqaf.css`, `index-866k9M2h.js` — 188KB)
- Fonts loaded: `Inter-latin.woff2`, `NotoSansArabic-arabic.woff2`
- PWA manifest fetched, icons cached (192x192, 512x512, 512x512-maskable)
- Service worker (`sw.js`) registered, Workbox runtime loaded
- All static assets pre-cached by SW (including `AdminApp-DcTVUoOg.js`, `heic2any-Dygnmnrn.js`)

### 17:41:59 — Google TWA Check
- GoogleAssociationService hit `/.well-known/assetlinks.json` (from 66.249.93.9/10)
- Chrome checking for TWA eligibility (Trusted Web Activity)

### 17:42:10 — PIN Login (Phone)
- `POST /auth/login` → 200 (246ms)
- JWT issued successfully for employee "Omar" (id: 1)

### 17:43:07–17:43:16 — Voice Recording #1
- `POST /api/ai/process` — audio file: 194KB (normalized.wav)
- **Transcription:** gpt-4o-mini-transcribe, 2067ms, 34 chars transcribed
- **Extraction:** gpt-4o-mini — vendor: **حسنين**, category: Supplies
- ⚠️ **Amount = 0.0** → Pydantic validation failed (`Input should be greater than 0`)
- Extraction retry triggered, still got amount=0.0
- Result: transcription returned to user but extraction marked as error
- Total cost: $0.000613

### 17:43:49–17:43:53 — Voice Recording #2
- `POST /api/ai/process` — audio file: 161KB
- **Transcription:** gpt-4o-mini-transcribe, 924ms, 41 chars
- **Extraction:** gpt-4o-mini — **450 EGP** from **حسنين**, category: Supplies ✅
- No errors, clean extraction
- Total cost: $0.000431

### 17:47:29 — Expense Sync Attempt → ❌ 500 ERROR
- `POST /api/expenses` → **500 Internal Server Error**
- nginx warning: request body buffered to temp file (large multipart with audio/image)
- **Root cause:** `PermissionError: [Errno 13] Permission denied: '/app/uploads/audio'`
- The app runs as `appuser` (uid 1000) but `/app/uploads/` is owned by `root:root` (0755)
- `appuser` cannot create subdirectories (`audio/`, `images/`) inside it
- **No expense was saved to the database** (0 rows in `expenses` table)
- **No files were uploaded** (`/app/uploads/` is empty)

### 17:55:12–17:55:19 — Voice Recording #3
- `POST /api/ai/process` — audio file: 150KB
- **Transcription:** gpt-4o-mini-transcribe, 1569ms, 49 chars
- **Extraction:** gpt-4o-mini — **100 EGP** from **كوشك عما محمد**, category: Other ✅
- Clean extraction, no errors
- Total cost: $0.000422

---

## Database State

### Expenses Table
```
0 rows — no expenses were synced
```

### AI Usage Log
```
0 rows — usage was logged in-memory during requests but not persisted
(AI usage logging may be in the same transaction that failed)
```

Note: AI usage was logged to structlog (visible in container logs) but the ai_usage_log table shows 0 rows, suggesting the usage repo commits may be tied to the same session/transaction that the expense sync would use — or usage is only logged during the `/api/expenses` POST, not during `/api/ai/process`.

### Employees
```
id=1, name=Omar, is_admin=true
```

---

## Critical Bug: Upload Directory Permissions

```
Container user:  appuser (uid=1000, gid=1000)
/app/uploads/:   owned by root:root, mode 0755 (drwxr-xr-x)
```

`appuser` has **read+execute** on `/app/uploads/` but **no write permission**. When the expense service tries to `mkdir('/app/uploads/audio')`, it gets `PermissionError`.

**Stack trace:**
```
File "/app/app/services/expense_service.py", line 31, in upload_expense
    Path('/app/uploads/audio').mkdir(parents=True, exist_ok=True)
PermissionError: [Errno 13] Permission denied: '/app/uploads/audio'
```

### Fix Required
Add to `backend/Dockerfile`:
```dockerfile
RUN mkdir -p /app/uploads/audio /app/uploads/images && chown -R appuser:appuser /app/uploads
```
Or fix ownership on VPS immediately:
```bash
docker exec fet-api sh -c "mkdir -p /app/uploads/audio /app/uploads/images"
# This will fail as appuser, so run as root:
docker exec -u root fet-api sh -c "chown -R appuser:appuser /app/uploads && mkdir -p /app/uploads/audio /app/uploads/images && chown -R appuser:appuser /app/uploads"
```

---

## AI Pipeline Performance

| Recording | File Size | Transcription Time | Extraction Time | Total | Cost |
|-----------|-----------|-------------------|-----------------|-------|------|
| #1 | 194KB | 2067ms | 4685ms (retry) | ~7s | $0.000613 |
| #2 | 161KB | 924ms | 1720ms | ~3s | $0.000431 |
| #3 | 150KB | 1569ms | 1304ms | ~3s | $0.000422 |

**Total AI cost for this test session: ~$0.001466**

---

## Concurrent Sessions

Two devices were active simultaneously:
- **Phone** (Android Chrome Mobile) — main testing
- **Desktop** (Windows Chrome) — had the app open with periodic health checks every ~30s

Both sessions shared the same IP (196.156.172.58), suggesting same network.

---

## Health Check Pattern

The app sends `GET /health` every ~30 seconds from each active client. This is the frontend's connectivity check. All returned 200 throughout the test.
