#!/usr/bin/env python3
"""Google Sheets sync script — reference integration for the Pillars Integration API.

Fetches completed expenses from the Integration API and appends them as rows
in a Google Sheet. Deduplicates by UUID against existing sheet content.

Required environment variables:
  INTEGRATION_API_KEY     — Valid API key for the integration endpoint
  INTEGRATION_API_BASE_URL — Base URL (e.g. https://omarahmedayoub.xyz)
  GOOGLE_SHEET_ID         — Target Google Sheet ID

Credential env vars (one required):
  GOOGLE_SERVICE_ACCOUNT_JSON  — Path to service account JSON key file
  GOOGLE_OAUTH2_CREDENTIALS_JSON — Path to OAuth2 user credentials JSON file
"""

import argparse
import json
import os
import sys
from datetime import datetime, timedelta
from urllib.request import Request, urlopen
from urllib.error import HTTPError


def map_expense_to_row(expense: dict) -> list:
    return [
        expense.get("uuid", ""),
        expense.get("updated_at", "")[:10] if expense.get("updated_at") else "",
        expense.get("employee", {}).get("name", ""),
        expense.get("vendor", ""),
        expense.get("category", ""),
        str(expense.get("amount", "")),
        expense.get("currency", "EGP"),
        "Yes" if expense.get("own_money") else "No",
        "Yes" if expense.get("corrections_count", 0) > 0 else "No",
        expense.get("updated_at", "") if expense.get("updated_at") else "",
    ]


def fetch_expenses(base_url: str, api_key: str, since: str | None) -> list[dict]:
    expenses = []
    url = f"{base_url}/api/integration/v1/expenses"
    params = []
    if since:
        params.append(f"since={since}")
    params.append(f"page_size=200")

    cursor = None
    while True:
        query = "&".join(params)
        if cursor:
            query += f"&cursor={cursor}"
        full_url = f"{url}?{query}" if query else url

        req = Request(full_url)
        req.add_header("Authorization", f"Bearer {api_key}")
        req.add_header("Accept", "application/json")

        try:
            with urlopen(req) as resp:
                data = json.loads(resp.read().decode())
        except HTTPError as e:
            print(f"API error: {e.code} {e.reason}", file=sys.stderr)
            if e.code == 401:
                print("Check your INTEGRATION_API_KEY", file=sys.stderr)
            sys.exit(1)

        items = data.get("items", [])
        expenses.extend(items)

        cursor = data.get("next_cursor")
        if not cursor:
            break

    return expenses


def get_google_creds():
    sa_path = os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON")
    if sa_path and os.path.isfile(sa_path):
        from google.oauth2.service_account import Credentials

        scopes = ["https://www.googleapis.com/auth/spreadsheets"]
        return Credentials.from_service_account_file(sa_path, scopes=scopes)

    oauth_path = os.getenv("GOOGLE_OAUTH2_CREDENTIALS_JSON")
    if oauth_path and os.path.isfile(oauth_path):
        from google.oauth2.credentials import Credentials

        with open(oauth_path) as f:
            info = json.load(f)
        return Credentials.from_authorized_user_info(info)

    print(
        "Error: Set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_OAUTH2_CREDENTIALS_JSON",
        file=sys.stderr,
    )
    sys.exit(1)


def main():
    parser = argparse.ArgumentParser(
        description="Sync Pillars expenses to Google Sheets"
    )
    parser.add_argument(
        "--since", help="ISO 8601 date to fetch expenses since (default: 30 days ago)"
    )
    parser.add_argument(
        "--sheet-id", help="Google Sheet ID (or set GOOGLE_SHEET_ID env var)"
    )
    parser.add_argument(
        "--api-key", help="Integration API key (or set INTEGRATION_API_KEY env var)"
    )
    parser.add_argument(
        "--api-base-url", help="API base URL (or set INTEGRATION_API_BASE_URL env var)"
    )
    parser.add_argument(
        "--dry-run", action="store_true", help="Print rows without writing to sheet"
    )
    args = parser.parse_args()

    api_key = args.api_key or os.getenv("INTEGRATION_API_KEY")
    base_url = args.api_base_url or os.getenv("INTEGRATION_API_BASE_URL", "").rstrip(
        "/"
    )
    sheet_id = args.sheet_id or os.getenv("GOOGLE_SHEET_ID")

    if not api_key:
        print("Error: --api-key or INTEGRATION_API_KEY required", file=sys.stderr)
        sys.exit(1)
    if not base_url:
        print(
            "Error: --api-base-url or INTEGRATION_API_BASE_URL required",
            file=sys.stderr,
        )
        sys.exit(1)
    if not sheet_id and not args.dry_run:
        print("Error: --sheet-id or GOOGLE_SHEET_ID required", file=sys.stderr)
        sys.exit(1)

    since = args.since
    if not since:
        since = (datetime.utcnow() - timedelta(days=30)).strftime("%Y-%m-%dT00:00:00Z")

    print(f"Fetching expenses since {since}...")
    expenses = fetch_expenses(base_url, api_key, since)
    print(f"Fetched {len(expenses)} expense(s)")

    rows = [map_expense_to_row(e) for e in expenses]

    if args.dry_run:
        print(f"\nDry run — {len(rows)} row(s):")
        for row in rows:
            print(row)
        return

    import gspread

    creds = get_google_creds()
    client = gspread.authorize(creds)
    sheet = client.open_by_key(sheet_id).sheet1

    existing_uuids = set()
    try:
        col_a = sheet.col_values(1)
        existing_uuids = set(col_a[1:])
    except Exception:
        pass

    new_rows = [r for r in rows if r[0] not in existing_uuids]

    if not new_rows:
        print("No new rows to append — all expenses already in sheet")
        return

    sheet.append_rows(new_rows)
    print(
        f"Appended {len(new_rows)} row(s), skipped {len(rows) - len(new_rows)} duplicate(s)"
    )


if __name__ == "__main__":
    main()
