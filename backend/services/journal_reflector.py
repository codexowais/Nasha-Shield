"""
VoiceAnchor — Journal Reflection Service
Provider chain: Ollama (Qwen 2.5) → Gemini → Heuristic
"""
import logging
from backend.prompts.templates import JOURNAL_REFLECTION_SYSTEM_PROMPT, JOURNAL_REFLECTION_USER_PROMPT
from backend.config.settings import GEMINI_API_KEY
from backend.services.ollama_provider import ollama_generate_text

logger = logging.getLogger("voiceanchor.journal")

OFF_TOPIC_RESPONSE = (
    "VoiceAnchor can only help with addiction recovery, substance use, cravings, relapse risk, "
    "sobriety, and related emotional support. Please use another assistant for general questions."
)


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


def _generate_heuristic_reflection(journal_text: str, risk_level: str) -> str:
    text_lower = journal_text.lower()
    word_count = len(journal_text.split())
    has_struggle = any(w in text_lower for w in ["hard", "difficult", "struggle", "tough", "painful"])
    has_craving = any(w in text_lower for w in ["craving", "tempted", "urge", "want to use"])
    has_progress = any(w in text_lower for w in ["better", "progress", "grateful", "trying", "hope"])
    has_isolation = any(w in text_lower for w in ["alone", "lonely", "isolated", "nobody"])
    has_exhaustion = any(w in text_lower for w in ["tired", "exhausted", "drained"])

    if risk_level == "high":
        if has_craving:
            return ("There's a raw honesty in what you've written about the cravings. "
                    "Putting it into words instead of acting on it is harder than most people realize. "
                    "One thing that might help: reaching out to one person and letting them know where you are today.")
        elif has_isolation:
            return ("The loneliness you're describing is one of the heavier parts of this. "
                    "You wrote it down instead of keeping it inside, and that's not nothing. "
                    "Reaching out to one person today — even just a text — could shift something.")
        return ("What you've shared today carries real weight. The fact that you sat down to write this says something. "
                "One thing that might help: reaching out to one person and letting them know where you are today.")
    elif risk_level == "medium":
        if has_struggle and has_progress:
            return ("There's a tension in your entry — the struggle is real, but so is the part of you holding on. "
                    "Both can be true at the same time. "
                    "When you're ready, try writing down one specific thing that felt different today.")
        elif has_exhaustion:
            return ("The exhaustion makes sense — recovery asks a lot, day after day. Being tired doesn't mean failing. "
                    "Tonight, try letting go of the pressure to be 'strong' — just rest.")
        return ("Your entry shows you're paying attention to what's happening inside. "
                "That awareness, even when uncomfortable, is a real skill. "
                "Ask yourself: 'What do I actually need right now?'")
    else:
        if has_progress:
            return ("There's a steadiness in what you wrote today. "
                    "Recovery isn't always about big breakthroughs — sometimes it's these quieter moments. "
                    "Keep this entry. Come back to it on a harder day.")
        elif word_count < 20:
            return ("Even a short entry matters. You showed up and checked in. "
                    "Some days, a few honest words are worth more than pages. Keep this entry.")
        return ("Something grounded about your entry today — a clarity from doing the work, day after day. "
                "Reflecting like this is itself a form of recovery practice. Keep this entry.")


async def generate_journal_reflection(journal_text: str, risk_level: str = "low") -> str:
    if _is_off_topic_general_question(journal_text):
        return OFF_TOPIC_RESPONSE

    prompt = JOURNAL_REFLECTION_USER_PROMPT.format(
        journal_text=journal_text[:2000],
        risk_level=risk_level,
    )

    # Provider 1: Ollama
    try:
        reflection = await ollama_generate_text(
            system_prompt=JOURNAL_REFLECTION_SYSTEM_PROMPT,
            user_prompt=prompt, temperature=0.65, max_tokens=250)
        if reflection and len(reflection) > 30:
            logger.info("Journal reflection: Ollama succeeded")
            return reflection
    except Exception as e:
        logger.warning(f"Ollama journal reflection failed: {e}")

    # Provider 2: Gemini
    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")
            response = model.generate_content(
                [{"role": "user", "parts": [JOURNAL_REFLECTION_SYSTEM_PROMPT + "\n\n" + prompt]}],
                generation_config=genai.GenerationConfig(temperature=0.6, max_output_tokens=300))
            reflection = response.text.strip()
            if reflection.startswith('"') and reflection.endswith('"'):
                reflection = reflection[1:-1]
            logger.info("Journal reflection: Gemini succeeded")
            return reflection
        except Exception as e:
            logger.warning(f"Gemini journal reflection failed: {e}")

    # Provider 3: Heuristic
    logger.info("Journal reflection: using heuristic fallback")
    return _generate_heuristic_reflection(journal_text, risk_level)
