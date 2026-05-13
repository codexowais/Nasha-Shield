EMERGENCY_VOICE_WORDS = [
    "help",
    "please help",
    "not responding",
    "unconscious",
    "can't breathe",
    "cant breathe",
    "many pills",
    "overdose",
    "collapsed",
    "no response",
    "not waking up",
    "stopped breathing",
]


def analyze_voice_behaviour(transcript: str, voice_features: dict) -> dict:
    """
    Analyze voice behaviour signals from transcript and voice features.
    Returns voice_score (0–40) and voice_indicators list.
    """
    if not isinstance(voice_features, dict):
        voice_features = {}

    score = 0
    indicators = []

    transcript_lower = transcript.lower() if transcript else ""

    # --- Speaking rate ---
    speaking_rate = ""
    try:
        speaking_rate = str(voice_features.get("speaking_rate", "") or "").lower().strip()
    except Exception:
        speaking_rate = ""

    if speaking_rate == "fast":
        score += 10
        indicators.append("Fast speech")
    elif speaking_rate == "slow":
        score += 8
        indicators.append("Very slow speech")

    # --- Pause count ---
    pause_count = 0
    try:
        raw_pause = voice_features.get("pause_count", 0)
        pause_count = int(raw_pause) if raw_pause is not None else 0
    except (TypeError, ValueError):
        pause_count = 0

    if pause_count >= 5:
        score += 8
        indicators.append("Frequent pauses")

    # --- Volume level ---
    volume_level = ""
    try:
        volume_level = str(voice_features.get("volume_level", "") or "").lower().strip()
    except Exception:
        volume_level = ""

    if volume_level == "high":
        score += 8
        indicators.append("High voice intensity")

    # --- Repeated words ---
    repeated_words = []
    try:
        raw_words = voice_features.get("repeated_words", [])
        if isinstance(raw_words, list):
            repeated_words = [str(w).lower() for w in raw_words if w]
    except Exception:
        repeated_words = []

    if len(repeated_words) >= 2:
        score += 6
        indicators.append("Repeated words detected")

    # Check if repeated words include emergency/help words
    help_words = {"help", "please", "stop", "no", "hurry"}
    if any(w in help_words for w in repeated_words):
        score += 15
        indicators.append("Repeated help-related words")

    # --- Emergency words in transcript ---
    emergency_detected = False
    for phrase in EMERGENCY_VOICE_WORDS:
        if phrase in transcript_lower:
            emergency_detected = True
            break

    if emergency_detected:
        score += 25
        indicators.append("Emergency speech content")

    # Clamp score
    score = max(0, min(40, score))

    return {
        "voice_score": score,
        "voice_indicators": indicators,
    }
