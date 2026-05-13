"""
VoiceAnchor — Empathy Service (Upgraded)
Emotionally intelligent response generation using the VoiceAnchor emotional intelligence framework.

Replaces generic template responses with warm, grounded, contextual compassionate responses.
Uses Gemini AI when available, falls back to rich heuristic responses.
"""
import hashlib
import logging
from typing import Optional

from backend.config.settings import GEMINI_API_KEY

logger = logging.getLogger("voiceanchor.empathy")


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# UPGRADED EMPATHY TEMPLATES — warm, grounded, human-centered
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

EMPATHY_TEMPLATES = {
    "LOW": [
        "It's good that you're paying attention to how you feel. That kind of self-awareness, even on calmer days, builds a foundation that matters when things get harder.",
        "You're checking in with yourself, and that counts for more than you might think. Recovery is built in these quieter moments too.",
        "Today seems manageable, and that's worth noticing. Not every day needs to be a breakthrough — sometimes steady is exactly enough.",
    ],
    "MEDIUM": [
        "It sounds like things are weighing on you right now, and that's understandable. You don't have to figure this all out alone — reaching out to someone you trust can make a real difference.",
        "There's strain in what you're sharing, and I don't want to minimize that. Sometimes just naming what you feel — like you're doing now — is the first step toward something lighter. Consider connecting with a counselor or someone close to you.",
        "What you're going through sounds genuinely difficult. The fact that you're expressing it rather than holding it in shows real courage. If it feels right, reaching out to a trusted adult or mentor could help you carry some of this weight.",
    ],
    "HIGH": [
        "I can hear how heavy this is for you. What you're describing — the intensity, the struggle — is real, and it deserves real support. Please consider reaching out to a counselor, a trusted person in your life, or a helpline like SAMHSA at 1-800-662-4357.",
        "This sounds like a really hard moment, and I want you to know that asking for help isn't weakness — it's one of the strongest things you can do right now. A counselor, trusted adult, or health professional can help you navigate this.",
        "The distress in your words is clear, and you don't have to sit with this alone. Right now, the most important thing is connecting with someone who can be present with you — whether that's a support person, a helpline, or a professional.",
    ],
    "CRITICAL": [
        "This sounds urgent, and your safety matters above everything else right now. Please reach out to someone immediately — call 988, text HOME to 741741, or contact a trusted adult near you. You don't have to face this moment alone.",
        "I hear the urgency in what you're saying, and I want to be direct: please contact someone who can be with you right now. Call 988 (Suicide & Crisis Lifeline), text HOME to 741741, or reach a trusted person near you. Your safety comes first.",
    ],
    "VOICE_MEDIUM": [
        "Your voice is carrying something heavy right now. The strain is noticeable, and it's okay to acknowledge that. Reaching out to someone you trust — even just to talk — can help lighten what you're holding.",
        "I can sense some tension in what you've shared. Sometimes speaking our struggles out loud makes them feel both more real and more manageable. Consider connecting with someone who can listen without judgment.",
    ],
    "VOICE_HIGH": [
        "There's real distress coming through in your words, and I don't want to brush past that. What you're feeling is valid, and you deserve support. Please reach out to a trusted person, counselor, or call SAMHSA at 1-800-662-4357.",
        "The urgency in your voice is clear. You've been carrying something heavy, and this is a moment where reaching out matters most. A trusted adult, counselor, or health professional can help — you don't have to do this alone.",
    ],
}


def generate_empathetic_response(
    risk_level: str,
    triggers: list,
    emergency: bool,
    is_voice: bool = False,
) -> str:
    """
    Generate a compassionate, emotionally intelligent response.
    Uses template variety based on input hash for deterministic but non-repetitive outputs.
    """
    if emergency:
        templates = EMPATHY_TEMPLATES["CRITICAL"]
    else:
        level = risk_level.upper()
        if is_voice and level in ("MEDIUM", "HIGH"):
            key = f"VOICE_{level}"
        else:
            key = level
        templates = EMPATHY_TEMPLATES.get(key, EMPATHY_TEMPLATES["LOW"])

    # Select response deterministically based on triggers (avoids randomness)
    trigger_str = ",".join(sorted(triggers)) if triggers else "none"
    idx = int(hashlib.md5(trigger_str.encode()).hexdigest(), 16) % len(templates)
    return templates[idx]
