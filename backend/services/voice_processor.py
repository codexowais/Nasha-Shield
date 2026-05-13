"""
VoiceAnchor — Voice Processor Service
Audio upload, transcription, and emotional voice analysis.
"""
import os
import logging
from typing import Optional

from backend.schemas.voice import VoiceAnalysisResponse, EmotionScores
from backend.utils.fallbacks import get_voice_fallback
from backend.config.settings import GEMINI_API_KEY, OPENAI_API_KEY, DEMO_MODE, DEMO_TRANSCRIPT

logger = logging.getLogger("voiceanchor.voice")


def _analyze_transcript_emotions(transcript: str) -> tuple[EmotionScores, float, str]:
    """Heuristic emotion analysis from transcript text."""
    text_lower = transcript.lower()
    words = [word.strip(".,!?;:\"'()[]{}").lower() for word in text_lower.split()]
    word_count = max(len(words), 1)

    # Keyword-based emotion scoring
    sadness_kw = ["sad", "cry", "tears", "miss", "lost", "hurt", "pain", "depressed", "empty", "alone"]
    anxiety_kw = ["worried", "anxious", "nervous", "panic", "stress", "overwhelmed", "racing", "can't breathe", "shaking", "craving", "urge", "relapse"]
    anger_kw = ["angry", "mad", "furious", "hate", "rage", "frustrated", "annoyed", "sick of"]
    fear_kw = ["scared", "afraid", "terrified", "fear", "dread", "nightmare", "dangerous"]
    calm_kw = ["calm", "peaceful", "relaxed", "serene", "okay", "fine", "good", "better", "grateful", "hopeful"]

    def score_emotion(keywords):
        match_count = 0
        for kw in keywords:
            if " " in kw:
                match_count += text_lower.count(kw)
            else:
                match_count += words.count(kw)

        density_boost = min(match_count / max(word_count, 8) * 2.5, 0.45)
        phrase_boost = min(match_count * 0.12, 0.55)
        return min(0.08 + density_boost + phrase_boost, 1.0)

    sadness = score_emotion(sadness_kw)
    anxiety = score_emotion(anxiety_kw)
    anger = score_emotion(anger_kw)
    fear = score_emotion(fear_kw)
    calmness = score_emotion(calm_kw)

    # Ensure scores are reasonable
    total_negative = sadness + anxiety + anger + fear
    if total_negative > 2.5:
        # Normalize
        factor = 2.5 / total_negative
        sadness *= factor
        anxiety *= factor
        anger *= factor
        fear *= factor

    # Calmness inversely related to negative emotions
    if total_negative > 1.5:
        calmness = max(0.05, calmness * 0.3)

    emotions = EmotionScores(
        sadness=round(sadness, 2),
        anxiety=round(anxiety, 2),
        anger=round(anger, 2),
        fear=round(fear, 2),
        calmness=round(calmness, 2)
    )

    # Calculate stress score
    stress_score = round(min((sadness * 22 + anxiety * 38 + anger * 18 + fear * 28 - calmness * 8), 100), 1)
    stress_score = max(0, stress_score)

    # Determine risk level
    if stress_score >= 65:
        risk_level = "high"
    elif stress_score >= 35:
        risk_level = "medium"
    else:
        risk_level = "low"

    return emotions, stress_score, risk_level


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

        # Upload the audio file
        audio_file = genai.upload_file(audio_path)

        response = model.generate_content(
            [
                "Transcribe the following audio file. Return ONLY the transcript text, nothing else.",
                audio_file
            ]
        )
        return response.text.strip()
    except Exception as e:
        logger.warning(f"Gemini transcription failed: {e}")
        return None


async def process_voice(audio_path: str, original_filename: str) -> VoiceAnalysisResponse:
    """Process uploaded audio: transcribe and analyze emotions."""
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

        # Step 2: Analyze emotions from transcript
        emotions, stress_score, risk_level = _analyze_transcript_emotions(transcript)

        # Step 3: Calculate confidence
        word_count = len(transcript.split())
        if word_count > 50:
            confidence = 0.85
        elif word_count > 20:
            confidence = 0.7
        elif word_count > 5:
            confidence = 0.55
        else:
            confidence = 0.35

        return VoiceAnalysisResponse(
            transcript=transcript,
            stress_score=stress_score,
            emotion_scores=emotions,
            voice_risk_level=risk_level,
            confidence=round(confidence, 2)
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
