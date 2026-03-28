# Quickstart: Audio Normalization Service

**Module 7 of 11 — Pillars Voice Ops**

## Prerequisites

- Docker Desktop running
- Modules 2 (backend) and 3 (auth) complete and passing tests
- A valid employee account in the database (for JWT testing)

---

## 1. Build and Start

After ffmpeg is added to the Dockerfile, rebuild the image:

```bash
docker compose build api
docker compose up -d
```

Verify ffmpeg is available in the container:

```bash
docker compose exec api ffmpeg -version
```

Expected: `ffmpeg version 6.x.x ...` printed to stdout.

---

## 2. Obtain a JWT

```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"pin": "1234"}'
```

Copy the `access_token` from the response.

---

## 3. Verify Health Endpoint

```bash
curl http://localhost:8000/health
```

Expected response includes:
```json
{
  "status": "healthy",
  "database": "connected",
  "ffmpeg": {
    "status": "available",
    "version": "ffmpeg version 6.1.1-3 ..."
  },
  ...
}
```

---

## 4. Normalize a Test Audio File

**Convert any audio file to normalized WAV:**

```bash
curl -X POST http://localhost:8000/api/audio/normalize \
  -H "Authorization: Bearer <your-token>" \
  -F "audio=@/path/to/test.m4a" \
  --output normalized.wav
```

Verify the output:

```bash
# Check WAV headers (requires ffprobe)
ffprobe -v quiet -print_format json -show_streams normalized.wav
```

Expected stream properties:
- `sample_rate`: `"16000"`
- `channels`: `1`
- `codec_name`: `"pcm_s16le"`

---

## 5. Test Validation Errors

**File too large (mock a large upload):**

```bash
# Create a 26MB dummy file
dd if=/dev/zero bs=1M count=26 > large.bin
curl -X POST http://localhost:8000/api/audio/normalize \
  -H "Authorization: Bearer <your-token>" \
  -F "audio=@large.bin"
# Expected: HTTP 413 {"error_code": "FILE_TOO_LARGE", ...}
```

**Non-audio file:**

```bash
curl -X POST http://localhost:8000/api/audio/normalize \
  -H "Authorization: Bearer <your-token>" \
  -F "audio=@document.pdf"
# Expected: HTTP 415 {"error_code": "UNSUPPORTED_FORMAT", ...}
```

**No auth header:**

```bash
curl -X POST http://localhost:8000/api/audio/normalize \
  -F "audio=@test.m4a"
# Expected: HTTP 401
```

---

## 6. Run Tests in Container

```bash
# All tests
docker compose exec api pytest

# Audio service unit tests only
docker compose exec api pytest tests/unit/test_audio_service.py -v

# Audio endpoint integration tests only
docker compose exec api pytest tests/integration/test_audio_endpoint.py -v
```

---

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| `ffmpeg: not found` in container | Image not rebuilt after Dockerfile change | `docker compose build api` |
| `"ffmpeg": {"status": "unavailable"}` in health | ffmpeg binary not on PATH inside container | Check `RUN apt-get install -y ffmpeg` is present in Dockerfile |
| `CONVERSION_TIMEOUT` on short files | Container CPU throttled | Increase Docker resource limits or check for background processes |
| `CORRUPT_AUDIO` on valid file | MIME type mismatch (browser sent wrong Content-Type) | Test with explicit `-H "Content-Type: audio/webm"` or check browser DevTools |
| `429 RATE_LIMIT_EXCEEDED` during tests | Test not rotating JWTs | Use different employee accounts per rate-limit test or wait 1 minute |

---

## Useful Commands

```bash
# Follow API logs
docker compose logs -f api

# Inspect temp directory for leaked files (should be empty)
docker compose exec api ls /tmp/*.wav /tmp/*.audio 2>/dev/null || echo "No temp files (good)"

# Manually test ffmpeg conversion parameters
docker compose exec api ffmpeg -i /path/to/input -ar 16000 -ac 1 -acodec pcm_s16le /tmp/test_out.wav
```
