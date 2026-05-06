import pytest
from datetime import datetime
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.expense import Expense, ExpenseStatus
from app.schemas.expenses import ExpenseUploadMetadata
from app.services.expense_service import update_expense


def _make_db_mock(existing=None):
    db_mock = MagicMock(spec=AsyncSession)
    execute_result = MagicMock()
    execute_result.scalar_one_or_none.return_value = existing
    db_mock.execute = AsyncMock(return_value=execute_result)
    db_mock.commit = AsyncMock()
    db_mock.refresh = AsyncMock()
    return db_mock


def _make_existing_expense(audio_path: str | None = None):
    expense = Expense(
        id=101,
        device_uuid="test-uuid-1234",
        employee_id=42,
        amount=100.0,
        currency="EGP",
        vendor="Test",
        category="Food",
        status=ExpenseStatus.pending,
        created_at=datetime.now(),
        updated_at=datetime.now(),
    )
    expense.audio_path = audio_path
    return expense


def _make_metadata():
    return ExpenseUploadMetadata(
        device_uuid="test-uuid-1234",
        employee_id=42,
        amount=200.0,
        currency="EGP",
        vendor="Updated",
        category="Transport",
        created_at=datetime.now(),
    )


@pytest.mark.asyncio
async def test_update_with_new_audio_extension_deletes_old_file():
    existing = _make_existing_expense(
        audio_path="/app/uploads/audio/test-uuid-1234.webm"
    )
    db_mock = _make_db_mock(existing=existing)
    metadata = _make_metadata()

    audio_file = AsyncMock()
    audio_file.filename = "audio.mp4"
    audio_file.read = AsyncMock(return_value=b"new audio data")

    unlinked = []
    original_unlink = Path.unlink

    def mock_unlink(self, missing_ok=False):
        unlinked.append(str(self))

    with (
        patch.object(Path, "unlink", mock_unlink),
        patch.object(Path, "mkdir"),
        patch("builtins.open", create=True),
    ):
        result = await update_expense(
            db_mock, "test-uuid-1234", 42, metadata, audio_file, None
        )

    assert len(unlinked) == 1
    assert unlinked[0] == "/app/uploads/audio/test-uuid-1234.webm"
    assert result.audio_path == "/app/uploads/audio/test-uuid-1234.mp4"


@pytest.mark.asyncio
async def test_update_with_same_audio_extension_keeps_file():
    existing = _make_existing_expense(
        audio_path="/app/uploads/audio/test-uuid-1234.webm"
    )
    db_mock = _make_db_mock(existing=existing)
    metadata = _make_metadata()

    audio_file = AsyncMock()
    audio_file.filename = "audio.webm"
    audio_file.read = AsyncMock(return_value=b"new audio data")

    unlinked = []

    def mock_unlink(self, missing_ok=False):
        unlinked.append(str(self))

    with (
        patch.object(Path, "unlink", mock_unlink),
        patch.object(Path, "mkdir"),
        patch("builtins.open", create=True),
    ):
        result = await update_expense(
            db_mock, "test-uuid-1234", 42, metadata, audio_file, None
        )

    assert len(unlinked) == 0
    assert result.audio_path == "/app/uploads/audio/test-uuid-1234.webm"


@pytest.mark.asyncio
async def test_update_with_no_existing_audio_no_delete():
    existing = _make_existing_expense(audio_path=None)
    db_mock = _make_db_mock(existing=existing)
    metadata = _make_metadata()

    audio_file = AsyncMock()
    audio_file.filename = "audio.webm"
    audio_file.read = AsyncMock(return_value=b"new audio data")

    unlinked = []

    def mock_unlink(self, missing_ok=False):
        unlinked.append(str(self))

    with (
        patch.object(Path, "unlink", mock_unlink),
        patch.object(Path, "mkdir"),
        patch("builtins.open", create=True),
    ):
        result = await update_expense(
            db_mock, "test-uuid-1234", 42, metadata, audio_file, None
        )

    assert len(unlinked) == 0
    assert result.audio_path == "/app/uploads/audio/test-uuid-1234.webm"


@pytest.mark.asyncio
async def test_update_missing_old_file_logs_warning_and_proceeds():
    existing = _make_existing_expense(
        audio_path="/app/uploads/audio/test-uuid-1234.old"
    )
    db_mock = _make_db_mock(existing=existing)
    metadata = _make_metadata()

    audio_file = AsyncMock()
    audio_file.filename = "audio.mp4"
    audio_file.read = AsyncMock(return_value=b"new audio data")

    def mock_unlink(self, missing_ok=False):
        raise OSError("File not found")

    with (
        patch.object(Path, "unlink", mock_unlink),
        patch.object(Path, "mkdir"),
        patch("builtins.open", create=True),
    ):
        result = await update_expense(
            db_mock, "test-uuid-1234", 42, metadata, audio_file, None
        )

    assert result.audio_path == "/app/uploads/audio/test-uuid-1234.mp4"
