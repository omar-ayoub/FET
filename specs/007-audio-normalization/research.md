# Research: Audio Normalization Service

**Branch**: `007-audio-normalization` | **Date**: 2026-03-27

## Decision 1: Async Subprocess Strategy for ffmpeg

**Decision**: Use `asyncio.create_subprocess_exec` with `asyncio.wait_for` for the 30-second timeout.

**Rationale**: FastAPI runs on an async event loop (uvicorn). Blocking subprocess calls (`subprocess.run`) would stall all other requests for the duration of the conversion. `asyncio.create_subprocess_exec` launches ffmpeg as a child process and yields control back to the event loop while waiting. `asyncio.wait_for` wraps the `communicate()` call with a timeout; on timeout, it raises `asyncio.TimeoutError` which triggers cancellation of the process via `process.kill()`.

**Alternatives considered**:
- `ThreadPoolExecutor` via `loop.run_in_executor`: Valid approach for CPU-bound Python code, but subprocess management is cleaner natively in asyncio. Thread pool adds overhead and complexity for what is fundamentally an I/O-bound wait.
- `concurrent.futures.ProcessPoolExecutor`: Overkill — introduces inter-process communication overhead; ffmpeg is not a Python function.

**Implementation pattern**:
```python
async def _run_ffmpeg(args: list[str], timeout: float = 30.0) -> tuple[bytes, bytes]:
    proc = await asyncio.create_subprocess_exec(
        *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        proc.kill()
        await proc.communicate()  # drain to prevent zombie
        raise
    return stdout, stderr
```

---

## Decision 2: Rate Limiting — slowapi vs Manual Implementation

**Decision**: Use `slowapi` (v0.1.9+) with in-memory storage, keyed on authenticated user ID.

**Rationale**: `slowapi` is the de-facto FastAPI rate limiting library — a thin wrapper around `limits` that integrates with FastAPI's dependency injection and exception handling. It avoids building a custom TTL-expiring counter dict which would require careful thread-safety management in async context. The `key_func` can be customized to use `employee.id` from the JWT-verified employee object, giving per-user isolation.

**Alternatives considered**:
- Manual in-memory dict with `asyncio.Lock`: Would work but requires custom TTL management and is error-prone.
- Redis + `fastapi-limiter`: Correct choice for distributed/multi-container deployments, but the constitution confirms single-container deployment for v1 — Redis adds infrastructure complexity without benefit at this scale.
- No rate limiting (rely on JWT auth only): Rejected — a single authenticated user could saturate CPU with concurrent large-file conversions.

**Key integration points**:
- `Limiter(key_func=get_remote_address)` replaced with custom `key_func` extracting `employee.id`.
- `@limiter.limit("10/minute")` decorator on the normalize endpoint.
- `app.state.limiter = limiter` + `app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)` in `main.py`.

---

## Decision 3: Temporary File Handling

**Decision**: Use `tempfile.mkstemp()` for both input and output files, with cleanup in a `finally` block.

**Rationale**: `mkstemp()` returns a file descriptor and path, giving explicit control over when the file is opened and closed. Unlike `NamedTemporaryFile(delete=True)`, it does not auto-delete on close — which is important because ffmpeg needs the file to exist after the Python write handle is closed. The `finally` block pattern guarantees cleanup on both success and exception paths, including `TimeoutError` and `asyncio.CancelledError`.

**Alternatives considered**:
- `tempfile.NamedTemporaryFile(delete=False)`: Equivalent, but `mkstemp` is more explicit and avoids the potential for accidental early deletion.
- `tempfile.TemporaryDirectory`: Useful when multiple temp files share a lifecycle, but adds a directory layer without benefit for two files.

**Pattern**:
```python
in_fd, in_path = tempfile.mkstemp(suffix=".audio")
out_fd, out_path = tempfile.mkstemp(suffix=".wav")
os.close(in_fd)
os.close(out_fd)
try:
    # write upload bytes to in_path, run ffmpeg in_path → out_path
    ...
finally:
    for path in (in_path, out_path):
        try:
            os.unlink(path)
        except FileNotFoundError:
            pass
```

