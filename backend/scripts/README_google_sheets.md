# Google Sheets Sync Script

Standalone script that fetches completed expenses from the Pillars Integration API
and appends them as rows in a Google Sheet. Deduplicates by UUID.

## Setup

### 1. Install Dependencies

```bash
pip install google-auth gspread
```

Or rebuild the Docker image (they are in `requirements.txt`).

### 2. Google Service Account

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project → Enable Google Sheets API
3. Create a Service Account → Download JSON key file
4. Share the target Google Sheet with the service account email

### 3. Environment Variables

```bash
export INTEGRATION_API_KEY="your-api-key-here"
export INTEGRATION_API_BASE_URL="https://omarahmedayoub.xyz"
export GOOGLE_SHEET_ID="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
export GOOGLE_SERVICE_ACCOUNT_JSON="/path/to/service-account.json"
```

## Usage

### Run directly

```bash
python backend/scripts/google_sheets_sync.py --since 2026-01-01
```

### Dry run (no write)

```bash
python backend/scripts/google_sheets_sync.py --since 2026-01-01 --dry-run
```

### Inside Docker

```bash
docker compose exec api python /app/scripts/google_sheets_sync.py --since 2026-01-01
```

### CLI Arguments

| Argument | Env Var | Description |
|----------|---------|-------------|
| `--since` | — | ISO 8601 date (default: 30 days ago) |
| `--sheet-id` | `GOOGLE_SHEET_ID` | Target Google Sheet ID |
| `--api-key` | `INTEGRATION_API_KEY` | Integration API key |
| `--api-base-url` | `INTEGRATION_API_BASE_URL` | API base URL |
| `--dry-run` | — | Print rows without writing |

### Sheet Columns

| Column | Content |
|--------|---------|
| A | UUID |
| B | Date |
| C | Employee Name |
| D | Vendor |
| E | Category |
| F | Amount |
| G | Currency |
| H | Own Money (Yes/No) |
| I | AI Corrections Made (Yes/No) |
| J | Sync Timestamp |
