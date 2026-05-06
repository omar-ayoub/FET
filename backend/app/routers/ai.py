from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies.auth import get_current_employee
from app.dependencies.rate_limit import limiter
from app.models.employee import Employee
from app.schemas.ai import ExtractionResult, ExtractRequest, ImageExtractionResponse, ProcessResponse, TranscribeResponse
from app.services.ai_service import extract, extract_from_image, process, transcribe

import structlog

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/api/ai")


@router.post("/transcribe")
@limiter.limit("10/minute")
async def transcribe_audio(
    request: Request,
    file: UploadFile = File(...),
    current_employee: Employee = Depends(get_current_employee),
    db: AsyncSession = Depends(get_db),
):
    max_file_bytes = settings.ai_max_file_size_mb * 1024 * 1024
    file_bytes = await file.read()
    file_size = len(file_bytes)

    if file_size > max_file_bytes:
        logger.warning(
            "transcribe_rejected_file_too_large",
            employee_id=current_employee.id,
            file_size_bytes=file_size,
        )
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio file exceeds maximum size of {settings.ai_max_file_size_mb} MB",
        )

    if not file_bytes:
        logger.warning(
            "transcribe_rejected_empty_file",
            employee_id=current_employee.id,
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid audio file: unable to process the provided file",
        )

    transcription = await transcribe(
        file_bytes,
        file.filename or "audio.wav",
        employee_id=current_employee.id,
        db=db,
    )
    await db.commit()
    logger.info(
        "transcribe_completed",
        employee_id=current_employee.id,
        transcription_length=len(transcription),
    )

    return TranscribeResponse(transcription=transcription)


@router.post("/extract")
@limiter.limit("10/minute")
async def extract_expense(
    request: Request,
    body: ExtractRequest,
    current_employee: Employee = Depends(get_current_employee),
    db: AsyncSession = Depends(get_db),
):
    result = await extract(body.transcription, db, employee_id=current_employee.id)
    await db.commit()
    logger.info(
        "extract_completed",
        employee_id=current_employee.id,
        amount=result.amount,
        vendor=result.vendor,
        category=result.category,
    )
    return result


@router.post("/extract-image")
@limiter.limit("10/minute")
async def extract_image(
    request: Request,
    file: UploadFile = File(...),
    current_employee: Employee = Depends(get_current_employee),
    db: AsyncSession = Depends(get_db),
):
    max_file_bytes = 5 * 1024 * 1024  # 5 MB max for images
    file_bytes = await file.read()
    file_size = len(file_bytes)

    if file_size > max_file_bytes:
        logger.warning(
            "extract_image_rejected_file_too_large",
            employee_id=current_employee.id,
            file_size_bytes=file_size,
        )
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image file exceeds maximum size of 5 MB",
        )

    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty image file",
        )

    content_type = file.content_type or "image/jpeg"
    result = await extract_from_image(
        file_bytes, content_type, db, employee_id=current_employee.id
    )
    await db.commit()
    logger.info(
        "extract_image_completed",
        employee_id=current_employee.id,
        amount=result.amount,
        vendor=result.vendor,
    )
    return result


@router.post("/process")
@limiter.limit("10/minute")
async def process_audio(
    request: Request,
    file: UploadFile = File(...),
    current_employee: Employee = Depends(get_current_employee),
    db: AsyncSession = Depends(get_db),
):
    max_file_bytes = settings.ai_max_file_size_mb * 1024 * 1024
    file_bytes = await file.read()
    file_size = len(file_bytes)

    if file_size > max_file_bytes:
        logger.warning(
            "process_rejected_file_too_large",
            employee_id=current_employee.id,
            file_size_bytes=file_size,
        )
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio file exceeds maximum size of {settings.ai_max_file_size_mb} MB",
        )

    if not file_bytes:
        logger.warning(
            "process_rejected_empty_file",
            employee_id=current_employee.id,
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid audio file: unable to process the provided file",
        )

    result = await process(file_bytes, file.filename or "audio", db, employee_id=current_employee.id)
    await db.commit()
    logger.info(
        "process_completed",
        employee_id=current_employee.id,
        transcription_length=len(result.transcription),
        extraction_error=result.extraction_error,
    )

    return result
