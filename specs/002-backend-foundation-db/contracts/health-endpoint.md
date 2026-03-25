# Contract: Health Endpoint

**Feature Branch**: `002-backend-foundation-db`
**Date**: 2026-03-25
**Status**: Active
**Consumers**: PWA frontend (connectivity check per Constitution Principle I), Docker Compose health checks, future monitoring tools

---

## Endpoint

```
GET /health
```

**Authentication**: None required (FR-014, spec assumption: publicly accessible for PWA connectivity check)

---

## Response Schema

### Success Response (HTTP 200)

```json
{
  "status": "healthy",
  "database": "connected",
  "version": "0.1.0",
  "timestamp": "2026-03-25T10:30:00.000Z"
}
```

### Degraded Response (HTTP 200)

```json
{
  "status": "degraded",
  "database": "disconnected",
  "version": "0.1.0",
  "timestamp": "2026-03-25T10:30:00.000Z"
}
```

### Unhealthy Response (HTTP 503)

```json
{
  "status": "unhealthy",
  "database": "disconnected",
  "version": "0.1.0",
  "timestamp": "2026-03-25T10:30:00.000Z"
}
```

---

## Field Definitions

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `status` | `string` | YES | Overall service status. One of: `healthy`, `degraded`, `unhealthy` |
| `database` | `string` | YES | Database connectivity. One of: `connected`, `disconnected` |
| `version` | `string` | YES | Application version (from environment config) |
| `timestamp` | `string` (ISO 8601) | YES | Server timestamp at time of response |

---

## Status Determination Logic

| Condition | `status` | `database` | HTTP Code |
|-----------|----------|------------|-----------|
| App running + DB reachable | `healthy` | `connected` | 200 |
| App running + DB unreachable | `degraded` | `disconnected` | 200 |
| App not responding | `unhealthy` | `disconnected` | 503 |

**Note**: The `unhealthy` state is primarily for container orchestrator detection. If the app process is down, it won't respond at all; the 503 case covers scenarios where the app is running but fundamentally broken (e.g., critical initialization failure).

---

## Performance Requirements

- **Healthy response**: < 500ms (SC-002)
- **Degraded response**: < 2 seconds (SC-002) — includes DB connection timeout
- **DB check method**: Execute `SELECT 1` via the connection pool (lightweight, no table access)

---

## Excluded Fields (FR-014)

The following MUST NOT be included in the default health response:
- Connection pool statistics (pool size, active/idle connections)
- Query latencies or response times
- Internal error details or stack traces
- Database version or connection string
- Server hostname or IP address

---

## Consumer Notes

### PWA Frontend (Constitution Principle I)
The frontend uses this endpoint for connectivity detection:
- Polls `GET /health` every 30 seconds
- Also checks on app focus/resume events
- A successful response (any HTTP 200) means "online" — the PWA shows the sync UI
- A network error (timeout, no response) means "offline" — the PWA continues in offline mode
- The frontend should NOT check the `status` or `database` fields for connectivity — any 200 response indicates the backend is reachable

### Docker Compose Health Check
```yaml
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 30s
```

---

## Versioning

This contract is versioned alongside the application. Breaking changes (field removal, type changes, status value changes) must be documented and communicated to all consumers. Non-breaking additions (new fields) are allowed without version bump.
