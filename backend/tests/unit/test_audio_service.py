import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.schemas.audio import FfmpegHealthStatus
from app.services.audio import (
    ConversionFailedError,
    ConversionTimeoutError,
    CorruptAudioError,
    NormalizationService,
)


class TestNormalizationServiceValidateStream:
    """Tests for NormalizationService.validate_stream method."""

    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_validate_stream_success(self, mock_subprocess):
        """Test that validate_stream passes when ffmpeg probe succeeds."""
        mock_proc = AsyncMock()
        mock_proc.returncode = 0
        mock_proc.communicate = AsyncMock(return_value=(b"", b""))
        mock_subprocess.return_value = mock_proc

        service = NormalizationService()
        await service.validate_stream("/tmp/test.m4a")

        mock_subprocess.assert_called_once()
        args, kwargs = mock_subprocess.call_args
        assert "ffmpeg" in args
        assert "-v" in args
        assert "error" in args
        assert "-i" in args
        assert "/tmp/test.m4a" in args
        assert "-f" in args
        assert "null" in args

    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_validate_stream_corrupt_audio(self, mock_subprocess):
        """Test that validate_stream raises CorruptAudioError on corrupt input."""
        mock_proc = AsyncMock()
        mock_proc.returncode = 1
        mock_proc.communicate = AsyncMock(
            return_value=(b"", b"Error: Invalid data found when processing input")
        )
        mock_subprocess.return_value = mock_proc

        service = NormalizationService()
        with pytest.raises(CorruptAudioError) as exc_info:
            await service.validate_stream("/tmp/corrupt.m4a")

        assert "Invalid data found when processing input" in str(exc_info.value)


class TestNormalizationServiceConvertToWav:
    """Tests for NormalizationService.convert_to_wav method."""

    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_convert_to_wav_success(self, mock_subprocess):
        """Test successful conversion to 16kHz mono WAV."""
        mock_proc = AsyncMock()
        mock_proc.returncode = 0
        mock_proc.communicate = AsyncMock(return_value=(b"", b""))
        mock_subprocess.return_value = mock_proc

        service = NormalizationService()
        await service.convert_to_wav("/tmp/input.m4a", "/tmp/output.wav")

        mock_subprocess.assert_called_once()
        args, kwargs = mock_subprocess.call_args
        assert "ffmpeg" in args
        assert "-v" in args
        assert "error" in args
        assert "-y" in args
        assert "-i" in args
        assert "/tmp/input.m4a" in args
        assert "-ar" in args
        assert "16000" in args
        assert "-ac" in args
        assert "1" in args
        assert "-acodec" in args
        assert "pcm_s16le" in args
        assert "/tmp/output.wav" in args

    @patch("app.services.audio.asyncio.wait_for")
    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_convert_to_wav_timeout(self, mock_subprocess, mock_wait_for):
        """Test that convert_to_wav raises ConversionTimeoutError on timeout."""
        mock_proc = AsyncMock()
        mock_proc.returncode = None
        mock_proc.kill = MagicMock()
        mock_proc.communicate = AsyncMock(return_value=(b"", b""))
        mock_subprocess.return_value = mock_proc
        mock_wait_for.side_effect = asyncio.TimeoutError()

        service = NormalizationService()
        with pytest.raises(ConversionTimeoutError):
            await service.convert_to_wav("/tmp/input.m4a", "/tmp/output.wav")

        mock_proc.kill.assert_called_once()

    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_convert_to_wav_failed(self, mock_subprocess):
        """Test that convert_to_wav raises ConversionFailedError on non-zero exit."""
        mock_proc = AsyncMock()
        mock_proc.returncode = 1
        mock_proc.communicate = AsyncMock(
            return_value=(b"", b"Conversion failed: unsupported codec")
        )
        mock_subprocess.return_value = mock_proc

        service = NormalizationService()
        with pytest.raises(ConversionFailedError) as exc_info:
            await service.convert_to_wav("/tmp/input.m4a", "/tmp/output.wav")

        assert "Conversion failed: unsupported codec" in str(exc_info.value)


class TestNormalizationServiceCheckFfmpeg:
    """Tests for NormalizationService.check_ffmpeg method."""

    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_check_ffmpeg_available(self, mock_subprocess):
        """Test that check_ffmpeg returns available status when ffmpeg is installed."""
        mock_proc = AsyncMock()
        mock_proc.returncode = 0
        mock_proc.communicate = AsyncMock(
            return_value=(b"ffmpeg version 6.1.1-3 Copyright (c) 2000-2024", b"")
        )
        mock_subprocess.return_value = mock_proc

        service = NormalizationService()
        status = await service.check_ffmpeg()

        assert isinstance(status, FfmpegHealthStatus)
        assert status.status == "available"
        assert "ffmpeg version 6.1.1-3" in status.version

    @patch("app.services.audio.asyncio.create_subprocess_exec")
    async def test_check_ffmpeg_unavailable(self, mock_subprocess):
        """Test that check_ffmpeg returns unavailable status when ffmpeg is not found."""
        mock_subprocess.side_effect = FileNotFoundError("ffmpeg not found")

        service = NormalizationService()
        status = await service.check_ffmpeg()

        assert isinstance(status, FfmpegHealthStatus)
        assert status.status == "unavailable"
        assert status.version is None
