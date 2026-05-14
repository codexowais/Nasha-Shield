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
    conversation_history: Optional[List[str]] = Field(default=None, description="Recent chat turns for continuity")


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
            stress_level=request.stress_level,
            conversation_history=request.conversation_history,
        )
        return CrisisMessageResponse(**result)
    except Exception as e:
        logger.error(f"Crisis chat endpoint failed: {e}")
        return CrisisMessageResponse(
            response="Something in this moment sounds heavy enough that it should not stay only with you. iCall is at 9152987821 and Vandrevala Foundation is at 1860-2662-345; what would make reaching out possible right now?",
            risk_level="medium",
            emotions=["concern"],
            needs_escalation=False
        )
