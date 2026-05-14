"""
VoiceAnchor — Relapse Analyzer Service
Core emotional intelligence engine for relapse risk inference.

Provider chain: Ollama (Qwen 2.5) → Gemini → Heuristic fallback
Deterministic scoring remains SOURCE OF TRUTH for risk levels.
AI enhances summaries and emotional nuance — never overrides safety logic.
"""
import json
import logging
from typing import Any

from backend.schemas.relapse import RelapseAnalysisRequest, RelapseAnalysisResponse
from backend.prompts.templates import RELAPSE_ANALYSIS_SYSTEM_PROMPT, RELAPSE_ANALYSIS_USER_PROMPT
from backend.utils.fallbacks import get_relapse_fallback
from backend.config.settings import GEMINI_API_KEY
from backend.services.ollama_provider import ollama_generate_json

logger = logging.getLogger("voiceanchor.relapse")

ALLOWED_RISK_LEVELS = {"low", "medium", "high"}
OFF_TOPIC_RESPONSE = (
    "VoiceAnchor can only help with addiction recovery, substance use, cravings, relapse risk, "
    "sobriety, and related emotional support. Please use another assistant for general questions."
)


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


def _is_off_topic_general_question(text: str) -> bool:
    """Detect unrelated general questions before analysis fallbacks run."""
    normalized = text.lower().strip()
    recovery_terms = [
        "addiction", "addicted", "drug", "drugs", "alcohol", "drink", "drinking",
        "substance", "using", "sober", "sobriety", "relapse", "craving",
        "cravings", "urge", "withdrawal", "recovery", "sponsor", "clean",
        "pills", "bottle", "weed", "opioid", "nicotine", "vape", "overdose",
    ]
    distress_terms = [
        "want to die", "kill myself", "give up", "hopeless", "overwhelmed",
        "panic", "unsafe", "alone", "lonely",
    ]
    general_terms = [
        "what is", "who is", "where is", "when is", "how do i", "how to",
        "explain", "write code", "code", "recipe", "capital of", "weather",
        "stock", "news", "homework", "essay", "translate", "calculate",
        "solve", "movie", "song", "travel",
    ]

    if any(term in normalized for term in recovery_terms + distress_terms):
        return False
    return "?" in normalized or any(term in normalized for term in general_terms)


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
    """
    Validate and coerce AI output into the immutable response schema.
    Deterministic scoring overrides AI risk levels when they conflict with safety logic.
    """
    heuristic = _heuristic_analysis(req)

    # ── AI-provided fields with validation ──
    risk_level = str(data.get("risk_level", heuristic.risk_level)).lower()
    if risk_level not in ALLOWED_RISK_LEVELS:
        risk_level = heuristic.risk_level

    risk_score = _clamp_number(data.get("risk_score"), 0, 100, heuristic.risk_score)

    emotions = data.get("emotion_detected", heuristic.emotion_detected)
    if not isinstance(emotions, list):
        emotions = heuristic.emotion_detected
    emotions = [str(e).strip() for e in emotions if str(e).strip()][:6]
    if not emotions:
        emotions = heuristic.emotion_detected

    summary = str(data.get("summary") or heuristic.summary).strip()
    if len(summary) < 20:
        summary = heuristic.summary

    actions = data.get("recommended_actions", heuristic.recommended_actions)
    if not isinstance(actions, list):
        actions = heuristic.recommended_actions
    actions = [str(a).strip() for a in actions if str(a).strip()][:5]
    if len(actions) < 3:
        actions = heuristic.recommended_actions

    needs_escalation = bool(data.get("needs_escalation", heuristic.needs_escalation))

    # ── SAFETY OVERRIDE: deterministic scoring is source of truth ──
    # If the heuristic says high but AI says low, trust the heuristic
    RISK_ORDER = {"low": 0, "medium": 1, "high": 2}
    if RISK_ORDER.get(heuristic.risk_level, 0) > RISK_ORDER.get(risk_level, 0):
        risk_level = heuristic.risk_level
        risk_score = max(risk_score, heuristic.risk_score)

    if heuristic.needs_escalation:
        needs_escalation = True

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
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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
        "weight": 1.5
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
        "weight": 1.8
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
        "weight": -0.8
    },
}

