"""
VoiceAnchor — Relapse Analysis Schemas
Immutable API contracts for relapse intelligence.
"""
from pydantic import BaseModel, Field
from typing import List, Optional


class RelapseAnalysisRequest(BaseModel):
    """Input schema for relapse analysis endpoint."""
    journal_text: str = Field(..., min_length=1, description="User journal entry text")
    stress_level: int = Field(default=5, ge=0, le=10, description="Self-reported stress level 0-10")
    sleep_hours: float = Field(default=7, ge=0, le=24, description="Hours of sleep")
    craving_level: int = Field(default=3, ge=0, le=10, description="Self-reported craving level 0-10")


class RelapseAnalysisResponse(BaseModel):
    """Output schema for relapse analysis — IMMUTABLE CONTRACT."""
    risk_level: str = Field(..., description="low | medium | high")
    risk_score: float = Field(..., ge=0, le=100, description="Risk score 0-100")
    emotion_detected: List[str] = Field(default_factory=list, description="Detected emotions")
    summary: str = Field(..., description="AI-generated summary")
    recommended_actions: List[str] = Field(default_factory=list, description="Intervention recommendations")
    needs_escalation: bool = Field(default=False, description="Whether crisis escalation is needed")


class ErrorResponse(BaseModel):
    """Standard error response."""
    error: bool = True
    message: str = "Processing failed"
