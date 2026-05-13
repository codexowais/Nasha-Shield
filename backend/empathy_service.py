EMPATHY_TEMPLATES = {
    "LOW": (
        "It is good that you are looking for awareness and prevention. "
        "Staying informed helps you make safer choices."
    ),
    "MEDIUM": (
        "It sounds like you may be facing pressure or confusion. "
        "You do not have to handle this alone. "
        "Speaking with a trusted adult, counselor, mentor, teacher, or family member can help."
    ),
    "HIGH": (
        "The message shows strong risk signals such as difficulty stopping, repeated use, "
        "or emotional distress. "
        "Support from a counselor, trusted adult, or health professional is recommended."
    ),
    "CRITICAL": (
        "This may be urgent. Please contact local emergency services or a trusted adult "
        "immediately. Do not wait for online advice."
    ),
    "VOICE_MEDIUM": (
        "Your spoken message contains possible stress or urgency indicators. "
        "You do not have to manage this alone. "
        "Please reach out to a trusted person nearby."
    ),
    "VOICE_HIGH": (
        "Your spoken message contains possible stress or urgency indicators. "
        "You do not have to manage this alone. "
        "Please reach out to a trusted person nearby."
    ),
}


def generate_empathetic_response(
    risk_level: str,
    triggers: list,
    emergency: bool,
    is_voice: bool = False,
) -> str:
    """
    Generate a template-based empathetic response.
    No external LLM is used here.
    """
    if emergency:
        return EMPATHY_TEMPLATES["CRITICAL"]

    level = risk_level.upper()

    if is_voice and level in ("MEDIUM", "HIGH"):
        return EMPATHY_TEMPLATES.get(f"VOICE_{level}", EMPATHY_TEMPLATES.get(level, ""))

    return EMPATHY_TEMPLATES.get(level, EMPATHY_TEMPLATES["LOW"])
