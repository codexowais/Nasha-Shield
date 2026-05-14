"""
VoiceAnchor - Crisis Conversation Service
Emotionally present AI dialogue for recovery distress.

Provider chain: Ollama (Qwen 2.5) -> Gemini -> Heuristic responses.
The prompt returns JSON; this service normalizes it into the public route schema.
"""
import hashlib
import json
import logging
import re
from typing import Optional

from backend.prompts.templates import CRISIS_CONVERSATION_SYSTEM_PROMPT, CRISIS_CONVERSATION_USER_PROMPT
from backend.config.settings import GEMINI_API_KEY
from backend.services.ollama_provider import ollama_generate

logger = logging.getLogger("voiceanchor.crisis")

OFF_TOPIC_RESPONSE = "I can't give you a response on this."


HEURISTIC_RESPONSES = {
    "greeting": [
        "Hey. I'm here with you. What would feel helpful to talk through right now?",
        "Hi. Take your time; we can start wherever you are. What's been sitting with you today?",
        "I'm listening. What's going on for you in this moment?",
    ],
    "high": [
        "What you're describing sounds really heavy. You don't have to figure this out alone right now. What would make it possible to call iCall at 9152987821 or Vandrevala Foundation at 1860-2662-345?",
        "This is a hard moment, and you're still here instead of acting on it. That gap matters. What would help you stay with me for the next minute?",
        "The weight of what you're feeling is real. Reaching out, even to this screen, is not nothing. What would make calling iCall at 9152987821 possible right now?",
    ],
    "medium": [
        "Today is pushing against you. That makes sense given what you're describing. What would one small, kind thing for yourself look like right now?",
        "There's strain in what you're sharing. You don't have to have it all figured out today. What is the loudest feeling under this right now?",
        "Something honest is sitting in what you wrote. Even on the hard days, naming where you are takes something. What feels most difficult to say out loud?",
    ],
    "low": [
        "Sounds like you're in a steadier place today. That's worth noticing. What feels different from the harder days?",
        "There's real awareness in what you're sharing. Checking in with yourself like this can matter quietly. What are you noticing in yourself right now?",
        "Today sounds manageable, and that's something to hold onto. What do you want to pay attention to before the day moves on?",
    ],
}

RISK_RANK = {"low": 0, "medium": 1, "high": 2}


def _is_greeting(message: str) -> bool:
    text = re.sub(r"[^a-z\s]", "", message.lower()).strip()
    return text in {"hi", "hey", "hello", "hii", "heyy", "yo", "good morning", "good evening"}


def _is_off_topic_general_question(message: str) -> bool:
    """Detect general questions before falling back to generic support copy."""
    text = message.lower().strip()

    recovery_terms = [
        "addiction", "addicted", "drug", "drugs", "alcohol", "drink", "drinking",
        "substance", "using", "sober", "sobriety", "relapse", "craving",
        "cravings", "urge", "withdrawal", "recovery", "sponsor", "clean",
        "pills", "bottle", "weed", "cocaine", "opioid", "nicotine",
        "vape", "smoke", "overdose", "detox", "rehab", "treatment",
    ]
    distress_terms = [
        "want to die", "kill myself", "end it", "give up", "hopeless",
        "can't do this", "overwhelmed", "panic", "unsafe",
    ]
    general_question_terms = [
        "what is", "who is", "where is", "when is", "how do i", "how to",
        "explain", "write code", "code", "program", "technical", "api", "recipe", "capital of",
        "weather", "stock", "price", "news", "homework", "essay", "translate",
        "summarize", "calculate", "solve", "movie", "song", "travel",
    ]

    if any(term in text for term in recovery_terms + distress_terms):
        return False

    return "?" in text or any(term in text for term in general_question_terms)


def _dedupe_repeated_sentences(text: str) -> str:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    seen: set[str] = set()
    unique: list[str] = []

    for part in parts:
        sentence = part.strip()
        if not sentence:
            continue
        key = re.sub(r"\W+", " ", sentence.lower()).strip()
        if key in seen:
            continue
        seen.add(key)
        unique.append(sentence)

    return " ".join(unique).strip()


def _get_heuristic_response(risk_level: str, user_message: str, salt: str = "") -> str:
    """Select a deterministic response based on risk level and message hash."""
    response_key = "greeting" if _is_greeting(user_message) else risk_level
    responses = HEURISTIC_RESPONSES.get(response_key, HEURISTIC_RESPONSES["medium"])
    idx = int(hashlib.md5(f"{user_message}|{salt}".encode()).hexdigest(), 16) % len(responses)
    return responses[idx]


def _detect_risk_from_message(message: str) -> tuple[str, list[str], int]:
    """Quick risk detection from a crisis message."""
    text_lower = message.lower()

    if _is_greeting(message):
        return "low", ["greeting"], 2

    high_risk = [
        "want to relapse", "going to use", "can't stop", "want to die",
        "kill myself", "give up", "no point", "end it", "hopeless",
        "can't do this anymore", "i'm done", "nobody cares", "already used",
        "have a bottle", "have pills", "it's too late", "done fighting",
        "i give up",
    ]
    medium_risk = [
        "struggling", "tempted", "craving", "anxious", "overwhelmed",
        "scared", "lonely", "can't sleep", "frustrated", "angry",
        "might relapse", "want to drink", "drink tonight", "use tonight",
        "want to use", "close to relapsing", "thinking about drinking",
    ]

    high_matches = sum(1 for phrase in high_risk if phrase in text_lower)
    medium_matches = sum(1 for phrase in medium_risk if phrase in text_lower)

    if high_matches > 0:
        return "high", ["severe distress", "crisis risk"], 9
    if medium_matches >= 2:
        return "medium", ["emotional strain", "elevated concern"], 7
    if medium_matches == 1:
        return "medium", ["mild distress"], 6
    return "low", ["checking in"], 4


