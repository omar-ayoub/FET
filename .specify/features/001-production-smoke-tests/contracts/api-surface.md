# API Surface Contract: Production Smoke Test Suite

**Feature**: 001-production-smoke-tests
**Date**: 2026-05-03

This document defines the exact contract each smoke test suite asserts against. It is the authoritative reference for what the suite checks — not how it checks it.

---

## Suite 1: Infrastructure

### GET /health
- **Expected status**: 200
- **Required response fields**: `{ "status": "ok", "db": true, "ffmpeg": true }`
- **Failure signal**: Any field missing, false, or non-200 response

### GET /api/config/client
- **Expected status**: 200
- **Required response keys** (assert presence and non-null):
  - `allowed_categories` (array, min 1 item)
  - `camera_capture_enabled` (boolean)
  - `own_money_toggle_enabled` (boolean)
  - `max_recording_duration_seconds` (number, > 0)
  - `sync_max_retries` (number, > 0)
  - `auto_purge_days` (number, > 0)

### HTTP redirect
- **Request**: `GET http://omarahmedayoub.xyz/health` (plain HTTP)
- **Expected**: Final response served over HTTPS (redirect followed)
- **Failure signal**: No redirect, or final URL is HTTP

### Internal tooling blocked
- **Request**: `GET /docs` and `GET /redoc`
- **Expected status**: 404 or 403 (not 200)

---

## Suite 2: Auth

### POST /auth/login — happy path
- **Request body**: `{ "pin": "<SMOKE_EMPLOYEE_PIN>" }`
- **Expected status**: 200
- **Required response fields**: `access_token` (non-empty string), `employee_id` (integer > 0), `employee_name` (non-empty string)

### GET /auth/verify — valid token
- **Header**: `Authorization: Bearer <access_token>`
- **Expected status**: 200

### POST /auth/login — invalid PIN
- **Request body**: `{ "pin": "0000" }`
- **Expected status**: 401

### POST /auth/login — rate limit (5 consecutive failures)
- **Request body**: `{ "pin": "0000" }` × 5
- **Expected status on 5th or subsequent**: 429
- **Safety**: PIN `0000` is reserved as non-existent; no real account is targeted

---

## Suite 3: Audio

### POST /api/audio/normalize — valid file
- **Auth**: employee JWT required
- **Request**: multipart, field `file` = `sample_ar.wav` (valid WAV)
- **Expected status**: 200
- **Expected response**: binary WAV bytes (content-type `audio/wav` or `application/octet-stream`)

### POST /api/audio/normalize — empty file
- **Request**: multipart, field `file` = empty bytes
- **Expected status**: 400

### POST /api/audio/normalize — oversized file
- **Request**: multipart, field `file` = bytes exceeding 25 MB
- **Expected status**: 413

### POST /api/audio/normalize — no auth
- **Request**: multipart, no Authorization header
- **Expected status**: 401

---

## Suite 4: AI (opt-in, `SMOKE_RUN_AI=true`)

### POST /api/ai/transcribe
- **Auth**: employee JWT required
- **Request**: multipart, field `file` = `sample_ar.wav`
- **Expected status**: 200
- **Required response field**: `transcription` — non-empty string

### POST /api/ai/process (full pipeline)
- **Auth**: employee JWT required
- **Request**: multipart, field `file` = `sample_ar.wav`
- **Expected status**: 200
- **Required response fields**:
  - `transcription` — non-empty string
  - `expense.amount` — positive number
  - `expense.vendor` — non-empty string
  - `extraction_error` — null (no error)

---

## Suite 5: Expenses

### POST /api/expenses — create
- **Auth**: employee JWT required
- **Request**: multipart form
  - `audio_file`: `sample_ar.wav`
  - `metadata`: JSON string `{ "device_uuid": "<generated-uuid>", "amount": 35.0, "vendor": "smoke-test-vendor", "currency": "EGP", "category": "Other" }`
- **Expected status**: 201
- **Required response field**: `device_uuid` matching the submitted UUID

### POST /api/expenses — duplicate UUID
- **Same request** as above (same `device_uuid`)
- **Expected status**: 409

### PUT /api/expenses/{uuid} — update
- **Auth**: employee JWT required
- **Request body**: `{ "vendor": "smoke-test-vendor-updated" }`
- **Expected status**: 200
- **Required**: response reflects updated `vendor`

### DELETE /admin/expenses/{uuid} — teardown (admin only)
- **Auth**: admin JWT required
- **Expected status**: 200 or 204
- **Called in**: `finally` block regardless of test outcome

---

## Suite 6: Corrections & Glossary

### POST /api/corrections/batch
- **Auth**: employee JWT required
- **Request body**:
  ```json
  [{ "device_uuid": "<test-expense-uuid>", "field_name": "vendor", "ai_value": "smoke-ai-vendor", "human_value": "smoke-human-vendor" }]
  ```
- **Expected status**: 200

### POST /api/glossary/sync
- **Auth**: employee JWT required
- **Request body**:
  ```json
  [{ "field_name": "vendor", "canonical_value": "smoke-canonical-vendor", "aliases": ["smoke-alias-1"] }]
  ```
- **Expected status**: 200

---

## Suite 7: Admin

### POST /admin/auth/login — happy path
- **Request body**: `{ "pin": "<SMOKE_ADMIN_PIN>", "password": "<SMOKE_ADMIN_PASSWORD>" }`
- **Expected status**: 200
- **Required response field**: `access_token` (non-empty string)

### POST /admin/auth/login — wrong password
- **Request body**: `{ "pin": "<SMOKE_ADMIN_PIN>", "password": "wrong" }`
- **Expected status**: 401

### GET /admin/employees
- **Auth**: admin JWT required
- **Expected status**: 200
- **Required**: response is a list (array), at least 1 item

### GET /admin/config
- **Auth**: admin JWT required
- **Expected status**: 200
- **Required**: response is non-empty

### GET /admin/system/health
- **Auth**: admin JWT required
- **Expected status**: 200

### POST /admin/employees — duplicate PIN
- **Auth**: admin JWT required
- **Request body**: `{ "name": "Smoke Duplicate", "pin": "<SMOKE_EMPLOYEE_PIN>" }` (PIN already exists)
- **Expected status**: 409