ESCALATION_PHRASES = [
    "suicide", "kill myself", "end it all", "end my life", "want to die",
    "overdose", "used again", "i relapsed", "can't stop using",
    "going to use tonight", "i'm done fighting", "no point in being sober",
    "i'm going to drink", "i'm going to use", "bought some",
    "i feel trapped", "there's no way out", "already used",
    "have a bottle", "have pills", "it's too late", "done fighting",
    "i give up", "want to end it",
]


def _detect_emotions_holistic(text: str) -> tuple[list[str], float, bool]:
    """Holistic emotion detection using phrase matching with severity weighting."""
    text_lower = text.lower()
    detected = []
    emotional_load = 0.0

    for emotion, config in EMOTION_PATTERNS.items():
        matches = sum(1 for phrase in config["phrases"] if phrase in text_lower)
        if matches > 0:
            weighted_score = matches * config["weight"]
            emotional_load += weighted_score
            if config["weight"] > 0:
                detected.append(emotion)
            elif config["weight"] < 0:
                detected.append(emotion)
                emotional_load += weighted_score

    needs_escalation = any(phrase in text_lower for phrase in ESCALATION_PHRASES)
    return detected, emotional_load, needs_escalation


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HEURISTIC ANALYSIS — no AI required
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def _build_compassionate_summary(emotions: list[str], risk_level: str,
                                  stress_level: int, craving_level: int,
                                  needs_escalation: bool) -> str:
    """Generate a warm, grounded summary."""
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
            f"This sounds like a really difficult moment, and you don't have to sit with it alone. "
            f"If it feels right, reaching out to someone you trust — or calling 1-800-662-4357 — could make this moment a little more bearable."
        )
    elif risk_level == "high":
        return (
            f"What you wrote tonight carries weight — {emotion_phrase} with stress at {stress_level}/10 "
            f"and cravings at {craving_level}/10. That's a heavy combination to be sitting with. "
            f"Even one text to someone who knows you could shift something right now."
        )
    elif risk_level == "medium":
        base = f"There's {emotion_phrase} in what you've written, and it's worth paying attention to. "
        if positive:
            base += "But something else is here too — you're still showing up, and that's not nothing."
        else:
            base += "Something small might help right now — a walk, a few slow breaths, or reaching out to someone."
        return base
    else:
        if positive:
            return (
                f"There's a steadiness in your words today. Even noticing {emotion_phrase}, "
                f"you're engaged and aware. That kind of quiet attention compounds over time."
            )
        return (
            f"Your entry shows some {emotion_phrase}, but the overall weight feels manageable. "
            f"You're paying attention to how you feel — that matters more than it seems."
        )


def _build_tailored_actions(emotions: list[str], stress_level: int,
                             craving_level: int, sleep_hours: float,
                             needs_escalation: bool) -> list[str]:
    """Generate recovery interventions tailored to detected emotional state."""
    actions = []

    if needs_escalation:
        actions.append("If this feels immediate, iCall is at 9152987821 and Vandrevala Foundation is at 1860-2662-345")

    if "craving intensity" in emotions or craving_level >= 7:
        actions.append("Try the 5-4-3-2-1 grounding: name 5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste")

    if "anxiety" in emotions or "panic" in emotions or stress_level >= 7:
        actions.append("Box breathing — inhale 4 seconds, hold 4, exhale 4, hold 4. Four rounds.")

    if "loneliness" in emotions or "self-isolation" in emotions:
        actions.append("Send one message to someone — even just 'hey' counts as breaking isolation")

    if "exhaustion" in emotions or sleep_hours < 5:
        actions.append("Your body is asking for rest — a 10-minute body scan before bed tonight")

    if "emotional overwhelm" in emotions:
        actions.append("Write for 5 minutes without stopping — let everything out on paper, unedited")

    if "shame" in emotions or "guilt" in emotions:
        actions.append("A hard day doesn't erase what you've built. Recovery isn't linear.")

    if "hopelessness" in emotions:
        actions.append("Read back an older entry from a better day — reconnect with that version of yourself")

    if "sadness" in emotions:
        actions.append("Let yourself feel this without judgment. Then do one small kind thing for yourself.")

    # Ensure minimum
    if len(actions) < 3:
        actions.append("Step outside for a slow 10-minute walk — changing your space can shift things")
    if len(actions) < 4:
        actions.append("Drink water, eat something. Physical care supports everything else.")
    if len(actions) < 5:
        actions.append("Write down three specific things from your recovery that you're grateful for today")

    return actions[:5]


