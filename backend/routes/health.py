"""
VoiceAnchor — Health Check Route
"""
from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health_check():
    """Service health check endpoint."""
    return {
        "status": "ok",
        "service": "voiceanchor-api",
        "version": "1.0.0"
    }
