import asyncio
import structlog

from app.schemas.audio import FfmpegHealthStatus

logger = structlog.get_logger(__name__)


class CorruptAudioError(Exception):
    """Raised when audio stream is corrupt or undecodable."""

    pass


class ConversionFailedError(Exception):
    """Raised when ffmpeg conversion exits with non-zero status."""

    pass


class ConversionTimeoutError(Exception):
    """Raised when ffmpeg conversion exceeds timeout."""

    pass


class NormalizationService:
    """Service for normalizing audio files using ffmpeg."""

    CONVERSION_TIMEOUT = 30.0

    async def _run_ffmpeg(self, args: list[str]) -> tuple[bytes, bytes]:
        """Run ffmpeg subprocess and return stdout, stderr."""
        proc = await asyncio.create_subprocess_exec(
            *args,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            stdout, stderr = await proc.communicate()
            return stdout, stderr
        finally:
            if proc.returncode is None:
                proc.kill()
                await proc.communicate()

    async def validate_stream(self, input_path: str) -> None:
        """
        Validate audio stream by running ffmpeg probe.

        Runs ffmpeg with -f null - to decode entire stream.
        Raises CorruptAudioError if stream is undecodable.
        """
        args = ["ffmpeg", "-v", "error", "-i", input_path, "-f", "null", "-"]
        try:
            proc = await asyncio.create_subprocess_exec(
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(), timeout=self.CONVERSION_TIMEOUT
            )
        except asyncio.TimeoutError:
            if proc.returncode is None:
                proc.kill()
                await proc.communicate()
            raise ConversionTimeoutError(
                f"Validation exceeded {self.CONVERSION_TIMEOUT}s timeout"
            )

        stderr_text = stderr.decode("utf-8", errors="ignore").strip()
        if proc.returncode != 0:
            error_msg = stderr_text[:500] or "Audio stream validation failed"
            logger.warning("audio_validation_failed", input_path=input_path, exit_code=proc.returncode, error=error_msg)
            raise CorruptAudioError(error_msg)
        if stderr_text:
            # ffmpeg often emits warnings for valid files — log but don't fail
            logger.debug("audio_validation_warnings", input_path=input_path, warnings=stderr_text[:300])

    async def convert_to_wav(self, input_path: str, output_path: str) -> None:
        """
        Convert audio to 16kHz mono WAV.
        
        Args:
            input_path: Path to input audio file
            output_path: Path where WAV file will be written
            
        Raises:
            ConversionTimeoutError: If conversion exceeds 30s timeout
            ConversionFailedError: If ffmpeg exits with non-zero status
        """
        args = [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            input_path,
            "-ar",
            "16000",
            "-ac",
            "1",
            "-acodec",
            "pcm_s16le",
            output_path,
        ]

        try:
            proc = await asyncio.create_subprocess_exec(
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(), timeout=self.CONVERSION_TIMEOUT
            )

            if proc.returncode != 0:
                error_msg = stderr.decode("utf-8", errors="ignore")[:500]
                logger.error(
                    "ffmpeg_conversion_failed",
                    input_path=input_path,
                    output_path=output_path,
                    exit_code=proc.returncode,
                    error=error_msg,
                )
                raise ConversionFailedError(error_msg)

        except asyncio.TimeoutError:
            if proc.returncode is None:
                proc.kill()
                await proc.communicate()
            logger.error(
                "ffmpeg_conversion_timeout",
                input_path=input_path,
                timeout_seconds=self.CONVERSION_TIMEOUT,
            )
            raise ConversionTimeoutError(
                f"Conversion exceeded {self.CONVERSION_TIMEOUT}s timeout"
            )

    async def check_ffmpeg(self) -> FfmpegHealthStatus:
        """
        Check ffmpeg availability and version.

        Returns FfmpegHealthStatus with availability status and version string.
        """
        try:
            proc = await asyncio.create_subprocess_exec(
                "ffmpeg",
                "-version",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, _ = await asyncio.wait_for(proc.communicate(), timeout=5.0)
            version_output = stdout.decode("utf-8", errors="ignore")

            if "ffmpeg version" in version_output:
                version_line = version_output.split("\n")[0]
                return FfmpegHealthStatus(status="available", version=version_line)

            return FfmpegHealthStatus(status="unavailable", version=None)

        except (FileNotFoundError, asyncio.TimeoutError, Exception) as e:
            logger.error("ffmpeg_check_failed", error=str(e))
            return FfmpegHealthStatus(status="unavailable", version=None)
