"""
VoiceAnchor — Voice Analysis Route
"""
import os
import uuid
import logging
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException

from backend.schemas.voice import VoiceAnalysisResponse
from backend.schemas.relapse import ErrorResponse
from backend.services.voice_processor import process_voice
from backend.utils.fallbacks import get_voice_fallback
from backend.config.settings import TEMP_AUDIO_DIR, ALLOWED_AUDIO_TYPES, MAX_AUDIO_SIZE_MB

logger = logging.getLogger("voiceanchor.routes.voice")
router = APIRouter()


@router.post(
    "/api/analyze-voice",
    response_model=VoiceAnalysisResponse,
    responses={400: {"model": ErrorResponse}, 500: {"model": ErrorResponse}}
)
async def analyze_voice(file: UploadFile = File(...)):
    """
    Analyze uploaded audio for emotional distress and stress indicators.
    Accepts .mp3, .wav, .m4a, .webm, .ogg files.
    """
    try:
        # Validate file extension
        file_ext = Path(file.filename or "audio.wav").suffix.lower()
        if file_ext not in ALLOWED_AUDIO_TYPES:
            raise HTTPException(
                status_code=400,
                detail={"error": True, "message": f"Unsupported audio format: {file_ext}. Supported: {', '.join(ALLOWED_AUDIO_TYPES)}"}
            )

        # Read and validate file size
        content = await file.read()
        size_mb = len(content) / (1024 * 1024)
        if size_mb > MAX_AUDIO_SIZE_MB:
            raise HTTPException(
                status_code=400,
                detail={"error": True, "message": f"File too large: {size_mb:.1f}MB. Maximum: {MAX_AUDIO_SIZE_MB}MB"}
            )

        # Save to temp file
        temp_filename = f"{uuid.uuid4().hex}{file_ext}"
        temp_path = os.path.join(TEMP_AUDIO_DIR, temp_filename)

        with open(temp_path, "wb") as f:
            f.write(content)

        # Process
        result = await process_voice(temp_path, file.filename or "audio")
        return result

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Voice analysis endpoint failed: {e}")
        return get_voice_fallback()
