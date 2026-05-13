"""
VoiceAnchor — Voice Processor Service
Audio upload, transcription, and emotional voice analysis.

Analyzes voice transcripts for recovery-risk language, emotional distress patterns,
and stress escalation signals using holistic contextual reasoning.
"""
import os
import json
import logging
from typing import Any, Optional

from backend.schemas.voice import VoiceAnalysisResponse, EmotionScores
from backend.prompts.templates import VOICE_EMOTION_SYSTEM_PROMPT, VOICE_EMOTION_USER_PROMPT
from backend.utils.fallbacks import get_voice_fallback
from backend.config.settings import GEMINI_API_KEY, OPENAI_API_KEY, DEMO_MODE, DEMO_TRANSCRIPT

logger = logging.getLogger("voiceanchor.voice")


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HEURISTIC EMOTION ANALYSIS — works without any AI provider
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# High-risk voice language patterns (from the emotional intelligence spec)
HIGH_RISK_PHRASES = [
    "i want to relapse", "can't stop thinking about using", "i feel hopeless",
    "i don't care anymore", "cravings are getting worse", "i feel overwhelmed",
    "i feel trapped", "i might give up", "i'm going to use", "i can't fight this",
    "what's the point of being sober", "i want to die", "i'm done",
]

# Recovery-positive language patterns
RECOVERY_PHRASES = [
    "i'm trying", "reached out for help", "today felt better",
    "staying sober", "improving slowly", "one day at a time",
    "i showed up", "i'm grateful", "getting better", "proud of myself",
]


def _analyze_transcript_emotions(transcript: str) -> tuple[EmotionScores, float, str]:
    """Heuristic emotion analysis from transcript text using contextual phrase matching."""
    text_lower = transcript.lower()
    words = [word.strip(".,!?;:\"'()[]{}").lower() for word in text_lower.split()]
    word_count = max(len(words), 1)

    # Emotion keyword groups with recovery-context awareness
    emotion_groups = {
        "sadness": ["sad", "cry", "tears", "miss", "lost", "hurt", "pain", "depressed",
                     "empty", "alone", "grief", "numb", "hollow"],
        "anxiety": ["worried", "anxious", "nervous", "panic", "stress", "overwhelmed",
                     "racing", "can't breathe", "shaking", "craving", "urge", "relapse",
                     "on edge", "restless"],
        "anger": ["angry", "mad", "furious", "hate", "rage", "frustrated", "annoyed",
                   "sick of", "fed up"],
        "fear": ["scared", "afraid", "terrified", "fear", "dread", "nightmare",
                  "dangerous", "trapped"],
        "calmness": ["calm", "peaceful", "relaxed", "serene", "okay", "fine", "good",
                      "better", "grateful", "hopeful", "trying", "improving", "steady"],
    }

    def score_emotion(keywords: list[str]) -> float:
        match_count = 0
        for kw in keywords:
            if " " in kw:
                match_count += text_lower.count(kw)
            else:
                match_count += words.count(kw)
        # Score based on density (how much of the text is this emotion)
        density = min(match_count / max(word_count, 8) * 2.5, 0.45)
        phrase_contribution = min(match_count * 0.12, 0.55)
        return min(0.08 + density + phrase_contribution, 1.0)

    sadness = score_emotion(emotion_groups["sadness"])
    anxiety = score_emotion(emotion_groups["anxiety"])
    anger = score_emotion(emotion_groups["anger"])
    fear = score_emotion(emotion_groups["fear"])
    calmness = score_emotion(emotion_groups["calmness"])

    # Check for high-risk phrases — boost negative scores
    high_risk_count = sum(1 for phrase in HIGH_RISK_PHRASES if phrase in text_lower)
    if high_risk_count > 0:
        boost = min(high_risk_count * 0.15, 0.4)
        anxiety = min(anxiety + boost, 1.0)
        sadness = min(sadness + boost * 0.5, 1.0)

    # Check for recovery phrases — boost calmness
    recovery_count = sum(1 for phrase in RECOVERY_PHRASES if phrase in text_lower)
    if recovery_count > 0:
        calmness = min(calmness + recovery_count * 0.1, 1.0)

    # Normalize if negative emotions are unreasonably high
    total_negative = sadness + anxiety + anger + fear
    if total_negative > 2.5:
        factor = 2.5 / total_negative
        sadness *= factor
        anxiety *= factor
        anger *= factor
        fear *= factor

    # Calmness inversely related to strong negative emotions
    if total_negative > 1.5:
        calmness = max(0.05, calmness * 0.3)

    emotions = EmotionScores(
        sadness=round(sadness, 2),
        anxiety=round(anxiety, 2),
        anger=round(anger, 2),
        fear=round(fear, 2),
        calmness=round(calmness, 2)
    )

    # Calculate stress score — weighted by clinical significance
    stress_score = round(min(
        (sadness * 22 + anxiety * 38 + anger * 18 + fear * 28 - calmness * 8) +
        (high_risk_count * 8),  # High-risk phrases directly boost stress
        100
    ), 1)
    stress_score = max(0, stress_score)

    # Determine risk level
    if stress_score >= 65 or high_risk_count >= 2:
        risk_level = "high"
    elif stress_score >= 35 or high_risk_count >= 1:
        risk_level = "medium"
    else:
        risk_level = "low"

    return emotions, stress_score, risk_level


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# AI-POWERED EMOTION ANALYSIS — uses Gemini for deeper inference
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def _analyze_emotions_with_ai(transcript: str) -> Optional[dict[str, Any]]:
    """Use Gemini to perform deeper emotional analysis on transcript."""
    if not GEMINI_API_KEY:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-1.5-flash")

        prompt = VOICE_EMOTION_USER_PROMPT.format(transcript=transcript[:2000])

        response = model.generate_content(
            [{"role": "user", "parts": [VOICE_EMOTION_SYSTEM_PROMPT + "\n\n" + prompt]}],
            generation_config=genai.GenerationConfig(
                temperature=0.3,
                max_output_tokens=512,
            )
        )

        # Parse JSON from response
        response_text = response.text.strip()
        if response_text.startswith("```"):
            response_text = response_text.strip("`").strip()
            if response_text.lower().startswith("json"):
                response_text = response_text[4:].strip()

        try:
            return json.loads(response_text)
        except json.JSONDecodeError:
            start = response_text.find("{")
            end = response_text.rfind("}")
            if start != -1 and end > start:
                return json.loads(response_text[start:end + 1])
            return None

    except Exception as e:
        logger.warning(f"Gemini emotion analysis failed: {e}")
        return None


