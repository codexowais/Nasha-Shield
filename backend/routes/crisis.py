"""
VoiceAnchor — Crisis Conversation Route
"""
import logging
from pydantic import BaseModel, Field
from typing import List, Optional
from fastapi import APIRouter

from backend.services.crisis_responder import generate_crisis_response

logger = logging.getLogger("voiceanchor.routes.crisis")
router = APIRouter()


class CrisisMessageRequest(BaseModel):
    """Input for crisis conversation."""
    message: str = Field(..., min_length=1, description="User's message")
    risk_level: Optional[str] = Field(default=None, description="Current risk level if known")
    emotions: Optional[List[str]] = Field(default=None, description="Currently detected emotions")
    stress_level: Optional[int] = Field(default=None, ge=0, le=10, description="Current stress level")


class CrisisMessageResponse(BaseModel):
    """Output for crisis conversation."""
    response: str = Field(..., description="AI compassionate response")
    risk_level: str = Field(default="low", description="Detected risk level")
    emotions: List[str] = Field(default_factory=list, description="Detected emotions")
    needs_escalation: bool = Field(default=False, description="Whether crisis escalation is needed")


@router.post(
    "/api/crisis-chat",
    response_model=CrisisMessageResponse,
)
async def crisis_chat(request: CrisisMessageRequest):
    """
    Emotionally intelligent crisis conversation endpoint.
    Responds with warm, grounded, compassionate support.
    """
    try:
        result = await generate_crisis_response(
            user_message=request.message,
            risk_level=request.risk_level,
            emotions=request.emotions,
            stress_level=request.stress_level
        )
        return CrisisMessageResponse(**result)
    except Exception as e:
        logger.error(f"Crisis chat endpoint failed: {e}")
        return CrisisMessageResponse(
            response="I hear you, and I'm glad you're reaching out. If you're in immediate distress, please call 988 or text HOME to 741741. You don't have to go through this alone.",
            risk_level="medium",
            emotions=["concern"],
            needs_escalation=False
        )
