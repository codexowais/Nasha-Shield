import re
import string
from ai_service import classify_text_with_huggingface

# ---------------------------------------------------------------------------
# Keyword lists
# ---------------------------------------------------------------------------

EMERGENCY_KEYWORDS = [
    "not responding", "unconscious", "overdose", "many pills", "took too much",
    "can't breathe", "cant breathe", "collapsed", "fainted", "no response",
    "not waking up", "stopped breathing",
    "harm myself", "hurt myself", "kill myself", "suicide", "end my life",
    "do not want to live", "dont want to live", "not want to live",
    "i want to die", "want to die", "no reason to live",
    # Hinglish
    "jawab nahi de raha", "hosh mein nahi", "behosh", "saans nahi aa rahi",
    "response nahi de raha", "zyada pills le li", "bahut pills le li",
]

DEPENDENCY_KEYWORDS = [
    "cannot stop", "can't stop", "cant stop", "every day", "daily",
    "every night", "need it", "craving", "i need drugs", "i need pills",
    "tried to stop", "go back to it", "relapse", "using again",
    "addicted", "addiction", "cannot control", "can't control", "cant control",
    "unable to stop", "use every day", "drink every day",
    # Hinglish
    "chhod nahi pa raha", "chhod nahi sakta", "roz leta hu", "roz leti hu",
    "har raat", "aadat ho gayi", "craving ho rahi", "fir se use karna hai",
    "control nahi ho raha", "roz alcohol", "roz pee raha", "roz peeta",
]

PEER_PRESSURE_STRONG = [
    "forcing", "forced", "peer pressure", "try weed", "try drugs",
    "offered me", "everyone is doing it", "group pressure",
    # Hinglish
    "dost force kar rahe", "dost bol rahe", "party mein try kar",
    "sab kar rahe hain", "group pressure",
]

PEER_PRESSURE_SUPPORT = ["friends", "party", "group"]

EMOTIONAL_DISTRESS_KEYWORDS = [
    "stress", "stressed", "anxious", "lonely", "sad", "confused",
    "trauma", "pressure", "hopeless", "overwhelmed", "depressed",
    "depression", "feeling low", "low every day", "cannot sleep",
    "can't sleep", "cant sleep", "unable to focus", "emotionally drained",
    # Hinglish
    "stress hai", "tension hai", "akela feel kar raha", "sad feel ho raha",
    "confused hu", "pressure hai", "bahut stress", "stress ho raha",
]

SUBSTANCE_KEYWORDS = [
    "weed", "drugs", "pills", "cocaine", "heroin", "substance",
    "smoke", "smoking", "alcohol", "injection", "tablets", "medication misuse",
    "vape", "vaping", "vaped", "cigarette", "cigarettes", "nicotine",
    # Hinglish
    "ganja", "charas", "daaru", "nasha", "alcohol pee",
]

ISOLATION_KEYWORDS = [
    "avoid friends", "avoiding friends", "do not want to talk",
    "dont want to talk", "not talk to anyone", "isolate myself",
    "isolated", "withdrawn",
]

AWARENESS_KEYWORDS = [
    "learn", "awareness", "prevention", "avoid", "harmful",
    "education", "information", "safe choices", "say no",
    # Hinglish
    "bachna hai", "avoid karna hai", "jaankari", "seekhna hai",
    "drugs se door rehna hai",
]

NEGATION_WORDS = [
    "not", "don't", "do not", "never", "no", "avoid", "stay away", "refuse",
]

EDUCATIONAL_CONTEXT_KEYWORDS = [
    "essay", "school project", "awareness program", "documentary", "movie",
    "news", "article", "research", "prevention campaign", "doctor prescribed",
    "prescribed by doctor", "as prescribed", "medication", "treatment",
    "hospital", "pharmacy",
]

# AI label → bonus score (only applied if ai_available and top_score >= 0.60)
AI_SCORE_MAP = {
    "emergency risk": 25,
    "dependency risk": 20,
    "relapse risk": 20,
    "peer pressure": 15,
    "emotional distress": 10,
    "drug curiosity": 10,
    "recovery support": 10,
    "general awareness": -5,
}