def _clamp(value: Any, low: float, high: float, default: float) -> float:
    """Safely clamp a value."""
    try:
        return max(low, min(high, float(value)))
    except (TypeError, ValueError):
        return default


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# TRANSCRIPTION PROVIDERS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def _transcribe_with_openai(audio_path: str) -> Optional[str]:
    """Transcribe audio using OpenAI Whisper API."""
    if not OPENAI_API_KEY:
        return None
    try:
        from openai import OpenAI
        client = OpenAI(api_key=OPENAI_API_KEY)
        with open(audio_path, "rb") as audio_file:
            transcription = client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file
            )
        return transcription.text
    except Exception as e:
        logger.warning(f"OpenAI Whisper transcription failed: {e}")
        return None


async def _transcribe_with_gemini(audio_path: str) -> Optional[str]:
    """Transcribe audio using Gemini API."""
    if not GEMINI_API_KEY:
        return None
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-1.5-flash")

        audio_file = genai.upload_file(audio_path)
        response = model.generate_content(
            ["Transcribe the following audio file. Return ONLY the transcript text, nothing else.", audio_file]
        )
        return response.text.strip()
    except Exception as e:
        logger.warning(f"Gemini transcription failed: {e}")
        return None


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MAIN ENTRY POINT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def process_voice(audio_path: str, original_filename: str) -> VoiceAnalysisResponse:
    """Process uploaded audio: transcribe → analyze emotions → return structured response."""
    try:
        # Step 1: Transcribe
        transcript = await _transcribe_with_openai(audio_path)
        if not transcript:
            transcript = await _transcribe_with_gemini(audio_path)
        if not transcript:
            if DEMO_MODE:
                transcript = DEMO_TRANSCRIPT.strip()
                logger.info("Using DEMO_TRANSCRIPT fallback for voice analysis.")
            else:
                transcript = ""

        if not transcript:
            transcript = "[Transcription service unavailable. Please ensure API keys are configured.]"
            fallback = get_voice_fallback()
            fallback.transcript = transcript
            return fallback

        # Step 2: Try AI-powered emotion analysis first, fall back to heuristic
        ai_result = await _analyze_emotions_with_ai(transcript)

        if ai_result:
            # Use AI result with validation
            emotions = EmotionScores(
                sadness=_clamp(ai_result.get("sadness"), 0, 1, 0.1),
                anxiety=_clamp(ai_result.get("anxiety"), 0, 1, 0.1),
                anger=_clamp(ai_result.get("anger"), 0, 1, 0.1),
                fear=_clamp(ai_result.get("fear"), 0, 1, 0.1),
                calmness=_clamp(ai_result.get("calmness"), 0, 1, 0.5),
            )
            stress_score = _clamp(ai_result.get("stress_score"), 0, 100, 35)
            risk_level = str(ai_result.get("voice_risk_level", "low")).lower()
            if risk_level not in {"low", "medium", "high"}:
                risk_level = "low"
        else:
            # Heuristic fallback
            emotions, stress_score, risk_level = _analyze_transcript_emotions(transcript)

        # Step 3: Calculate confidence
        word_count = len(transcript.split())
        base_confidence = 0.35
        if word_count > 50:
            base_confidence = 0.85
        elif word_count > 20:
            base_confidence = 0.7
        elif word_count > 5:
            base_confidence = 0.55

        # AI analysis adds confidence
        if ai_result:
            base_confidence = min(base_confidence + 0.1, 0.95)

        return VoiceAnalysisResponse(
            transcript=transcript,
            stress_score=stress_score,
            emotion_scores=emotions,
            voice_risk_level=risk_level,
            confidence=round(base_confidence, 2)
        )

    except Exception as e:
        logger.error(f"Voice processing failed: {e}")
        return get_voice_fallback()

    finally:
        # Cleanup temp file
        try:
            if os.path.exists(audio_path):
                os.remove(audio_path)
        except Exception:
            pass
