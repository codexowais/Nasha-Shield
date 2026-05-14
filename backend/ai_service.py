import os
import logging
import json
import requests
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

logger = logging.getLogger("nashashield.huggingface")

HF_API_URL = "https://api-inference.huggingface.co/models/facebook/bart-large-mnli"
HF_ROUTER_BASE_URL = "https://router.huggingface.co/v1"
HF_ROUTER_MODEL = "HuggingFaceH4/zephyr-7b-beta:featherless-ai"
HF_ROUTER_PROVIDER = "Hugging Face Router API"

CANDIDATE_LABELS = [
    "peer pressure",
    "drug curiosity",
    "dependency risk",
    "relapse risk",
    "emotional distress",
    "emergency risk",
    "general awareness",
    "recovery support",
]

_FALLBACK = {
    "ai_available": False,
    "labels": [],
    "scores": [],
}

AI_EXPLANATION_FALLBACK = {
    "summary": "AI explanation could not be generated right now, but the vulnerability data was processed successfully.",
    "risk_level": "Unknown",
    "why_it_matters": "The backend still received and processed the vulnerability details.",
    "possible_impact": "Review the CVE, severity, CVSS score, and affected component to understand the risk.",
    "recommended_fix": "Follow the recommended action from the scanner or security advisory.",
    "simple_explanation": "The scan result is available, but the AI summary service is temporarily unavailable.",
}


def _get_hf_router_token() -> str:
    """Read the Hugging Face Router token from the backend environment."""
    return os.getenv("HF_TOKEN", "").strip() or os.getenv("HUGGINGFACE_API_TOKEN", "").strip()


def _build_vulnerability_prompt(
    component: str,
    version: str,
    cve_id: str,
    severity: str,
    cvss_score: float | int | str,
    description: str,
    recommended_action: str,
) -> str:
    """Create a short, judge-friendly prompt for vulnerability explanation."""
    return f"""
Explain this firmware/security vulnerability result in simple language.

Return ONLY valid JSON with these exact keys:
summary, risk_level, why_it_matters, possible_impact, recommended_fix, simple_explanation

Keep each value short, clear, and professional. Do not include markdown.

Component: {component}
Version: {version}
CVE ID: {cve_id}
Severity: {severity}
CVSS Score: {cvss_score}
Technical Description: {description}
Recommended Action: {recommended_action}
""".strip()


def _parse_ai_explanation(raw_text: str, severity: str, recommended_action: str) -> dict:
    """Parse model JSON safely and normalize missing fields."""
    if not raw_text or not raw_text.strip():
        raise ValueError("Model returned an empty response")

    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`").strip()
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].strip()

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise
        data = json.loads(cleaned[start:end + 1])

    required_keys = [
        "summary",
        "risk_level",
        "why_it_matters",
        "possible_impact",
        "recommended_fix",
        "simple_explanation",
    ]

    explanation = dict(AI_EXPLANATION_FALLBACK)
    for key in required_keys:
        value = data.get(key)
        if isinstance(value, str) and value.strip():
            explanation[key] = value.strip()

    if explanation["risk_level"] == "Unknown" and severity:
        explanation["risk_level"] = severity
    if explanation["recommended_fix"] == AI_EXPLANATION_FALLBACK["recommended_fix"] and recommended_action:
        explanation["recommended_fix"] = recommended_action

    return explanation


def generate_ai_explanation(
    component: str = "",
    version: str = "",
    cve_id: str = "",
    severity: str = "",
    cvss_score: float | int | str = "",
    description: str = "",
    recommended_action: str = "",
) -> dict:
    """
    Generate a simple AI explanation for a vulnerability result using Hugging Face Router.
    This function never raises to the API layer; it returns a fallback if AI is unavailable.
    """
    if not any(str(value).strip() for value in [component, cve_id, description]):
        logger.warning("AI explanation skipped: empty vulnerability input")
        return dict(AI_EXPLANATION_FALLBACK)

    token = _get_hf_router_token()
    if not token:
        logger.warning("AI explanation skipped: HF_TOKEN is not configured")
        return dict(AI_EXPLANATION_FALLBACK)

    prompt = _build_vulnerability_prompt(
        component=component,
        version=version,
        cve_id=cve_id,
        severity=severity,
        cvss_score=cvss_score,
        description=description,
        recommended_action=recommended_action,
    )

    try:
        client = OpenAI(
            base_url=HF_ROUTER_BASE_URL,
            api_key=token,
            timeout=30,
        )

        logger.info("Calling Hugging Face Router model=%s", HF_ROUTER_MODEL)
        completion = client.chat.completions.create(
            model=HF_ROUTER_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": "You explain firmware and cybersecurity scan results in simple, accurate language.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
            max_tokens=500,
        )

        raw_text = completion.choices[0].message.content
        explanation = _parse_ai_explanation(raw_text, severity, recommended_action)
        logger.info("Hugging Face Router explanation succeeded component=%s cve=%s", component, cve_id)
        return explanation

    except TimeoutError:
        logger.warning("Hugging Face Router explanation timed out")
        return dict(AI_EXPLANATION_FALLBACK)
    except (ValueError, KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        logger.warning("Hugging Face Router explanation parsing failed: %s", exc)
        return dict(AI_EXPLANATION_FALLBACK)
    except Exception as exc:
        logger.warning("Hugging Face Router explanation failed: %s", exc)
        return dict(AI_EXPLANATION_FALLBACK)


def classify_text_with_huggingface(text: str) -> dict:
    """
    Call Hugging Face zero-shot classification.
    Falls back gracefully on any failure.
    """
    token = os.getenv("HUGGINGFACE_API_TOKEN", "").strip()
    if not token:
        logger.warning("Hugging Face classifier skipped: HUGGINGFACE_API_TOKEN is not configured")
        return dict(_FALLBACK)

    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "inputs": text,
        "parameters": {"candidate_labels": CANDIDATE_LABELS},
    }

    try:
        logger.info("Calling Hugging Face classifier model=%s text_chars=%s", HF_API_URL.rsplit("/", 1)[-1], len(text))
        response = requests.post(
            HF_API_URL,
            headers=headers,
            json=payload,
            timeout=15,
        )

        if response.status_code != 200:
            logger.warning("Hugging Face classifier returned status=%s", response.status_code)
            return dict(_FALLBACK)

        data = response.json()

        if not isinstance(data, dict):
            return dict(_FALLBACK)

        labels = data.get("labels", [])
        scores = data.get("scores", [])

        if not labels or not scores:
            return dict(_FALLBACK)

        # Safely convert scores to float
        try:
            scores = [float(s) for s in scores]
        except (TypeError, ValueError):
            return dict(_FALLBACK)

        top_label = labels[0]
        top_score = round(scores[0], 4)
        logger.info("Hugging Face classifier succeeded top_label=%s top_score=%s", top_label, top_score)

        return {
            "ai_available": True,
            "top_label": top_label,
            "top_score": top_score,
            "labels": labels,
            "scores": scores,
        }

    except requests.exceptions.Timeout:
        logger.warning("Hugging Face classifier timed out")
        return dict(_FALLBACK)
    except requests.exceptions.ConnectionError:
        logger.warning("Hugging Face classifier connection failed")
        return dict(_FALLBACK)
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        logger.warning("Hugging Face classifier response parsing failed: %s", exc)
        return dict(_FALLBACK)
    except Exception as exc:
        logger.warning("Hugging Face classifier failed: %s", exc)
        return dict(_FALLBACK)
