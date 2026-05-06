import pytest
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.expenses import ExpenseUploadMetadata
from app.services.expense_service import upload_expense
from app.models.expense import Expense, ExpenseStatus


def _make_db_mock(existing=None):
    db_mock = MagicMock(spec=AsyncSession)
    execute_result = MagicMock()
    execute_result.scalar_one_or_none.return_value = existing
    db_mock.execute = AsyncMock(return_value=execute_result)
    db_mock.add = MagicMock()
    db_mock.commit = AsyncMock()
    db_mock.refresh = AsyncMock()
    return db_mock


@pytest.mark.asyncio
async def test_upload_expense_creates_new_record():
    """Test that uploading a new expense creates a record in the database."""
    db_mock = _make_db_mock(existing=None)
    employee_id = 42
    metadata = ExpenseUploadMetadata(
        device_uuid="550e8400-e29b-41d4-a716-4466554400001",
        employee_id=employee_id,
        amount=150.00,
        currency="EGP",
        vendor="Carrefour",
        category="food_beverage",
        project="Project Alpha",
        notes="Team lunch",
        raw_transcription="paid 150 EGP at Carrefour for team lunch",
        created_at=datetime.now(),
    )

    audio_file = AsyncMock()
    audio_file.filename = 'audio.webm'
    audio_file.read = AsyncMock(return_value=b'fake audio data')

    with patch('builtins.open', create=True), patch('pathlib.Path.mkdir'):
        expense, created = await upload_expense(
            db_mock, employee_id, metadata, audio_file, None
        )

    assert created is True
    assert expense.device_uuid == metadata.device_uuid
    assert expense.employee_id == employee_id
    assert expense.amount == 150.00


@pytest.mark.asyncio
async def test_upload_expense_deduplicates_by_device_uuid():
    """Test that uploading the same device_uuid returns the existing record."""
    employee_id = 42
    metadata = ExpenseUploadMetadata(
        device_uuid="550e8400-e29b-41d4-a716-4466554400001",
        employee_id=employee_id,
        amount=150.00,
        currency="EGP",
        vendor="Carrefour",
        category="food_beverage",
        project="Project Alpha",
        notes="Team lunch",
        raw_transcription="paid 150 EGP at Carrefour for team lunch",
        created_at=datetime.now(),
    )

    existing_expense = Expense(
        id=101,
        device_uuid=metadata.device_uuid,
        employee_id=employee_id,
        amount=150.00,
        currency="EGP",
        vendor="Carrefour",
        category="food_beverage",
        project="Project Alpha",
        notes="Team lunch",
        audio_path="/app/uploads/audio/550e8400-e29b-41d4-a716-4466554400001.webm",
        image_path=None,
        raw_transcription="paid 150 EGP at Carrefour for team lunch",
        status=ExpenseStatus.pending,
        created_at=datetime.now(),
        updated_at=datetime.now(),
    )

    db_mock = _make_db_mock(existing=existing_expense)

    audio_file = AsyncMock()
    audio_file.filename = 'audio.webm'
    audio_file.read = AsyncMock(return_value=b'fake audio data')

    expense, created = await upload_expense(db_mock, employee_id, metadata, audio_file, None)

    assert created is False
    assert expense.id == 101


@pytest.mark.asyncio
async def test_upload_expense_saves_image_blob():
    """Test that image blob is saved when provided."""
    db_mock = _make_db_mock(existing=None)
    employee_id = 42
    metadata = ExpenseUploadMetadata(
        device_uuid="550e8400-e29b-41d4-a716-4466554400001",
        employee_id=employee_id,
        amount=150.00,
        currency="EGP",
        vendor="Carrefour",
        category="food_beverage",
        project="Project Alpha",
        notes="Team lunch",
        raw_transcription="paid 150 EGP at Carrefour for team lunch",
        created_at=datetime.now(),
    )

    audio_file = AsyncMock()
    audio_file.filename = 'audio.webm'
    audio_file.read = AsyncMock(return_value=b'fake audio data')
    image_file = AsyncMock()
    image_file.filename = 'receipt.jpg'
    image_file.read = AsyncMock(return_value=b'fake image data')

    with patch('builtins.open', create=True), patch('pathlib.Path.mkdir'):
        expense, created = await upload_expense(
            db_mock, employee_id, metadata, audio_file, image_file
        )

    assert created is True
    assert expense.image_path is not None


@pytest.mark.asyncio
async def test_upload_expense_generates_file_paths():
    """Test that file paths are generated correctly with device_uuid."""
    db_mock = _make_db_mock(existing=None)
    employee_id = 42
    metadata = ExpenseUploadMetadata(
        device_uuid="550e8400-e29b-41d4-a716-4466554400001",
        employee_id=employee_id,
        amount=150.00,
        currency="EGP",
        vendor="Carrefour",
        category="food_beverage",
        project="Project Alpha",
        notes="Team lunch",
        raw_transcription="paid 150 EGP at Carrefour for team lunch",
        created_at=datetime.now(),
    )

    audio_file = AsyncMock()
    audio_file.filename = 'audio.webm'
    audio_file.read = AsyncMock(return_value=b'fake audio data')

    with patch('builtins.open', create=True) as mock_open, patch('pathlib.Path.mkdir'):
        await upload_expense(db_mock, employee_id, metadata, audio_file, None)

        audio_path = mock_open.call_args_list[0][0][0]
        assert '/app/uploads/audio/550e8400-e29b-41d4-a716-4466554400001.webm' in audio_path
