import re

UNSAFE_REPLACEMENTS = [
    (r"you are addicted", "possible addiction-risk signals detected"),
    (r"you have addiction", "possible addiction-risk signals detected"),
    (r"this confirms addiction", "strong addiction-risk signals detected"),
    (r"you are a drug addict", "possible addiction-risk signals detected"),
    (r"you have substance use disorder", "may indicate dependency-related risk"),
    (r"definitely addicted", "strong addiction-risk signals detected"),
    (r"confirmed addict", "possible addiction-risk signals detected"),
    (r"the user is intoxicated", "possible stress or urgency indicators detected"),
    (r"the user is depressed", "possible emotional distress signals detected"),
    (r"the user is mentally ill", "possible stress or urgency indicators detected"),
    (r"you are depressed", "possible emotional distress signals detected"),
    (r"you are intoxicated", "possible stress or urgency indicators detected"),
    (r"you are mentally ill", "possible stress or urgency indicators detected"),
    (r"you have depression", "possible emotional distress signals detected"),
    (r"diagnosed with", "may show signals related to"),
    (r"you have a disorder", "may need trusted support"),
    (r"the person is definitely addicted", "possible addiction-risk signals detected"),
    (r"the user sounds addicted", "possible addiction-risk signals detected"),
]


def apply_safe_language_filter(text: str) -> str:
    """Replace unsafe diagnostic wording with safe language."""
    if not text or not text.strip():
        return text or ""

    result = text
    for pattern, replacement in UNSAFE_REPLACEMENTS:
        result = re.sub(pattern, replacement, result, flags=re.IGNORECASE)

    return result
