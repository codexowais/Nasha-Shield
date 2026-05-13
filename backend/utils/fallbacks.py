"""
VoiceAnchor — Fallback Responses
Deterministic fallback responses when AI services fail.
Ensures the frontend NEVER crashes.
"""
from backend.schemas.relapse import RelapseAnalysisResponse
from backend.schemas.voice import VoiceAnalysisResponse, EmotionScores


def get_relapse_fallback(stress_level: int = 5, craving_level: int = 3) -> RelapseAnalysisResponse:
    """Generate a deterministic fallback relapse analysis response."""
    # Simple heuristic scoring
    raw_score = (stress_level * 4) + (craving_level * 6)
    risk_score = min(raw_score, 100)

    if risk_score >= 70:
        risk_level = "high"
        needs_escalation = True
    elif risk_score >= 40:
        risk_level = "medium"
        needs_escalation = False
    else:
        risk_level = "low"
        needs_escalation = False

    emotions = []
    if stress_level >= 7:
        emotions.extend(["anxiety", "emotional overwhelm"])
    if craving_level >= 7:
        emotions.extend(["craving intensity", "vulnerability"])
    if stress_level >= 5:
        emotions.append("stress")
    if not emotions:
        emotions = ["mild concern"]

    return RelapseAnalysisResponse(
        risk_level=risk_level,
        risk_score=risk_score,
        emotion_detected=emotions,
        summary=f"Based on your reported stress level of {stress_level}/10 and craving level of {craving_level}/10, "
                f"your current risk assessment is {risk_level}. Please continue to monitor your emotional state.",
        recommended_actions=[
            "Practice 4-7-8 breathing: inhale 4s, hold 7s, exhale 8s",
            "Reach out to your support network or sponsor",
            "Write in your recovery journal about current feelings",
            "Consider a grounding exercise: name 5 things you can see",
            "Stay hydrated and ensure you've eaten recently"
        ],
        needs_escalation=needs_escalation
    )


def get_voice_fallback() -> VoiceAnalysisResponse:
    """Generate a deterministic fallback voice analysis response."""
    return VoiceAnalysisResponse(
        transcript="[Audio transcription is temporarily unavailable. Please try again shortly.]",
        stress_score=35.0,
        emotion_scores=EmotionScores(
            sadness=0.2,
            anxiety=0.3,
            anger=0.1,
            fear=0.15,
            calmness=0.55
        ),
        voice_risk_level="low",
        confidence=0.3
    )
