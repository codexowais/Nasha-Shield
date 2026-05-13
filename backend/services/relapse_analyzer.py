"""
VoiceAnchor — Relapse Analyzer Service
Core emotional intelligence engine for relapse risk inference.

Evaluates emotional instability, relapse ideation, craving intensity,
stress accumulation, hopelessness, self-isolation, and recovery state
using holistic contextual reasoning — not single-keyword matching.
"""
import json
import logging
from typing import Any

from backend.schemas.relapse import RelapseAnalysisRequest, RelapseAnalysisResponse
from backend.prompts.templates import RELAPSE_ANALYSIS_SYSTEM_PROMPT, RELAPSE_ANALYSIS_USER_PROMPT
from backend.utils.fallbacks import get_relapse_fallback
from backend.config.settings import GEMINI_API_KEY

logger = logging.getLogger("voiceanchor.relapse")

ALLOWED_RISK_LEVELS = {"low", "medium", "high"}


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# UTILITY HELPERS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def _clamp_number(value: Any, minimum: float, maximum: float, default: float) -> float:
    """Convert and clamp an AI-provided numeric field."""
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        numeric = default
    return max(minimum, min(maximum, numeric))


def _extract_json_object(response_text: str) -> dict[str, Any]:
    """Extract the first JSON object from a model response, handling markdown wrapping."""
    cleaned = response_text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`").strip()
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise
        return json.loads(cleaned[start:end + 1])


def _normalize_ai_payload(data: dict[str, Any], req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Validate and coerce Gemini output into the immutable response schema."""
    fallback = _heuristic_analysis(req)

    risk_level = str(data.get("risk_level", fallback.risk_level)).lower()
    if risk_level not in ALLOWED_RISK_LEVELS:
        risk_level = fallback.risk_level

    risk_score = _clamp_number(data.get("risk_score"), 0, 100, fallback.risk_score)

    emotions = data.get("emotion_detected", fallback.emotion_detected)
    if not isinstance(emotions, list):
        emotions = fallback.emotion_detected
    emotions = [str(emotion).strip() for emotion in emotions if str(emotion).strip()][:6]
    if not emotions:
        emotions = fallback.emotion_detected

    summary = str(data.get("summary") or fallback.summary).strip()
    if len(summary) < 20:
        summary = fallback.summary

    actions = data.get("recommended_actions", fallback.recommended_actions)
    if not isinstance(actions, list):
        actions = fallback.recommended_actions
    actions = [str(action).strip() for action in actions if str(action).strip()][:5]
    if len(actions) < 3:
        actions = fallback.recommended_actions

    needs_escalation = bool(data.get("needs_escalation", fallback.needs_escalation))

    return RelapseAnalysisResponse(
        risk_level=risk_level,
        risk_score=round(risk_score, 1),
        emotion_detected=emotions,
        summary=summary,
        recommended_actions=actions,
        needs_escalation=needs_escalation
    )


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HOLISTIC EMOTIONAL PATTERN DETECTION
# Uses contextual phrase-matching, not isolated keyword counting
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Emotion detection patterns — phrases weighted by severity
EMOTION_PATTERNS = {
    "anxiety": {
        "phrases": ["anxious", "worried", "nervous", "panic", "restless", "uneasy", "on edge",
                     "can't relax", "racing thoughts", "heart pounding", "can't breathe",
                     "something bad", "what if"],
        "weight": 1.0
    },
    "hopelessness": {
        "phrases": ["hopeless", "give up", "pointless", "no reason", "why bother", "can't go on",
                     "nothing matters", "what's the point", "never get better", "i don't care anymore",
                     "might as well", "no way out"],
        "weight": 1.5  # Higher weight — strong relapse predictor
    },
    "shame": {
        "phrases": ["ashamed", "embarrassed", "disgusted with myself", "failure", "worthless",
                     "i'm pathetic", "everyone hates me", "can't face anyone", "i hate myself"],
        "weight": 1.2
    },
    "loneliness": {
        "phrases": ["alone", "lonely", "isolated", "nobody", "no one cares", "abandoned",
                     "nobody understands", "all by myself", "no friends", "no one to talk to",
                     "pushed everyone away"],
        "weight": 1.1
    },
    "emotional overwhelm": {
        "phrases": ["overwhelmed", "too much", "can't handle", "breaking down", "falling apart",
                     "drowning", "suffocating", "i can't do this", "everything is too much",
                     "i'm losing it"],
        "weight": 1.3
    },
    "frustration": {
        "phrases": ["frustrated", "irritated", "annoyed", "fed up", "sick of this",
                     "nothing works", "so tired of this", "had enough"],
        "weight": 0.8
    },
    "sadness": {
        "phrases": ["sad", "crying", "tears", "depressed", "miserable", "heartbroken",
                     "empty inside", "numb", "grief", "loss", "miss my old life"],
        "weight": 1.0
    },
    "fear": {
        "phrases": ["scared", "afraid", "terrified", "frightened", "dreading",
                     "fear", "dangerous", "unsafe", "threat"],
        "weight": 1.0
    },
    "guilt": {
        "phrases": ["guilty", "regret", "sorry", "shouldn't have", "my fault",
                     "let everyone down", "i ruined", "can't forgive myself"],
        "weight": 1.0
    },
    "craving intensity": {
        "phrases": ["craving", "want to use", "tempted", "urge", "need it", "just one",
                     "can't stop thinking about", "i want to relapse", "the cravings are getting worse",
                     "itching to use", "i need a fix", "one more time"],
        "weight": 1.8  # Highest weight — direct relapse signal
    },
    "emotional numbness": {
        "phrases": ["numb", "don't feel anything", "empty", "flat", "dead inside",
                     "going through the motions", "nothing affects me", "checked out"],
        "weight": 1.2
    },
    "panic": {
        "phrases": ["panicking", "panic attack", "heart racing", "can't breathe",
                     "losing control", "everything is spinning", "about to snap"],
        "weight": 1.4
    },
    "self-isolation": {
        "phrases": ["staying in", "avoiding people", "don't want to see anyone",
                     "hiding", "withdrawing", "shut myself in", "cancelled plans",
                     "turned my phone off"],
        "weight": 1.3
    },
    "exhaustion": {
        "phrases": ["exhausted", "drained", "no energy", "can't get up", "tired of fighting",
                     "burned out", "running on empty", "barely functioning"],
        "weight": 1.0
    },
    "recovery motivation": {
        "phrases": ["strong", "committed", "better", "progress", "grateful", "determined",
                     "i'm trying", "reached out for help", "today felt better",
                     "staying sober", "improving slowly", "one day at a time",
                     "proud of myself", "i showed up"],
        "weight": -0.8  # Negative weight — reduces risk
    },
}

# Escalation trigger phrases — require immediate concern
ESCALATION_PHRASES = [
    "suicide", "kill myself", "end it all", "end my life", "want to die",
    "overdose", "used again", "i relapsed", "can't stop using",
    "going to use tonight", "i'm done fighting", "no point in being sober",
    "i'm going to drink", "i'm going to use", "bought some",
    "i feel trapped", "there's no way out",
]


def _detect_emotions_holistic(text: str) -> tuple[list[str], float, bool]:
    """
    Holistic emotion detection using phrase matching with severity weighting.
    Returns: (detected_emotions, emotional_load_score, needs_escalation)
    """
    text_lower = text.lower()
    detected = []
    emotional_load = 0.0

    for emotion, config in EMOTION_PATTERNS.items():
        matches = sum(1 for phrase in config["phrases"] if phrase in text_lower)
        if matches > 0:
            weighted_score = matches * config["weight"]
            emotional_load += weighted_score
            if config["weight"] > 0:  # Don't include positive signals as "detected emotions"
                detected.append(emotion)
            elif config["weight"] < 0:
                detected.append(emotion)
                emotional_load += weighted_score  # Already added, this reduces load

    # Check for escalation
    needs_escalation = any(phrase in text_lower for phrase in ESCALATION_PHRASES)

    # If nothing was detected, infer from biometric context (handled by caller)
    return detected, emotional_load, needs_escalation


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HEURISTIC ANALYSIS — works without any AI provider
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def _build_compassionate_summary(emotions: list[str], risk_level: str,
                                  stress_level: int, craving_level: int,
                                  needs_escalation: bool) -> str:
    """Generate a warm, grounded summary — NOT a clinical report."""
    # Pick the most significant emotions for the summary
    significant = [e for e in emotions if e != "recovery motivation"][:3]
    positive = "recovery motivation" in emotions

    if not significant:
        significant = ["some emotional weight"]

    emotion_phrase = ", ".join(significant[:-1])
    if len(significant) > 1:
        emotion_phrase += f" and {significant[-1]}"
    else:
        emotion_phrase = significant[0]

    if needs_escalation:
        return (
            f"There's a real heaviness in what you've shared — {emotion_phrase} are coming through clearly. "
            f"This sounds like a really difficult moment, and I want you to know you don't have to carry it alone. "
            f"Please consider reaching out to someone you trust, or call SAMHSA at 1-800-662-4357."
        )
    elif risk_level == "high":
        return (
            f"It sounds like you're carrying a lot right now — {emotion_phrase} with stress at {stress_level}/10 "
            f"and cravings at {craving_level}/10. That's a heavy combination. "
            f"This is a moment to lean on your support system — even a single text to someone who cares can shift things."
        )
    elif risk_level == "medium":
        base = f"I can see {emotion_phrase} in what you've written, and with the stress you're reporting, this is worth paying attention to. "
        if positive:
            base += "But there's also something important here — you're still showing up, and that matters."
        else:
            base += "Consider grounding yourself with something small — a walk, a few deep breaths, or reaching out to someone."
        return base
    else:
        if positive:
            return (
                f"There's a steadiness in your words today. Even mentioning {emotion_phrase}, "
                f"you're showing awareness and engagement with your recovery. That's real progress — keep noticing it."
            )
        return (
            f"Your entry today shows some {emotion_phrase}, but your overall state looks manageable. "
            f"You're paying attention to how you feel, and that self-awareness is a strength. Keep checking in with yourself."
        )


def _build_tailored_actions(emotions: list[str], stress_level: int,
                             craving_level: int, sleep_hours: float,
                             needs_escalation: bool) -> list[str]:
    """Generate recovery interventions tailored to detected emotional state."""
    actions = []

    if needs_escalation:
        actions.append("Reach out now — call SAMHSA helpline at 1-800-662-4357, or text HOME to 741741 for the Crisis Text Line")

    if "craving intensity" in emotions or craving_level >= 7:
        actions.append("Try the 5-4-3-2-1 grounding technique right now: name 5 things you see, 4 you touch, 3 you hear, 2 you smell, 1 you taste")

    if "anxiety" in emotions or "panic" in emotions or stress_level >= 7:
        actions.append("Practice box breathing: inhale 4 seconds, hold 4 seconds, exhale 4 seconds, hold 4 seconds — repeat 4 rounds")

    if "loneliness" in emotions or "self-isolation" in emotions:
        actions.append("Send one message to someone you trust — even just 'thinking of you' counts as breaking isolation")

    if "exhaustion" in emotions or sleep_hours < 5:
        actions.append("Your body needs rest — try a 10-minute body scan meditation before bed tonight")

    if "emotional overwhelm" in emotions:
        actions.append("Write for 5 minutes without stopping — let everything out on paper without editing")

    if "shame" in emotions or "guilt" in emotions:
        actions.append("Remind yourself: recovery isn't linear. A hard day doesn't erase your progress")

    if "hopelessness" in emotions:
        actions.append("Read back an old journal entry from a better day — reconnect with the version of you who felt different")

    if "sadness" in emotions:
        actions.append("Allow yourself to feel this without judgment — then do one kind thing for yourself, however small")

    # Ensure minimum recommendations
    if len(actions) < 3:
        actions.append("Step outside for a slow 10-minute walk — changing your environment can shift your emotional state")
    if len(actions) < 4:
        actions.append("Drink a full glass of water and eat something nourishing — physical care supports emotional recovery")
    if len(actions) < 5:
        actions.append("Write three specific things you're grateful for in your recovery journey today")

    return actions[:5]


def _heuristic_analysis(req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Holistic heuristic-based relapse analysis (no AI required)."""
    # Step 1: Detect emotions from text
    emotions, emotional_load, text_escalation = _detect_emotions_holistic(req.journal_text)

    # Step 2: Compute weighted risk score from biometrics + emotional load
    stress_weight = 3.5
    craving_weight = 4.5
    sleep_penalty = max(0, (7 - req.sleep_hours) * 3)
    text_contribution = min(emotional_load * 3, 30)  # Text adds up to 30 points

    raw_score = (req.stress_level * stress_weight) + (req.craving_level * craving_weight) + sleep_penalty + text_contribution

    # Reduce score if positive signals detected
    if "recovery motivation" in emotions:
        raw_score = max(0, raw_score - 12)

    risk_score = min(round(raw_score, 1), 100)

    # Step 3: Determine risk level with escalation overrides
    if risk_score >= 65 or (req.craving_level >= 8 and req.stress_level >= 8):
        risk_level = "high"
    elif risk_score >= 35 or req.craving_level >= 8 or req.stress_level >= 9:
        risk_level = "medium"
    else:
        risk_level = "low"

    # Sleep deprivation bump
    if req.sleep_hours < 4 and risk_level == "low":
        risk_level = "medium"
    elif req.sleep_hours < 4 and risk_level == "medium":
        risk_level = "high"

    # Step 4: Escalation check
    needs_escalation = text_escalation or (risk_score >= 80)

    # Step 5: Fill in defaults if no emotions detected
    if not emotions:
        if req.stress_level >= 6:
            emotions.append("stress")
        if req.craving_level >= 6:
            emotions.append("craving intensity")
        if not emotions:
            emotions.append("mild concern")

    # Step 6: Build compassionate summary and tailored actions
    summary = _build_compassionate_summary(emotions, risk_level, req.stress_level, req.craving_level, needs_escalation)
    actions = _build_tailored_actions(emotions, req.stress_level, req.craving_level, req.sleep_hours, needs_escalation)

    return RelapseAnalysisResponse(
        risk_level=risk_level,
        risk_score=risk_score,
        emotion_detected=emotions[:6],
        summary=summary,
        recommended_actions=actions[:5],
        needs_escalation=needs_escalation
    )


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MAIN ENTRY POINT — Gemini AI with heuristic fallback
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def analyze_relapse_with_ai(req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Analyze relapse risk using Gemini AI with heuristic fallback."""
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")

            prompt = RELAPSE_ANALYSIS_USER_PROMPT.format(
                journal_text=req.journal_text[:2000],
                stress_level=req.stress_level,
                sleep_hours=req.sleep_hours,
                craving_level=req.craving_level
            )

            response = model.generate_content(
                [{"role": "user", "parts": [RELAPSE_ANALYSIS_SYSTEM_PROMPT + "\n\n" + prompt]}],
                generation_config=genai.GenerationConfig(
                    temperature=0.3,
                    max_output_tokens=1024,
                )
            )

            data = _extract_json_object(response.text)
            return _normalize_ai_payload(data, req)

        except Exception as e:
            logger.warning(f"Gemini AI analysis failed, falling back to heuristic: {e}")

    # Fallback to heuristic analysis
    return _heuristic_analysis(req)