FALLBACK_CONFIDENCE = {
    "LOW": 0.70,
    "MEDIUM": 0.78,
    "HIGH": 0.84,
    "CRITICAL": 0.92,
}

RECOMMENDATIONS = {
    "LOW": (
        "Continue building your awareness. "
        "Stay informed about drug risks, make safe choices, and speak with a teacher, "
        "counselor, or trusted adult if you have questions."
    ),
    "MEDIUM": (
        "Use refusal skills, avoid risky environments, and speak with a trusted mentor, "
        "teacher, counselor, or family member."
    ),
    "HIGH": (
        "Strong risk signals detected. "
        "Please speak with a counselor, trusted adult, or health professional as soon as possible. "
        "You do not have to face this alone."
    ),
    "CRITICAL": (
        "This may be urgent. Contact local emergency services or a trusted adult immediately. "
        "Do not wait for online advice."
    ),
}

# ---------------------------------------------------------------------------
# Helper functions
# ---------------------------------------------------------------------------


def normalize_text(text: str) -> str:
    """Lowercase, collapse spaces, remove punctuation safely, handle contractions."""
    if not text:
        return ""
    text = text.lower()
    # Handle contractions before stripping punctuation
    text = text.replace("can't", "cant").replace("don't", "dont")
    # Remove HTML-like tags (treat as plain text)
    text = re.sub(r"<[^>]+>", " ", text)
    # Remove SQL-like injections harmlessly (treat as plain text)
    # Keep letters, digits, spaces, apostrophes and Devanagari range
    text = re.sub(r"[^\w\s\u0900-\u097F]", " ", text)
    # Collapse spaces
    text = re.sub(r"\s+", " ", text).strip()
    return text


def contains_any(text: str, keywords: list) -> bool:
    """Check if text contains any of the keywords (word/phrase boundary aware)."""
    for kw in keywords:
        pattern = r"\b" + re.escape(kw) + r"\b"
        if re.search(pattern, text):
            return True
    return False


def count_keyword_matches(text: str, keywords: list) -> int:
    """Count unique keyword matches for deterministic signal strength."""
    matches = 0
    for kw in keywords:
        pattern = r"\b" + re.escape(kw) + r"\b"
        if re.search(pattern, text):
            matches += 1
    return matches


def clamp_score(score: int, min_value: int = 0, max_value: int = 100) -> int:
    return max(min_value, min(max_value, score))


def get_risk_level(score: int) -> str:
    if score <= 30:
        return "LOW"
    elif score <= 60:
        return "MEDIUM"
    elif score <= 80:
        return "HIGH"
    else:
        return "CRITICAL"


def generate_explanation(triggers: list, risk_level: str, emergency: bool) -> str:
    if emergency:
        return (
            "The text contains urgent danger signals. "
            "This is classified as Critical risk and may require immediate attention."
        )

    if not triggers:
        return (
            "No strong risk signals were detected in the provided text. "
            f"The system classified it as {risk_level.capitalize()} risk."
        )

    trigger_str = ", ".join(triggers)
    level_descriptions = {
        "LOW": "low",
        "MEDIUM": "medium",
        "HIGH": "high",
        "CRITICAL": "critical",
    }
    level_word = level_descriptions.get(risk_level, risk_level.lower())

    return (
        f"The text shows signals related to: {trigger_str}. "
        f"Based on these signals, the system classified it as {level_word.capitalize()} risk."
    )


def generate_recommendation(risk_level: str) -> str:
    return RECOMMENDATIONS.get(risk_level, RECOMMENDATIONS["LOW"])


# ---------------------------------------------------------------------------
# Main analysis function
# ---------------------------------------------------------------------------


