# Quickstart: AI Transcription & Extraction Pipeline

**Module**: 008 | **Branch**: `008-ai-transcription-extraction`
**Prerequisites**: Module 7 (Audio Normalization) must be running; Module 3 (JWT Auth) must be operational.

---

## 1. Add OpenAI API Key

Add to your `.env` file (or `docker-compose.yml` environment section):

```bash
PILLARS_OPENAI_API_KEY=sk-...your-key-here...
```

Optional overrides:

```bash
PILLARS_OPENAI_MAX_RETRIES=3       # Default: 3
PILLARS_AI_MAX_FILE_SIZE_MB=25     # Default: 25 MB
```

---

## 2. Install Dependencies

```bash
# In container:
docker compose build

# Local dev (without Docker):
cd backend
pip install -r requirements.txt
```

The new dependency added is `openai>=1.0.0`.

---

## 3. Start Services

```bash
docker compose up -d
```

No database migrations are needed — Module 8 adds no new tables.

---

## 4. Verify the Endpoints Are Registered

```bash
curl http://localhost:8000/openapi.json | python -m json.tool | grep "/api/ai"
```

Expected output should show `/api/ai/transcribe`, `/api/ai/extract`, and `/api/ai/process`.

---

## 5. Get a JWT Token

```bash
# POST to auth login first
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"employee_id": 1, "pin": "1234"}' | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
```

---

## 6. Test Transcription

```bash
# Using a pre-normalized WAV file
curl -X POST http://localhost:8000/api/ai/transcribe \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@test_arabic.wav"
```

Expected response:
```json
{"transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"}
```

---

## 7. Test Extraction

```bash
curl -X POST http://localhost:8000/api/ai/extract \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه"}'
```

Expected response:
```json
{
  "amount": 35.0,
  "vendor": "KFC",
  "category": "Food & Beverage",
  "project": null,
  "notes": null
}
```

---

## 8. Test Combined Process Endpoint

```bash
# Using any audio format (mp4, webm, ogg, wav)
curl -X POST http://localhost:8000/api/ai/process \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@voice_memo.m4a"
```

Expected response:
```json
{
  "transcription": "اشتريت غداء من كنتاكي بخمسة وثلاثين جنيه",
  "expense": {
    "amount": 35.0,
    "vendor": "KFC",
    "category": "Food & Beverage",
    "project": null,
    "notes": null
  },
  "extraction_error": null
}
```

---

## 9. Run Tests

```bash
# All tests
docker compose exec api pytest

# Module 8 tests only
docker compose exec api pytest tests/unit/test_ai_service.py tests/unit/test_context_repo.py \
  tests/integration/test_ai_transcribe.py tests/integration/test_ai_extract.py \
  tests/integration/test_ai_process.py -v
```

---

## Architecture Summary

```
POST /api/ai/transcribe  ──► ai.py router ──► ai_service.transcribe()
                                                   └─► OpenAI gpt-4o-mini-transcribe

POST /api/ai/extract     ──► ai.py router ──► ai_service.extract()
                                                   ├─► context_repo.get_top_corrections()
                                                   ├─► context_repo.get_top_glossary_entries()
                                                   ├─► build_extraction_prompt()  [token budget applied]
                                                   └─► OpenAI gpt-4o-mini (JSON mode, 1 retry on bad structure)

POST /api/ai/process     ──► ai.py router ──► audio_service.normalize()  [Module 7]
                                          ──► ai_service.transcribe()
                                          ──► ai_service.extract()
                                          └─► ProcessResponse (transcription always returned)
```

---

## Common Issues

| Problem | Cause | Fix |
|---------|-------|-----|
| `401 Not authenticated` | Missing or expired JWT | Re-authenticate via `/api/auth/login` |
| `413 Request Entity Too Large` | File > 25 MB | Compress audio before upload; use Module 7's normalization to reduce file size |
| `503 Service Unavailable` | OpenAI API down after 3 retries | Check OpenAI status page; retries are automatic |
| `422 Unprocessable Entity` on extract | AI returned bad structure twice | Edge case — review the transcription for clarity; manual data entry required |
| Empty `PILLARS_OPENAI_API_KEY` | Missing env var | Add to `.env` and restart `docker compose up -d` |
