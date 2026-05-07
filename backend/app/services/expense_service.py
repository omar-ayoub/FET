from fastapi import UploadFile, HTTPException, status
from pathlib import Path
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.expense import Expense, ExpenseStatus
from app.schemas.expenses import ExpenseUploadMetadata


_ALLOWED_AUDIO_EXTS = {".webm", ".mp4", ".m4a", ".ogg", ".wav", ".mp3"}


def _safe_audio_ext(filename: str | None) -> str:
    ext = Path(filename or "").suffix.lower()
    return ext if ext in _ALLOWED_AUDIO_EXTS else ".webm"


async def upload_expense(
    db: AsyncSession,
    employee_id: int,
    metadata: ExpenseUploadMetadata,
    audio_file: UploadFile | None,
    image_file: UploadFile | None,
) -> tuple[Expense, bool]:
    """
    Upload an expense with optional audio and optional image.
    Returns (expense, created) tuple where created is True if new record.
    """
    # Check for existing expense by device_uuid
    result = await db.execute(
        select(Expense).where(Expense.device_uuid == metadata.device_uuid)
    )
    existing = result.scalar_one_or_none()

    if existing:
        return existing, False

    Path("/app/uploads/audio").mkdir(parents=True, exist_ok=True)
    Path("/app/uploads/images").mkdir(parents=True, exist_ok=True)

    audio_path = None
    image_path = None
    written_files: list[str] = []

    try:
        if audio_file:
            audio_ext = _safe_audio_ext(audio_file.filename)
            audio_path = f"/app/uploads/audio/{metadata.device_uuid}{audio_ext}"
            audio_content = await audio_file.read()
            with open(audio_path, "wb") as f:
                f.write(audio_content)
            written_files.append(audio_path)

        if image_file:
            image_path = f"/app/uploads/images/{metadata.device_uuid}.jpg"
            image_content = await image_file.read()
            with open(image_path, "wb") as f:
                f.write(image_content)
            written_files.append(image_path)

        expense = Expense(
            device_uuid=metadata.device_uuid,
            employee_id=employee_id,
            amount=metadata.amount or 0,
            currency=metadata.currency,
            vendor=metadata.vendor,
            category=metadata.category,
            project=metadata.project,
            notes=metadata.notes,
            audio_path=audio_path,
            image_path=image_path,
            raw_transcription=metadata.raw_transcription,
            latitude=metadata.latitude,
            longitude=metadata.longitude,
            location_accuracy=metadata.location_accuracy,
            location_captured_at=metadata.location_captured_at,
            status=ExpenseStatus.pending,
        )

        db.add(expense)
        await db.commit()
        await db.refresh(expense)
        return expense, True

    except Exception:
        for path in written_files:
            try:
                Path(path).unlink(missing_ok=True)
            except OSError:
                pass
        raise


async def update_expense(
    db: AsyncSession,
    device_uuid: str,
    employee_id: int,
    metadata: ExpenseUploadMetadata,
    audio_file: UploadFile | None,
    image_file: UploadFile | None,
) -> Expense:
    """
    Update an existing expense's metadata and optionally replace files.
    Raises 404 if the expense does not exist.
    """
    result = await db.execute(select(Expense).where(Expense.device_uuid == device_uuid))
    existing = result.scalar_one_or_none()

    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense with device_uuid {device_uuid} not found",
        )

    if existing.employee_id != employee_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to modify this expense",
        )

    # Update metadata fields
    existing.amount = metadata.amount or 0
    existing.currency = metadata.currency or existing.currency or 'EGP'
    existing.vendor = metadata.vendor
    existing.category = metadata.category
    existing.project = metadata.project
    existing.notes = metadata.notes
    existing.raw_transcription = metadata.raw_transcription
    if metadata.latitude is not None and metadata.longitude is not None:
        existing.latitude = metadata.latitude
        existing.longitude = metadata.longitude
        existing.location_accuracy = metadata.location_accuracy
        existing.location_captured_at = metadata.location_captured_at
    existing.status = ExpenseStatus.pending

    # Replace audio file if provided
    written_files: list[str] = []
    try:
        if audio_file:
            Path("/app/uploads/audio").mkdir(parents=True, exist_ok=True)
            audio_ext = _safe_audio_ext(audio_file.filename)
            audio_path = f"/app/uploads/audio/{device_uuid}{audio_ext}"
            if existing.audio_path and existing.audio_path != audio_path:
                try:
                    Path(existing.audio_path).unlink(missing_ok=True)
                except OSError as e:
                    import structlog

                    structlog.get_logger().warning(
                        "old_audio_delete_failed",
                        path=existing.audio_path,
                        error=str(e),
                    )
            content = await audio_file.read()
            with open(audio_path, "wb") as f:
                f.write(content)
            written_files.append(audio_path)
            existing.audio_path = audio_path

        # Replace image file if provided
        if image_file:
            Path("/app/uploads/images").mkdir(parents=True, exist_ok=True)
            image_path = f"/app/uploads/images/{device_uuid}.jpg"
            content = await image_file.read()
            with open(image_path, "wb") as f:
                f.write(content)
            written_files.append(image_path)
            existing.image_path = image_path

        await db.commit()
        await db.refresh(existing)
        return existing

    except Exception:
        for path in written_files:
            try:
                Path(path).unlink(missing_ok=True)
            except OSError:
                pass
        raise
