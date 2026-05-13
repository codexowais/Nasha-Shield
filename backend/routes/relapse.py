"""
VoiceAnchor — Relapse Analysis Route
"""
import logging
from fastapi import APIRouter, HTTPException

from backend.schemas.relapse import RelapseAnalysisRequest, RelapseAnalysisResponse, ErrorResponse
from backend.services.relapse_analyzer import analyze_relapse_with_ai
from backend.utils.fallbacks import get_relapse_fallback

logger = logging.getLogger("voiceanchor.routes.relapse")
router = APIRouter()


@router.post(
    "/api/analyze-relapse",
    response_model=RelapseAnalysisResponse,
    responses={500: {"model": ErrorResponse}}
)
async def analyze_relapse(request: RelapseAnalysisRequest):
    """
    Analyze journal entry and biometric data for relapse risk.
    Returns structured risk assessment with emotional analysis and interventions.
    """
    try:
        result = await analyze_relapse_with_ai(request)
        return result
    except Exception as e:
        logger.error(f"Relapse analysis endpoint failed: {e}")
        # NEVER crash — return fallback
        return get_relapse_fallback(request.stress_level, request.craving_level)
