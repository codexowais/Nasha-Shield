"""
VoiceAnchor — Crisis Conversation Service
Emotionally intelligent AI conversation for users in emotional distress.

Responds with warmth, grounding, and calm presence — never lectures,
never panics, never minimizes. Matches the user's emotional energy
and gently guides toward safety.
"""
import json
import logging
from typing import Optional

from backend.prompts.templates import CRISIS_CONVERSATION_SYSTEM_PROMPT, CRISIS_CONVERSATION_USER_PROMPT
from backend.config.settings import GEMINI_API_KEY

logger = logging.getLogger("voiceanchor.crisis")


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HEURISTIC RESPONSES — works without AI provider
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Pre-written compassionate responses for different emotional states
HEURISTIC_RESPONSES = {
    "high": [
        "I hear you, and what you're describing sounds really heavy. You don't have to figure this out alone right now. Would it help to reach out to someone you trust, or I can share some support resources?",
        "This is a really hard moment, and I want you to know it's okay to ask for help. You've made it through difficult days before. Right now, let's just focus on one thing — can you take three slow breaths with me?",
        "The weight of what you're feeling is real, and I'm not going to minimize it. But I also want you to know that reaching out — even to this screen — is a sign of strength. If you're in immediate danger, please call 988 or text HOME to 741741.",
    ],
    "medium": [
        "It sounds like today is pushing against you. That's hard, and it makes sense that you'd feel the way you do. What would one small, kind thing for yourself look like right now?",
        "I can hear the strain in what you're sharing. You don't have to have it all figured out today. Sometimes just naming what you feel — like you're doing now — is the first step toward something lighter.",
        "There's something honest in what you've written, and that honesty matters. Even on the hard days, showing up to say 'this is where I am' takes courage. Would it help to try a quick grounding exercise?",
    ],
    "low": [
        "It sounds like you're in a steady place today, and that's worth noticing. Recovery isn't always dramatic — sometimes it's these quiet, managed moments that build the strongest foundation.",
        "I hear some real awareness in what you're sharing. The fact that you're checking in with yourself, paying attention to how you feel — that's a practice that compounds over time. Keep going.",
        "Today sounds manageable, and that's something to hold onto. Not every day needs to be a breakthrough — sometimes 'okay' is exactly enough. Is there anything specific on your mind?",
    ]
}


def _get_heuristic_response(risk_level: str, user_message: str) -> str:
    """Generate a deterministic compassionate response based on risk level."""
    import hashlib
    responses = HEURISTIC_RESPONSES.get(risk_level, HEURISTIC_RESPONSES["medium"])
    # Use message hash to select a consistent response for the same input
    idx = int(hashlib.md5(user_message.encode()).hexdigest(), 16) % len(responses)
    return responses[idx]


def _detect_risk_from_message(message: str) -> tuple[str, list[str], int]:
    """Quick risk detection from a crisis message."""
    text_lower = message.lower()

    high_risk_phrases = [
        "want to relapse", "going to use", "can't stop", "want to die",
        "kill myself", "give up", "no point", "end it", "hopeless",
        "can't do this anymore", "i'm done", "nobody cares",
    ]
    medium_risk_phrases = [
        "struggling", "tempted", "craving", "anxious", "overwhelmed",
        "scared", "lonely", "can't sleep", "frustrated", "angry",
    ]

    detected_emotions = []
    stress = 5

    high_matches = sum(1 for p in high_risk_phrases if p in text_lower)
    medium_matches = sum(1 for p in medium_risk_phrases if p in text_lower)

    if high_matches > 0:
        risk_level = "high"
        stress = 9
        detected_emotions = ["severe distress", "crisis risk"]
    elif medium_matches >= 2:
        risk_level = "medium"
        stress = 7
        detected_emotions = ["emotional strain", "elevated concern"]
    elif medium_matches == 1:
        risk_level = "medium"
        stress = 6
        detected_emotions = ["mild distress"]
    else:
        risk_level = "low"
        stress = 4
        detected_emotions = ["checking in"]

    return risk_level, detected_emotions, stress


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MAIN ENTRY POINT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def generate_crisis_response(
    user_message: str,
    risk_level: Optional[str] = None,
    emotions: Optional[list[str]] = None,
    stress_level: Optional[int] = None
) -> dict:
    """
    Generate an emotionally intelligent crisis conversation response.
    Returns: { "response": str, "risk_level": str, "emotions": list, "needs_escalation": bool }
    """
    # Auto-detect context if not provided
    if not risk_level or not emotions:
        detected_risk, detected_emotions, detected_stress = _detect_risk_from_message(user_message)
        risk_level = risk_level or detected_risk
        emotions = emotions or detected_emotions
        stress_level = stress_level or detected_stress

    needs_escalation = risk_level == "high"

    # Try AI-powered response
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")

            prompt = CRISIS_CONVERSATION_USER_PROMPT.format(
                user_message=user_message[:1000],
                risk_level=risk_level,
                emotions=", ".join(emotions[:5]),
                stress_level=stress_level or 5
            )

            response = model.generate_content(
                [{"role": "user", "parts": [CRISIS_CONVERSATION_SYSTEM_PROMPT + "\n\n" + prompt]}],
                generation_config=genai.GenerationConfig(
                    temperature=0.5,  # Slightly more varied for natural conversation
                    max_output_tokens=256,
                )
            )

            ai_response = response.text.strip()
            # Clean any markdown artifacts
            if ai_response.startswith('"') and ai_response.endswith('"'):
                ai_response = ai_response[1:-1]

            return {
                "response": ai_response,
                "risk_level": risk_level,
                "emotions": emotions,
                "needs_escalation": needs_escalation
            }

        except Exception as e:
            logger.warning(f"Gemini crisis response failed, using fallback: {e}")

    # Heuristic fallback
    return {
        "response": _get_heuristic_response(risk_level, user_message),
        "risk_level": risk_level,
        "emotions": emotions,
        "needs_escalation": needs_escalation
    }