---

## Decision 4: Audio Stream Validation (Pre-flight Probe)

**Decision**: Run a lightweight ffmpeg `-f null` probe before conversion to detect corrupt/undecodable streams.

**Rationale**: Without pre-flight validation, ffmpeg may silently produce a partial or zero-byte WAV output for corrupt inputs, which would then be returned to the caller as if it succeeded. The `-f null -` output format causes ffmpeg to decode the entire input stream and discard output — it exits non-zero if the stream is undecodable, producing diagnostic stderr output. This is fast (no output encoding overhead) and catches corrupt streams reliably.

**Command**: `ffmpeg -v error -i <input_path> -f null -`

**Alternatives considered**:
- `ffprobe` for metadata-only check: Can detect container format issues but does not fully decode the audio stream — would miss codec-level corruption.
- No pre-flight check: Rejected — would produce ambiguous behavior on corrupt input.

---

## Decision 5: ffmpeg Docker Installation

**Decision**: Install ffmpeg via `apt-get install -y --no-install-recommends ffmpeg` in `python:3.12-slim`.

**Rationale**: `python:3.12-slim` is Debian-based; the official Debian `ffmpeg` package is well-maintained and includes all common codecs (aac, opus, mp3, ogg/vorbis, flac). `--no-install-recommends` keeps the image size minimal by omitting documentation and optional tools.

**Alternatives considered**:
- Static ffmpeg binary (e.g., from johnvansickle.com): Avoids apt-get overhead and can be pinned to a specific version, but adds image build complexity and requires manual download/verification.
- BtbN's ffmpeg-builds release: Same tradeoffs as static binary.
- `ffmpeg-python` Python wrapper: A Python binding, not a replacement for the ffmpeg binary — still requires ffmpeg installed system-wide.

**Dockerfile placement**: The `apt-get` layer should be placed BEFORE `COPY requirements.txt` to maximize Docker layer caching — package installation rarely changes, so it should be cached separately from Python dependencies.

---

## Decision 6: Conversion Parameters

**Decision**: `ffmpeg -i <input> -ar 16000 -ac 1 -acodec pcm_s16le <output.wav>`

**Rationale**:
- `-ar 16000`: Set sample rate to 16kHz — the optimal input for OpenAI Whisper/gpt-4o-mini-transcribe.
- `-ac 1`: Mono channel — reduces file size and matches expected input format.
- `-acodec pcm_s16le`: Signed 16-bit little-endian PCM — the standard uncompressed WAV codec. Ensures maximum compatibility with the transcription API and no lossy re-encoding.

**Full conversion command**: `ffmpeg -v error -y -i <input_path> -ar 16000 -ac 1 -acodec pcm_s16le <output_path>`

- `-v error`: Suppress informational output, only show errors in stderr.
- `-y`: Overwrite output without prompting (necessary for non-interactive subprocess).

---

## Decision 7: Response Delivery

**Decision**: Use FastAPI `StreamingResponse` reading the output WAV file in chunks.

**Rationale**: `FileResponse` requires the file to persist until after the response is sent — with async cleanup in `finally`, timing is complex. `StreamingResponse` with a generator that reads the output file and then triggers cleanup via a context manager is more explicit. Alternatively, read the entire WAV into memory (`open(out_path, 'rb').read()`) and return a `Response` — simpler for files under ~50MB.

**Decision**: For files within the expected size range (≤ ~57MB WAV output), read into memory and return `Response(content=wav_bytes, media_type="audio/wav")` with the appropriate `Content-Disposition` header. Avoids file handle lifecycle complexity with streaming.

**Headers**:
```python
headers = {"Content-Disposition": 'attachment; filename="normalized.wav"'}
return Response(content=wav_bytes, media_type="audio/wav", headers=headers)
```
