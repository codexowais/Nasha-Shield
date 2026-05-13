"""
VoiceAnchor — Journal Reflection Route
"""
import logging
from pydantic import BaseModel, Field
from fastapi import APIRouter

from backend.services.journal_reflector import generate_journal_reflection

logger = logging.getLogger("voiceanchor.routes.journal")
router = APIRouter()


class JournalReflectionRequest(BaseModel):
    """Input for journal reflection generation."""
    journal_text: str = Field(..., min_length=1, description="The journal entry text")
    risk_level: str = Field(default="low", description="Risk level from relapse analysis")


class JournalReflectionResponse(BaseModel):
    """Output for journal reflection."""
    reflection: str = Field(..., description="AI-generated compassionate reflection")


@router.post(
    "/api/journal-reflect",
    response_model=JournalReflectionResponse,
)
async def journal_reflect(request: JournalReflectionRequest):
    """
    Generate an emotionally intelligent reflection on a journal entry.
    Returns a warm, personal, mentor-like response — not a clinical report.
    """
    try:
        reflection = await generate_journal_reflection(
            journal_text=request.journal_text,
            risk_level=request.risk_level
        )
        return JournalReflectionResponse(reflection=reflection)
    except Exception as e:
        logger.error(f"Journal reflection endpoint failed: {e}")
        return JournalReflectionResponse(
            reflection="Thank you for sharing this. Writing down what you feel — especially on the hard days — is an act of self-awareness that matters more than you might think. Keep showing up for yourself."
        )
