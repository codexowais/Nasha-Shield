"""
VoiceAnchor — Voice Processor Service
Audio transcription and emotional voice analysis.
Provider chain: Ollama (Qwen 2.5) → Gemini → Heuristic
"""
import os
import json
import logging
from typing import Any, Optional

from backend.schemas.voice import VoiceAnalysisResponse, EmotionScores
from backend.prompts.templates import VOICE_EMOTION_SYSTEM_PROMPT, VOICE_EMOTION_USER_PROMPT
from backend.utils.fallbacks import get_voice_fallback
from backend.config.settings import GEMINI_API_KEY, OPENAI_API_KEY, DEMO_MODE, DEMO_TRANSCRIPT
from backend.services.ollama_provider import ollama_generate_json

logger = logging.getLogger("voiceanchor.voice")

OFF_TOPIC_RESPONSE = (
    "VoiceAnchor can only help with addiction recovery, substance use, cravings, relapse risk, "
    "sobriety, and related emotional support. Please use another assistant for general questions."
)

HIGH_RISK_PHRASES = [
    "i want to relapse", "can't stop thinking about using", "i feel hopeless",
    "i don't care anymore", "cravings are getting worse", "i feel overwhelmed",
    "i feel trapped", "i might give up", "i'm going to use", "i can't fight this",
    "what's the point of being sober", "i want to die", "i'm done",
]

RECOVERY_PHRASES = [
    "i'm trying", "reached out for help", "today felt better",
    "staying sober", "improving slowly", "one day at a time",
    "i showed up", "i'm grateful", "getting better", "proud of myself",
]


def _is_off_topic_general_question(text: str) -> bool:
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


def _analyze_transcript_emotions(transcript: str) -> tuple[EmotionScores, float, str]:
    """Heuristic emotion analysis from transcript text."""
    text_lower = transcript.lower()
    words = [w.strip(".,!?;:\"'()[]{}").lower() for w in text_lower.split()]
    word_count = max(len(words), 1)

    emotion_groups = {
        "sadness": ["sad", "cry", "tears", "miss", "lost", "hurt", "pain", "depressed", "empty", "alone", "grief", "numb"],
        "anxiety": ["worried", "anxious", "nervous", "panic", "stress", "overwhelmed", "racing", "craving", "urge", "relapse", "on edge"],
        "anger": ["angry", "mad", "furious", "hate", "rage", "frustrated", "annoyed", "sick of", "fed up"],
        "fear": ["scared", "afraid", "terrified", "fear", "dread", "nightmare", "trapped"],
        "calmness": ["calm", "peaceful", "relaxed", "okay", "fine", "good", "better", "grateful", "hopeful", "trying", "steady"],
    }

    def score_emotion(keywords):
        count = 0
        for kw in keywords:
            if " " in kw:
                count += text_lower.count(kw)
            else:
                count += words.count(kw)
        density = min(count / max(word_count, 8) * 2.5, 0.45)
        phrase_contrib = min(count * 0.12, 0.55)
        return min(0.08 + density + phrase_contrib, 1.0)

    sadness = score_emotion(emotion_groups["sadness"])
    anxiety = score_emotion(emotion_groups["anxiety"])
    anger = score_emotion(emotion_groups["anger"])
    fear = score_emotion(emotion_groups["fear"])
    calmness = score_emotion(emotion_groups["calmness"])

    high_risk_count = sum(1 for p in HIGH_RISK_PHRASES if p in text_lower)
    if high_risk_count > 0:
        boost = min(high_risk_count * 0.15, 0.4)
        anxiety = min(anxiety + boost, 1.0)
        sadness = min(sadness + boost * 0.5, 1.0)

    recovery_count = sum(1 for p in RECOVERY_PHRASES if p in text_lower)
    if recovery_count > 0:
        calmness = min(calmness + recovery_count * 0.1, 1.0)

    total_neg = sadness + anxiety + anger + fear
    if total_neg > 2.5:
        factor = 2.5 / total_neg
        sadness *= factor; anxiety *= factor; anger *= factor; fear *= factor
    if total_neg > 1.5:
        calmness = max(0.05, calmness * 0.3)

    emotions = EmotionScores(
        sadness=round(sadness, 2), anxiety=round(anxiety, 2),
        anger=round(anger, 2), fear=round(fear, 2), calmness=round(calmness, 2))

    stress_score = round(min(
        (sadness * 22 + anxiety * 38 + anger * 18 + fear * 28 - calmness * 8) + (high_risk_count * 8), 100), 1)
    stress_score = max(0, stress_score)

    if stress_score >= 65 or high_risk_count >= 2:
        risk_level = "high"
    elif stress_score >= 35 or high_risk_count >= 1:
        risk_level = "medium"
    else:
        risk_level = "low"

    return emotions, stress_score, risk_level


def _clamp(value: Any, low: float, high: float, default: float) -> float:
    try:
        return max(low, min(high, float(value)))
    except (TypeError, ValueError):
        return default


