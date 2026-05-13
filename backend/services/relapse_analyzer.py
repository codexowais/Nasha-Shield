"""
VoiceAnchor — Relapse Analyzer Service
Core AI intelligence for relapse risk assessment.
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


def _clamp_number(value: Any, minimum: float, maximum: float, default: float) -> float:
    """Convert and clamp an AI-provided numeric field."""
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        numeric = default
    return max(minimum, min(maximum, numeric))


def _extract_json_object(response_text: str) -> dict[str, Any]:
    """Extract the first JSON object from a model response."""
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


def _heuristic_analysis(req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Lightweight heuristic-based relapse analysis (no AI required)."""
    # Compute weighted risk score
    stress_weight = 3.5
    craving_weight = 4.5
    sleep_penalty = max(0, (7 - req.sleep_hours) * 3)

    raw_score = (req.stress_level * stress_weight) + (req.craving_level * craving_weight) + sleep_penalty
    risk_score = min(round(raw_score, 1), 100)

    # Determine risk level
    if risk_score >= 65:
        risk_level = "high"
    elif risk_score >= 35:
        risk_level = "medium"
    else:
        risk_level = "low"

    # Detect emotions from journal text keywords
    text_lower = req.journal_text.lower()
    emotions = []

    emotion_keywords = {
        "anxiety": ["anxious", "worried", "nervous", "panic", "restless", "uneasy", "on edge"],
        "hopelessness": ["hopeless", "give up", "pointless", "no reason", "why bother", "can't go on"],
        "shame": ["ashamed", "embarrassed", "disgusted with myself", "failure", "worthless"],
        "loneliness": ["alone", "lonely", "isolated", "nobody", "no one cares", "abandoned"],
        "emotional overwhelm": ["overwhelmed", "too much", "can't handle", "breaking down", "falling apart"],
        "frustration": ["frustrated", "angry", "irritated", "annoyed", "fed up"],
        "sadness": ["sad", "crying", "tears", "depressed", "miserable", "heartbroken"],
        "fear": ["scared", "afraid", "terrified", "frightened", "dreading"],
        "guilt": ["guilty", "regret", "sorry", "shouldn't have", "my fault"],
        "craving": ["craving", "want to use", "tempted", "urge", "need it", "just one"],
        "recovery motivation": ["strong", "committed", "better", "progress", "grateful", "determined"],
    }

    for emotion, keywords in emotion_keywords.items():
        if any(kw in text_lower for kw in keywords):
            emotions.append(emotion)

    if not emotions:
        if req.stress_level >= 6:
            emotions.append("stress")
        if req.craving_level >= 6:
            emotions.append("craving intensity")
        if not emotions:
            emotions.append("mild concern")

    # Needs escalation check
    danger_keywords = ["suicide", "kill myself", "end it", "die", "overdose", "relapse", "used again", "can't stop"]
    needs_escalation = any(kw in text_lower for kw in danger_keywords) or (risk_score >= 80)

    # Build intervention recommendations
    actions = []
    if req.stress_level >= 7:
        actions.append("Practice box breathing: inhale 4s, hold 4s, exhale 4s, hold 4s — repeat 4 times")
    if req.craving_level >= 6:
        actions.append("Use the 5-4-3-2-1 grounding technique: name 5 things you see, 4 you touch, 3 you hear, 2 you smell, 1 you taste")
    if req.sleep_hours < 5:
        actions.append("Prioritize rest tonight — consider a guided sleep meditation or calming routine")
    actions.append("Write three things you're grateful for in your recovery journey")
    actions.append("Reach out to your support person or call SAMHSA helpline: 1-800-662-4357")
    if "loneliness" in emotions:
        actions.append("Consider attending a support group meeting today, even virtual")
    if len(actions) < 5:
        actions.append("Take a slow 10-minute walk outside to change your environment")

    # Build summary
    summary = (
        f"Your journal entry reveals {', '.join(emotions[:3])}. "
        f"With a stress level of {req.stress_level}/10 and craving intensity at {req.craving_level}/10, "
        f"your current risk is assessed as {risk_level}. "
    )
    if risk_level == "high":
        summary += "Please reach out to your support network immediately. You don't have to face this alone."
    elif risk_level == "medium":
        summary += "Consider engaging in a grounding exercise and connecting with someone you trust."
    else:
        summary += "You're showing resilience. Continue with your recovery practices."

    return RelapseAnalysisResponse(
        risk_level=risk_level,
        risk_score=risk_score,
        emotion_detected=emotions[:6],
        summary=summary,
        recommended_actions=actions[:5],
        needs_escalation=needs_escalation
    )


async def analyze_relapse_with_ai(req: RelapseAnalysisRequest) -> RelapseAnalysisResponse:
    """Analyze relapse risk using Gemini AI with heuristic fallback."""
    # Try AI-powered analysis first
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")

            prompt = RELAPSE_ANALYSIS_USER_PROMPT.format(
                journal_text=req.journal_text[:2000],  # Truncate for safety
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
