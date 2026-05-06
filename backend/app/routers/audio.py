import os
import tempfile
import time

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import Response

from app.dependencies.auth import get_current_employee
from app.dependencies.rate_limit import limiter
from app.models.employee import Employee
from app.services.audio import (
    ConversionFailedError,
    ConversionTimeoutError,
    CorruptAudioError,
    NormalizationService,
)

import structlog

logger = structlog.get_logger(__name__)

router = APIRouter(prefix="/api", tags=["audio"])

MAX_FILE_SIZE = 25 * 1024 * 1024


@router.post("/audio/normalize")
@limiter.limit("10/minute")
async def normalize_audio(
    request: Request,
    audio: UploadFile = File(...),
    current_employee: Employee = Depends(get_current_employee),
):
    """
    Normalize audio file to 16kHz mono WAV.
    
    Accepts any audio format, validates and converts to WAV using ffmpeg.
    Returns the normalized WAV binary as response.
    """
    in_fd = None
    out_fd = None
    in_path = None
    out_path = None
    start_time = time.time()

    try:
        if not audio.content_type or not audio.content_type.startswith("audio/"):
            logger.warning(
                "audio_rejected_unsupported_format",
                employee_id=current_employee.id,
                content_type=audio.content_type,
            )
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail={
                    "error_code": "UNSUPPORTED_FORMAT",
                    "detail": "Unsupported file format. Only audio files are accepted.",
                },
            )

        in_fd, in_path = tempfile.mkstemp(suffix=".audio")
        out_fd, out_path = tempfile.mkstemp(suffix=".wav")

        size_bytes = 0
        with os.fdopen(in_fd, "wb") as f:
            while chunk := await audio.read(8192):
                size_bytes += len(chunk)
                if size_bytes > MAX_FILE_SIZE:
                    logger.warning(
                        "audio_rejected_file_too_large",
                        employee_id=current_employee.id,
                        size_bytes=size_bytes,
                    )
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail={
                            "error_code": "FILE_TOO_LARGE",
                            "detail": f"Audio file exceeds 25MB limit. Received: {size_bytes} bytes.",
                        },
                    )
                f.write(chunk)

        logger.info(
            "audio_upload_received",
            employee_id=current_employee.id,
            input_mime_type=audio.content_type,
            input_size_bytes=size_bytes,
        )

        service = NormalizationService()
        await service.validate_stream(in_path)
        await service.convert_to_wav(in_path, out_path)

        with open(out_path, "rb") as f:
            wav_bytes = f.read()

        conversion_duration_ms = (time.time() - start_time) * 1000

        logger.info(
            "audio_normalized",
            employee_id=current_employee.id,
            input_mime_type=audio.content_type,
            input_size_bytes=size_bytes,
            conversion_duration_ms=conversion_duration_ms,
            output_size_bytes=len(wav_bytes),
        )

        return Response(
            content=wav_bytes,
            media_type="audio/wav",
            headers={"Content-Disposition": 'attachment; filename="normalized.wav"'},
        )

    except CorruptAudioError as e:
        logger.error(
            "audio_normalization_failed",
            employee_id=current_employee.id,
            input_mime_type=audio.content_type,
            input_size_bytes=size_bytes,
            error_code="CORRUPT_AUDIO",
            error_message=str(e),
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"error_code": "CORRUPT_AUDIO", "detail": "The submitted file could not be decoded as audio."},
        )

    except ConversionFailedError as e:
        logger.error(
            "audio_normalization_failed",
            employee_id=current_employee.id,
            input_mime_type=audio.content_type,
            input_size_bytes=size_bytes,
            error_code="CONVERSION_FAILED",
            error_message=str(e),
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={"error_code": "CONVERSION_FAILED", "detail": "Audio conversion failed.", "ffmpeg_stderr": str(e)},
        )

    except ConversionTimeoutError as e:
        logger.error(
            "audio_normalization_failed",
            employee_id=current_employee.id,
            input_mime_type=audio.content_type,
            input_size_bytes=size_bytes,
            error_code="CONVERSION_TIMEOUT",
            error_message=str(e),
        )
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail={"error_code": "CONVERSION_TIMEOUT", "detail": "Audio conversion exceeded time limit."},
        )

    finally:
        # Close out_fd if it was created and hasn't been closed yet
        if out_fd is not None:
            try:
                os.close(out_fd)
            except OSError:
                pass  # Already closed
        for path in (in_path, out_path):
            if path and os.path.exists(path):
                try:
                    os.unlink(path)
                except (OSError, FileNotFoundError):
                    pass