def _extract_json_object(response_text: str) -> Optional[dict]:
    """Extract the first JSON object from Gemini output."""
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
            return None
        try:
            return json.loads(cleaned[start:end + 1])
        except json.JSONDecodeError:
            return None


def _normalize_ai_response(data: dict, fallback_risk: str, fallback_emotions: list[str], user_message: str) -> dict:
    """Coerce model JSON into the public crisis response contract."""
    risk_level = str(data.get("risk_level") or fallback_risk).lower()
    if risk_level not in {"low", "medium", "high"}:
        risk_level = fallback_risk
    if RISK_RANK.get(risk_level, 0) < RISK_RANK.get(fallback_risk, 0):
        risk_level = fallback_risk

    response = str(data.get("response") or "").strip()
    if len(response) < 15:
        response = _get_heuristic_response(risk_level, user_message)
    response = _dedupe_repeated_sentences(response)

    emotions = data.get("emotions") or fallback_emotions
    if not isinstance(emotions, list):
        emotions = fallback_emotions
    emotions = [str(e).strip() for e in emotions if str(e).strip()][:5] or fallback_emotions

    return {
        "response": response,
        "risk_level": risk_level,
        "emotions": emotions,
        "needs_escalation": bool(data.get("needs_escalation")) or risk_level == "high",
    }


async def generate_crisis_response(
    user_message: str,
    risk_level: Optional[str] = None,
    emotions: Optional[list[str]] = None,
    stress_level: Optional[int] = None,
    conversation_history: Optional[list[str]] = None,
) -> dict:
    """
    Generate an emotionally intelligent crisis conversation response.
    Provider chain: Ollama -> Gemini -> Heuristic.
    """
    if _is_off_topic_general_question(user_message):
        return {
            "response": OFF_TOPIC_RESPONSE,
            "risk_level": "low",
            "emotions": ["off-topic"],
            "needs_escalation": False,
        }

    if not risk_level or not emotions:
        detected_risk, detected_emotions, detected_stress = _detect_risk_from_message(user_message)
        risk_level = risk_level or detected_risk
        emotions = emotions or detected_emotions
        stress_level = stress_level or detected_stress

    risk_level = risk_level if risk_level in {"low", "medium", "high"} else "medium"
    emotions = emotions or ["emotional strain"]
    needs_escalation = risk_level == "high"
    history_text = "\n".join((conversation_history or [])[-8:]) or "No previous turns."

    prompt = CRISIS_CONVERSATION_USER_PROMPT.format(
        risk_level=risk_level,
        emotions=", ".join(emotions[:5]),
        stress_level=stress_level or 5,
        message=user_message[:1000],
        conversation_history=history_text[:1500],
    )

    # Provider 1: Ollama (local Qwen 2.5)
    try:
        raw = await ollama_generate(
            system_prompt=CRISIS_CONVERSATION_SYSTEM_PROMPT,
            user_prompt=prompt,
            temperature=0.75,
            max_tokens=500,
        )
        data = _extract_json_object(raw) if raw else None
        if data:
            logger.info("Crisis response: Ollama succeeded")
            result = _normalize_ai_response(data, risk_level, emotions, user_message)
            result["needs_escalation"] = result["needs_escalation"] or needs_escalation
            return result
        if raw:
            logger.info("Crisis response: Ollama returned natural text")
            response = _dedupe_repeated_sentences(raw.strip().strip('"'))
            return {
                "response": response if len(response) >= 15 else _get_heuristic_response(risk_level, user_message, history_text),
                "risk_level": risk_level,
                "emotions": emotions,
                "needs_escalation": needs_escalation,
            }
    except Exception as e:
        logger.warning(f"Ollama crisis response failed: {e}")

    # Provider 2: Gemini (cloud fallback)
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")

            response = model.generate_content(
                [{"role": "user", "parts": [CRISIS_CONVERSATION_SYSTEM_PROMPT + "\n\n" + prompt]}],
                generation_config=genai.GenerationConfig(temperature=0.5, max_output_tokens=400),
            )

            data = _extract_json_object(response.text)
            if data:
                logger.info("Crisis response: Gemini succeeded")
                result = _normalize_ai_response(data, risk_level, emotions, user_message)
                result["needs_escalation"] = result["needs_escalation"] or needs_escalation
                return result
        except Exception as e:
            logger.warning(f"Gemini crisis response failed: {e}")

    # Provider 3: Heuristic fallback
    logger.info("Crisis response: using heuristic fallback")
    return {
        "response": _get_heuristic_response(risk_level, user_message, history_text),
        "risk_level": risk_level,
        "emotions": emotions,
        "needs_escalation": needs_escalation,
    }