def _heuristic_analysis(req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Holistic heuristic-based relapse analysis (no AI required)."""
    emotions, emotional_load, text_escalation = _detect_emotions_holistic(req.journal_text)

    stress_weight = 3.5
    craving_weight = 4.5
    if req.sleep_hours < 5:
        sleep_penalty = 12
    elif req.sleep_hours < 7:
        sleep_penalty = 6
    elif req.sleep_hours >= 8:
        sleep_penalty = -5
    else:
        sleep_penalty = 0
    text_contribution = min(emotional_load * 3, 30)

    raw_score = (req.stress_level * stress_weight) + (req.craving_level * craving_weight) + sleep_penalty + text_contribution

    if "recovery motivation" in emotions:
        raw_score = max(0, raw_score - 12)

    risk_score = min(round(raw_score, 1), 100)

    if risk_score >= 61 or (req.craving_level >= 8 and req.stress_level >= 8):
        risk_level = "high"
    elif risk_score >= 31 or req.craving_level >= 8 or req.stress_level >= 9:
        risk_level = "medium"
    else:
        risk_level = "low"

    if req.sleep_hours < 4 and risk_level == "low":
        risk_level = "medium"
    elif req.sleep_hours < 4 and risk_level == "medium":
        risk_level = "high"

    needs_escalation = text_escalation or (risk_score >= 80)

    if not emotions:
        if req.stress_level >= 6:
            emotions.append("stress")
        if req.craving_level >= 6:
            emotions.append("craving intensity")
        if not emotions:
            emotions.append("mild concern")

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
# MAIN ENTRY — Ollama → Gemini → Heuristic
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def analyze_relapse_with_ai(req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Analyze relapse risk. Provider chain: Ollama → Gemini → Heuristic."""

    if _is_off_topic_general_question(req.journal_text):
        return RelapseAnalysisResponse(
            risk_level="low",
            risk_score=0,
            emotion_detected=["off-topic"],
            summary=OFF_TOPIC_RESPONSE,
            recommended_actions=["Use another assistant for general questions."],
            needs_escalation=False,
        )

    prompt = RELAPSE_ANALYSIS_USER_PROMPT.format(
        journal_text=req.journal_text[:2000],
        stress_level=req.stress_level,
        sleep_hours=req.sleep_hours,
        craving_level=req.craving_level
    )

    # ── Provider 1: Ollama (local Qwen 2.5) ──
    try:
        data = await ollama_generate_json(
            system_prompt=RELAPSE_ANALYSIS_SYSTEM_PROMPT,
            user_prompt=prompt,
            temperature=0.3,
            max_tokens=1024,
        )
        if data:
            logger.info("Relapse analysis: Ollama succeeded")
            return _normalize_ai_payload(data, req)
    except Exception as e:
        logger.warning(f"Ollama relapse analysis failed: {e}")

    # ── Provider 2: Gemini (cloud fallback) ──
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")

            response = model.generate_content(
                [{"role": "user", "parts": [RELAPSE_ANALYSIS_SYSTEM_PROMPT + "\n\n" + prompt]}],
                generation_config=genai.GenerationConfig(temperature=0.3, max_output_tokens=1024)
            )

            data = _extract_json_object(response.text)
            logger.info("Relapse analysis: Gemini succeeded")
            return _normalize_ai_payload(data, req)
        except Exception as e:
            logger.warning(f"Gemini relapse analysis failed: {e}")

    # ── Provider 3: Deterministic heuristic ──
    logger.info("Relapse analysis: using heuristic fallback")
    return _heuristic_analysis(req)
