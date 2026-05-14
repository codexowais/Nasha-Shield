"""
VoiceAnchor — Ollama Provider
Unified client for local Qwen 2.5 inference via Ollama.

This is the PRIMARY AI provider — local, free, fast.
Gemini/OpenAI are secondary cloud fallbacks only.

Design principles:
- Synchronous HTTP to Ollama (runs on localhost, sub-second overhead)
- Strict timeout enforcement (never block the API)
- Clean JSON extraction from model output
- No streaming — we need complete structured responses
- Graceful failure → caller falls through to next provider
"""
import json
import logging
import re
from typing import Any, Optional

import httpx

from backend.config.settings import OLLAMA_BASE_URL, OLLAMA_MODEL, OLLAMA_TIMEOUT, OLLAMA_ENABLED

logger = logging.getLogger("voiceanchor.ollama")


def _dedupe_repeated_sentences(text: str) -> str:
    """Remove repeated adjacent/non-adjacent sentences from natural-language output."""
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    if len(parts) <= 1:
        return text.strip()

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


def _extract_json(text: str) -> Optional[dict[str, Any]]:
    """Extract a JSON object from model output, handling markdown/prose wrapping."""
    cleaned = text.strip()

    # Strip markdown code fences
    if "```" in cleaned:
        parts = cleaned.split("```")
        for part in parts:
            stripped = part.strip()
            if stripped.lower().startswith("json"):
                stripped = stripped[4:].strip()
            if stripped.startswith("{"):
                try:
                    return json.loads(stripped)
                except json.JSONDecodeError:
                    continue

    # Try direct parse
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Find first { ... } block
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        try:
            return json.loads(cleaned[start:end + 1])
        except json.JSONDecodeError:
            pass

    return None


async def ollama_generate(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.4,
    max_tokens: int = 1024,
) -> Optional[str]:
    """
    Send a prompt to the local Ollama Qwen 2.5 and return the raw text response.
    Returns None if Ollama is disabled, unreachable, or times out.
    """
    if not OLLAMA_ENABLED:
        return None

    try:
        payload = {
            "model": OLLAMA_MODEL,
            "prompt": user_prompt,
            "system": system_prompt,
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
                "top_p": 0.85,
                "top_k": 40,
                "repeat_last_n": 256,
                "repeat_penalty": 1.25,
            },
        }

        async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT) as client:
            response = await client.post(
                f"{OLLAMA_BASE_URL}/api/generate",
                json=payload,
            )
            response.raise_for_status()
            result = response.json()
            text = result.get("response", "").strip()

            if not text:
                logger.warning("Ollama returned empty response")
                return None

            logger.info(f"Ollama [{OLLAMA_MODEL}] responded ({len(text)} chars)")
            return text

    except httpx.TimeoutException:
        logger.warning(f"Ollama timed out after {OLLAMA_TIMEOUT}s")
        return None
    except httpx.ConnectError:
        logger.warning("Ollama not reachable (is it running?)")
        return None
    except Exception as e:
        logger.warning(f"Ollama request failed: {e}")
        return None


async def ollama_generate_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.3,
    max_tokens: int = 1024,
) -> Optional[dict[str, Any]]:
    """
    Send a prompt to Ollama and parse the response as JSON.
    Returns None if generation fails or JSON cannot be extracted.
    """
    raw = await ollama_generate(system_prompt, user_prompt, temperature, max_tokens)
    if not raw:
        return None

    parsed = _extract_json(raw)
    if parsed is None:
        logger.warning(f"Could not extract JSON from Ollama response: {raw[:200]}...")
    return parsed


async def ollama_generate_text(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.5,
    max_tokens: int = 300,
) -> Optional[str]:
    """
    Send a prompt to Ollama and return the raw text (for natural language responses).
    Cleans quotes and markdown artifacts.
    """
    raw = await ollama_generate(system_prompt, user_prompt, temperature, max_tokens)
    if not raw:
        return None

    # Clean wrapping quotes
    if raw.startswith('"') and raw.endswith('"'):
        raw = raw[1:-1]
    # Clean markdown
    if raw.startswith("```") and raw.endswith("```"):
        raw = raw[3:-3].strip()

    return _dedupe_repeated_sentences(raw)


async def ollama_health_check() -> bool:
    """Check if Ollama is reachable."""
    if not OLLAMA_ENABLED:
        return False
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            r = await client.get(f"{OLLAMA_BASE_URL}/api/tags")
            return r.status_code == 200
    except Exception:
        return False