def analyze_risk(text: str) -> dict:
    """
    Full rule-based + AI-assisted risk analysis.
    Returns a result dict ready for the API response.
    """
    normalized = normalize_text(text)

    score = 0
    triggers = []
    emergency = False

    # --- Emergency / overdose ---
    if contains_any(normalized, EMERGENCY_KEYWORDS):
        score += 60
        triggers.append("Emergency / crisis risk")
        emergency = True

    # --- Dependency / loss of control ---
    if contains_any(normalized, DEPENDENCY_KEYWORDS):
        score += 30
        triggers.append("Dependency / loss of control")

    # --- Peer pressure ---
    has_strong_peer = contains_any(normalized, PEER_PRESSURE_STRONG)
    has_support_peer = contains_any(normalized, PEER_PRESSURE_SUPPORT)
    if has_strong_peer or (has_support_peer and contains_any(normalized, SUBSTANCE_KEYWORDS)):
        score += 20
        triggers.append("Peer pressure")

    # --- Emotional distress ---
    distress_count = count_keyword_matches(normalized, EMOTIONAL_DISTRESS_KEYWORDS)
    if distress_count:
        score += 20
        if distress_count >= 2:
            score += 15
        triggers.append("Emotional distress")

    if contains_any(normalized, ISOLATION_KEYWORDS):
        score += 15
        triggers.append("Isolation / withdrawal")

    if contains_any(normalized, ["hopeless", "depressed", "depression", "low every day"]):
        score += 15
        triggers.append("Severe emotional distress")

    # --- Drug / substance exposure ---
    substance_found = contains_any(normalized, SUBSTANCE_KEYWORDS)
    negation_found = contains_any(normalized, NEGATION_WORDS)
    educational_context = contains_any(normalized, EDUCATIONAL_CONTEXT_KEYWORDS)

    if substance_found:
        # Reduce if negation or educational context (but not if emergency/dependency)
        if (negation_found or educational_context) and not emergency and "Dependency / loss of control" not in triggers:
            score += 5  # heavily reduced
        else:
            score += 15
            triggers.append("Drug/substance exposure")

    if substance_found and "Dependency / loss of control" in triggers:
        score += 20

    # --- Awareness / prevention ---
    if contains_any(normalized, AWARENESS_KEYWORDS):
        score -= 10
        if "Awareness / prevention" not in triggers:
            triggers.append("Awareness / prevention")

    # --- Educational/medical context override ---
    # If purely educational/prevention and no emergency/dependency, cap at LOW
    if educational_context and not emergency and "Dependency / loss of control" not in triggers:
        score = min(score, 25)

    # --- Negation without other high-risk signals ---
    if negation_found and not emergency and "Dependency / loss of control" not in triggers:
        if substance_found and "Peer pressure" not in triggers:
            score = min(score, 20)

    # --- Clamp before AI ---
    score = clamp_score(score)

    # --- Hugging Face AI classification ---
    ai_result = classify_text_with_huggingface(text)
    source = "rule_engine"
    confidence = None

    if ai_result.get("ai_available"):
        source = "rule_engine + ai_classifier"
        top_label = ai_result.get("top_label", "")
        top_score = float(ai_result.get("top_score", 0.0))
        confidence = round(top_score, 2)

        if top_score >= 0.60 and top_label in AI_SCORE_MAP:
            score += AI_SCORE_MAP[top_label]

        score = clamp_score(score)

    # --- Emergency override ---
    if emergency:
        score = max(score, 90)
        score = clamp_score(score)
    else:
        score = min(score, 80)

    risk_level = get_risk_level(score)

    # Force CRITICAL if emergency
    if emergency:
        risk_level = "CRITICAL"

    # --- Final confidence ---
    if confidence is None:
        confidence = FALLBACK_CONFIDENCE.get(risk_level, 0.75)
    confidence = round(confidence, 2)

    explanation = generate_explanation(triggers, risk_level, emergency)
    recommendation = generate_recommendation(risk_level)

    return {
        "risk_level": risk_level,
        "risk_score": score,
        "confidence": confidence,
        "detected_triggers": triggers,
        "explanation": explanation,
        "recommendation": recommendation,
        "emergency": emergency,
        "source": source,
    }
