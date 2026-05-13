"""
VoiceAnchor — Journal Reflection Service
Generates compassionate, emotionally intelligent reflections on journal entries.

These reflections feel like a wise, caring mentor writing back — not a clinical
assessment or a data report. They reference specific words from the entry,
validate feelings, notice small victories, and end with a single gentle suggestion.
"""
import logging
from typing import Optional

from backend.prompts.templates import JOURNAL_REFLECTION_SYSTEM_PROMPT, JOURNAL_REFLECTION_USER_PROMPT
from backend.config.settings import GEMINI_API_KEY

logger = logging.getLogger("voiceanchor.journal")


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HEURISTIC REFLECTIONS — works without AI provider
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

def _generate_heuristic_reflection(journal_text: str, risk_level: str) -> str:
    """Generate a deterministic compassionate reflection based on text analysis."""
    text_lower = journal_text.lower()
    word_count = len(journal_text.split())

    # Detect emotional themes for personalization
    has_struggle = any(w in text_lower for w in ["hard", "difficult", "struggle", "tough", "painful", "hurt"])
    has_craving = any(w in text_lower for w in ["craving", "tempted", "urge", "want to use"])
    has_progress = any(w in text_lower for w in ["better", "progress", "grateful", "trying", "hope", "strong"])
    has_isolation = any(w in text_lower for w in ["alone", "lonely", "isolated", "nobody"])
    has_exhaustion = any(w in text_lower for w in ["tired", "exhausted", "drained", "can't keep"])
    has_fear = any(w in text_lower for w in ["scared", "afraid", "fear", "worried"])

    # Build a personalized reflection
    parts = []

    if risk_level == "high":
        if has_craving:
            parts.append(
                "There's a raw honesty in what you've written about the cravings you're facing. "
                "That kind of honesty — putting it into words instead of acting on it — is harder than most people realize."
            )
        elif has_isolation:
            parts.append(
                "The loneliness you're describing is one of the heaviest parts of recovery, and it makes sense that it's weighing on you. "
                "You wrote this down instead of keeping it inside, and that's not nothing."
            )
        else:
            parts.append(
                "What you've shared today carries real weight, and I don't want to gloss over that. "
                "The fact that you sat down to write this, even when things feel this heavy, shows something important about you."
            )
        parts.append(
            "Right now, one thing that might help is reaching out to one person — just one — and letting them know where you are today."
        )

    elif risk_level == "medium":
        if has_struggle and has_progress:
            parts.append(
                "There's a tension in your entry today — the struggle is real, but so is the part of you that's still holding on. "
                "Both of those things can be true at the same time."
            )
            parts.append(
                "When you're ready, try writing down one specific thing that felt different today — even if it was small."
            )
        elif has_exhaustion:
            parts.append(
                "The exhaustion you're describing makes sense — recovery asks a lot from you, day after day. "
                "It's okay to be tired of it. Being tired doesn't mean you're failing."
            )
            parts.append(
                "Tonight, try letting go of the pressure to be 'strong' — just rest, and let that be enough."
            )
        elif has_fear:
            parts.append(
                "The fear in your words is understandable — uncertainty is one of the hardest parts of this process. "
                "But notice something: you're naming the fear instead of running from it."
            )
            parts.append(
                "Try a grounding exercise before bed tonight — feel your feet on the floor, breathe, and remind yourself where you are right now."
            )
        else:
            parts.append(
                "Your entry today shows you're paying attention to what's happening inside — that awareness, even when it's uncomfortable, is a recovery skill. "
                "Not everyone can do what you just did by putting this into words."
            )
            parts.append(
                "Consider asking yourself: 'What do I need right now?' — and then give yourself permission to answer honestly."
            )

    else:  # low risk
        if has_progress:
            parts.append(
                "There's a steadiness in what you wrote today that's worth noticing. "
                "Recovery isn't always about big breakthroughs — sometimes it's these quieter moments where the real work is happening."
            )
        elif word_count < 20:
            parts.append(
                "Even a short entry matters. You showed up and checked in with yourself, and that consistency builds something over time. "
                "Some days, a few honest words are worth more than pages."
            )
        else:
            parts.append(
                "There's something grounded about your entry today — a kind of clarity that comes from doing the work, day after day. "
                "The fact that you're reflecting like this is itself a form of recovery practice."
            )
        parts.append(
            "Keep this entry — come back to it on a harder day, and let it remind you of where you can be."
        )

    return " ".join(parts)


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MAIN ENTRY POINT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

async def generate_journal_reflection(journal_text: str, risk_level: str = "low") -> str:
    """
    Generate a compassionate AI reflection on a journal entry.
    Returns a 3-5 sentence warm, personal reflection.
    """
    # Try AI-powered reflection
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")

            prompt = JOURNAL_REFLECTION_USER_PROMPT.format(journal_text=journal_text[:2000])

            response = model.generate_content(
                [{"role": "user", "parts": [JOURNAL_REFLECTION_SYSTEM_PROMPT + "\n\n" + prompt]}],
                generation_config=genai.GenerationConfig(
                    temperature=0.6,  # Warmer for personal reflections
                    max_output_tokens=300,
                )
            )

            reflection = response.text.strip()
            # Clean markdown artifacts
            if reflection.startswith('"') and reflection.endswith('"'):
                reflection = reflection[1:-1]
            return reflection

        except Exception as e:
            logger.warning(f"Gemini reflection generation failed: {e}")

    # Heuristic fallback
    return _generate_heuristic_reflection(journal_text, risk_level)