async def _analyze_emotions_with_ai(transcript: str) -> Optional[dict[str, Any]]:
    """AI emotion analysis. Provider chain: Ollama → Gemini."""
    prompt = VOICE_EMOTION_USER_PROMPT.format(transcript=transcript[:2000])

    # Provider 1: Ollama
    try:
        data = await ollama_generate_json(
            system_prompt=VOICE_EMOTION_SYSTEM_PROMPT,
            user_prompt=prompt, temperature=0.3, max_tokens=512)
        if data:
            logger.info("Voice emotion analysis: Ollama succeeded")
            return data
    except Exception as e:
        logger.warning(f"Ollama voice emotion failed: {e}")

    # Provider 2: Gemini
    if not GEMINI_API_KEY:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-1.5-flash")
        response = model.generate_content(
            [{"role": "user", "parts": [VOICE_EMOTION_SYSTEM_PROMPT + "\n\n" + prompt]}],
            generation_config=genai.GenerationConfig(temperature=0.3, max_output_tokens=512))
        text = response.text.strip()
        if text.startswith("```"):
            text = text.strip("`").strip()
            if text.lower().startswith("json"):
                text = text[4:].strip()
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            start, end = text.find("{"), text.rfind("}")
            if start != -1 and end > start:
                return json.loads(text[start:end + 1])
            return None
    except Exception as e:
        logger.warning(f"Gemini voice emotion failed: {e}")
        return None


async def _transcribe_with_openai(audio_path: str) -> Optional[str]:
    if not OPENAI_API_KEY:
        return None
    try:
        from openai import OpenAI
        client = OpenAI(api_key=OPENAI_API_KEY)
        with open(audio_path, "rb") as f:
            transcription = client.audio.transcriptions.create(model="whisper-1", file=f)
        return transcription.text
    except Exception as e:
        logger.warning(f"OpenAI Whisper transcription failed: {e}")
        return None


async def _transcribe_with_gemini(audio_path: str) -> Optional[str]:
    if not GEMINI_API_KEY:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-1.5-flash")
        audio_file = genai.upload_file(audio_path)
        response = model.generate_content(
            ["Transcribe the following audio file. Return ONLY the transcript text, nothing else.", audio_file])
        return response.text.strip()
    except Exception as e:
        logger.warning(f"Gemini transcription failed: {e}")
        return None


async def process_voice(audio_path: str, original_filename: str, provided_transcript: Optional[str] = None) -> VoiceAnalysisResponse:
    """Process uploaded audio: transcribe → analyze emotions → return structured response."""
    try:
        transcript = (provided_transcript or "").strip()
        if transcript:
            logger.info("Using browser-provided transcript for voice analysis.")

        if not transcript:
            transcript = await _transcribe_with_openai(audio_path)
        if not transcript:
            transcript = await _transcribe_with_gemini(audio_path)
        if not transcript:
            if DEMO_MODE:
                transcript = DEMO_TRANSCRIPT.strip()
                logger.info("Using DEMO_TRANSCRIPT fallback.")
            else:
                transcript = ""
        if not transcript:
            transcript = "[Transcription unavailable. Please configure API keys.]"
            fallback = get_voice_fallback()
            fallback.transcript = transcript
            return fallback

        if _is_off_topic_general_question(transcript):
            return VoiceAnalysisResponse(
                transcript=OFF_TOPIC_RESPONSE,
                stress_score=0,
                emotion_scores=EmotionScores(
                    sadness=0,
                    anxiety=0,
                    anger=0,
                    fear=0,
                    calmness=1,
                ),
                voice_risk_level="low",
                confidence=0.9,
            )

        ai_result = await _analyze_emotions_with_ai(transcript)

        if ai_result:
            emotion_payload = ai_result.get("emotion_scores")
            if not isinstance(emotion_payload, dict):
                emotion_payload = ai_result

            emotions = EmotionScores(
                sadness=_clamp(emotion_payload.get("sadness"), 0, 1, 0.1),
                anxiety=_clamp(emotion_payload.get("anxiety"), 0, 1, 0.1),
                anger=_clamp(emotion_payload.get("anger"), 0, 1, 0.1),
                fear=_clamp(emotion_payload.get("fear"), 0, 1, 0.1),
                calmness=_clamp(emotion_payload.get("calmness"), 0, 1, 0.5))
            stress_score = _clamp(ai_result.get("stress_score"), 0, 100, 35)
            risk_level = str(ai_result.get("voice_risk_level", "low")).lower()
            if risk_level not in {"low", "medium", "high"}:
                risk_level = "low"
        else:
            emotions, stress_score, risk_level = _analyze_transcript_emotions(transcript)

        word_count = len(transcript.split())
        confidence = 0.35
        if word_count > 50: confidence = 0.85
        elif word_count > 20: confidence = 0.7
        elif word_count > 5: confidence = 0.55
        if ai_result:
            confidence = _clamp(ai_result.get("confidence"), 0, 1, min(confidence + 0.1, 0.95))

        return VoiceAnalysisResponse(
            transcript=transcript, stress_score=stress_score,
            emotion_scores=emotions, voice_risk_level=risk_level,
            confidence=round(confidence, 2))
    except Exception as e:
        logger.error(f"Voice processing failed: {e}")
        return get_voice_fallback()
    finally:
        try:
            if os.path.exists(audio_path):
                os.remove(audio_path)
        except Exception:
            pass
