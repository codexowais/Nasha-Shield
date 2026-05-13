import os
import requests
from dotenv import load_dotenv

load_dotenv()

HF_API_URL = "https://api-inference.huggingface.co/models/facebook/bart-large-mnli"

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


def classify_text_with_huggingface(text: str) -> dict:
    """
    Call Hugging Face zero-shot classification.
    Falls back gracefully on any failure.
    """
    token = os.getenv("HUGGINGFACE_API_TOKEN", "").strip()
    if not token:
        return dict(_FALLBACK)

    headers = {"Authorization": f"Bearer {token}"}
    payload = {
        "inputs": text,
        "parameters": {"candidate_labels": CANDIDATE_LABELS},
    }

    try:
        response = requests.post(
            HF_API_URL,
            headers=headers,
            json=payload,
            timeout=15,
        )

        if response.status_code != 200:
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

        return {
            "ai_available": True,
            "top_label": top_label,
            "top_score": top_score,
            "labels": labels,
            "scores": scores,
        }

    except requests.exceptions.Timeout:
        return dict(_FALLBACK)
    except requests.exceptions.ConnectionError:
        return dict(_FALLBACK)
    except (ValueError, KeyError, IndexError, TypeError):
        return dict(_FALLBACK)
    except Exception:
        return dict(_FALLBACK)
