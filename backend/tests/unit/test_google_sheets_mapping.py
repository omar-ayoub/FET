"""Unit tests: Google Sheets row mapping function (pure, no network)"""

import pytest

from importlib.util import spec_from_file_location, module_from_spec


def _load_mapping_fn():
    import sys
    from pathlib import Path

    script_path = (
        Path(__file__).resolve().parent.parent.parent
        / "scripts"
        / "google_sheets_sync.py"
    )
    spec = spec_from_file_location("google_sheets_sync", script_path)
    mod = module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.map_expense_to_row


map_expense_to_row = _load_mapping_fn()


def test_happy_path():
    expense = {
        "uuid": "abc-123",
        "updated_at": "2026-05-01T09:30:00Z",
        "employee": {"id": 7, "name": "Ahmed"},
        "vendor": "Spinneys",
        "category": "Food & Beverage",
        "amount": 250.0,
        "currency": "EGP",
        "own_money": False,
        "corrections_count": 2,
    }
    row = map_expense_to_row(expense)
    assert row[0] == "abc-123"
    assert row[1] == "2026-05-01"
    assert row[2] == "Ahmed"
    assert row[3] == "Spinneys"
    assert row[4] == "Food & Beverage"
    assert row[5] == "250.0"
    assert row[6] == "EGP"
    assert row[7] == "No"
    assert row[8] == "Yes"
    assert row[9] == "2026-05-01T09:30:00Z"


def test_missing_audio_image():
    expense = {
        "uuid": "def-456",
        "updated_at": "2026-05-02T10:00:00Z",
        "employee": {"id": 8, "name": "Sara"},
        "vendor": "Carrefour",
        "category": "Transport",
        "amount": 100.0,
        "currency": "EGP",
        "own_money": True,
        "corrections_count": 0,
        "audio_url": None,
        "image_url": None,
    }
    row = map_expense_to_row(expense)
    assert row[0] == "def-456"
    assert row[7] == "Yes"
    assert row[8] == "No"


def test_corrections_count_edge_cases():
    expense = {
        "uuid": "ghi-789",
        "updated_at": "2026-05-03T11:00:00Z",
        "employee": {"id": 9, "name": "Omar"},
        "vendor": "Test",
        "category": "Supplies",
        "amount": 50,
        "currency": "EGP",
        "corrections_count": 0,
    }
    row = map_expense_to_row(expense)
    assert row[8] == "No"

    expense["corrections_count"] = 5
    row = map_expense_to_row(expense)
    assert row[8] == "Yes"
