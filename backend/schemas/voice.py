"""
VoiceAnchor — Voice Analysis Schemas
Immutable API contracts for voice intelligence.
"""
from pydantic import BaseModel, Field
from typing import Optional


class EmotionScores(BaseModel):
    """Emotional dimension scores from voice analysis."""
    sadness: float = Field(default=0.0, ge=0, le=1)
    anxiety: float = Field(default=0.0, ge=0, le=1)
    anger: float = Field(default=0.0, ge=0, le=1)
    fear: float = Field(default=0.0, ge=0, le=1)
    calmness: float = Field(default=0.5, ge=0, le=1)


class VoiceAnalysisResponse(BaseModel):
    """Output schema for voice analysis — IMMUTABLE CONTRACT."""
    transcript: str = Field(default="", description="Transcribed text from audio")
    stress_score: float = Field(default=0.0, ge=0, le=100, description="Overall stress score 0-100")
    emotion_scores: EmotionScores = Field(default_factory=EmotionScores)
    voice_risk_level: str = Field(default="low", description="low | medium | high")
    confidence: float = Field(default=0.5, ge=0, le=1, description="Analysis confidence 0-1")
