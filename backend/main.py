import sys
import os
import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from collections import Counter

# Add project root to path for modular backend imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models import (
    AIExplainResponse,
    RiskRequest,
    RiskResponse,
    VulnerabilityExplainRequest,
    VoiceRiskRequest,
    VoiceRiskResponse,
    DashboardStats,
)
from ai_service import HF_ROUTER_MODEL, HF_ROUTER_PROVIDER, generate_ai_explanation
from risk_engine import analyze_risk, clamp_score, get_risk_level
from voice_engine import analyze_voice_behaviour
from empathy_service import generate_empathetic_response
from safety_filter import apply_safe_language_filter
from alert_service import send_crisis_sms
from demo_cases import DEMO_CASES

# VoiceAnchor modular routes (emotional intelligence layer)
try:
    from backend.routes.crisis import router as crisis_router
    from backend.routes.journal import router as journal_router
    from backend.routes.relapse import router as relapse_router
    from backend.routes.voice import router as voice_analysis_router
    from backend.routes.health import router as health_router
    VOICEANCHOR_ROUTES_AVAILABLE = True
except ImportError as e:
    logging.warning(f"VoiceAnchor modular routes not available: {e}")
    VOICEANCHOR_ROUTES_AVAILABLE = False

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(
    title="NashaShield AI Backend",
    description=(
        "Early drug-risk signal detection and prevention assistant. "
        "This system detects possible risk signals only and does NOT diagnose any condition."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register VoiceAnchor modular routes
if VOICEANCHOR_ROUTES_AVAILABLE:
    app.include_router(crisis_router)
    app.include_router(journal_router)
    app.include_router(relapse_router)
    app.include_router(voice_analysis_router)
    # Note: health_router not included to avoid conflict with existing /health endpoint
    logging.info("✅ VoiceAnchor emotional intelligence routes registered")

# In-memory summary storage (no personal data)
analyzed_cases: list[dict] = []


@app.post("/ai/explain", response_model=AIExplainResponse)
def explain_vulnerability(request: VulnerabilityExplainRequest):
    """Generate a simple AI explanation for a firmware/security vulnerability result."""
    if not any([request.component.strip(), request.cve_id.strip(), request.description.strip()]):
        raise HTTPException(
            status_code=422,
            detail="Provide at least a component, CVE ID, or vulnerability description.",
        )

    explanation = generate_ai_explanation(
        component=request.component,
        version=request.version,
        cve_id=request.cve_id,
        severity=request.severity,
        cvss_score=request.cvss_score if request.cvss_score is not None else "",
        description=request.description,
        recommended_action=request.recommended_action,
    )

    return AIExplainResponse(
        success=True,
        ai_provider=HF_ROUTER_PROVIDER,
        model=HF_ROUTER_MODEL,
        explanation=explanation,
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, str):
        error = detail
        details = None
    else:
        error = "Request could not be processed."
        details = detail

    payload = {"success": False, "error": error}
    if details is not None:
        payload["details"] = details
    return JSONResponse(status_code=exc.status_code, content=payload)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    first_error = errors[0]["msg"] if errors else "Invalid request body."
    return JSONResponse(
        status_code=422,
        content={
            "success": False,
            "error": first_error,
            "details": errors,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "Internal server error"},
    )


# ---------------------------------------------------------------------------
# Input validation helpers
# ---------------------------------------------------------------------------


def validate_text_input(text: str, field_name: str = "Text") -> None:
    """Raise HTTPException with safe error messages for invalid input."""
    if not text or not text.strip():
        raise HTTPException(status_code=422, detail=f"{field_name} input cannot be empty.")

    stripped = text.strip()

    if len(stripped) < 5:
        raise HTTPException(
            status_code=422,
            detail=f"Please provide more {'spoken ' if field_name == 'Transcript' else ''}context for analysis.",
        )

    if len(stripped) > 2000:
        raise HTTPException(
            status_code=422,
            detail=f"{field_name} is too long. Please limit input to 2000 characters.",
        )

    if not any(c.isalpha() for c in stripped):
        raise HTTPException(
            status_code=422,
            detail=f"Please provide meaningful {'spoken ' if field_name == 'Transcript' else ''}text for analysis.",
        )


def build_recommendations(recommendation: str, empathetic_response: str, emergency: bool) -> list[str]:
    recommendations = [recommendation, empathetic_response]
    if emergency:
        recommendations.append(
            "If there is immediate danger, contact local emergency services or a nearby trusted adult now."
        )
    return list(dict.fromkeys(recommendations))


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.get("/health")
@app.get("/api/health")
@app.get("/")
def health_check():
    return {
        "success": True,
        "status": "ok",
        "message": "NashaShield AI backend is running",
    }


@app.post("/analyze", response_model=RiskResponse)
@app.post("/api/analyze", response_model=RiskResponse)
@app.post("/analyse", response_model=RiskResponse)
@app.post("/api/analyse", response_model=RiskResponse)
@app.post("/analyze-text", response_model=RiskResponse)
@app.post("/api/analyze-text", response_model=RiskResponse)
@app.post("/analyze-risk", response_model=RiskResponse)
@app.post("/api/analyze-risk", response_model=RiskResponse)
def analyze_risk_endpoint(request: RiskRequest):
    """Analyze typed text for drug-risk signals."""
    validate_text_input(request.text, "Text")

    result = analyze_risk(request.text)

    empathetic_response = generate_empathetic_response(
        risk_level=result["risk_level"],
        triggers=result["detected_triggers"],
        emergency=result["emergency"],
        is_voice=False,
    )

    # Apply safe language filter
    result["explanation"] = apply_safe_language_filter(result["explanation"])
    result["recommendation"] = apply_safe_language_filter(result["recommendation"])
    empathetic_response = apply_safe_language_filter(empathetic_response)

    sms_result = send_crisis_sms(result)

    # Store only anonymised summary
    analyzed_cases.append(
        {
            "risk_level": result["risk_level"],
            "detected_triggers": result["detected_triggers"],
            "emergency": result["emergency"],
        }
    )

    return RiskResponse(
        input=request.text,
        risk_level=result["risk_level"],
        risk_score=result["risk_score"],
        score=result["risk_score"],
        confidence=result["confidence"],
        detected_triggers=result["detected_triggers"],
        summary=result["explanation"],
        explanation=result["explanation"],
        recommendation=result["recommendation"],
        recommendations=build_recommendations(
            result["recommendation"], empathetic_response, result["emergency"]
        ),
        empathetic_response=empathetic_response,
        emergency=result["emergency"],
        source=result["source"],
        sms_sent=sms_result["sms_sent"],
        sms_status=sms_result["sms_status"],
    )


@app.post("/analyse-voice", response_model=VoiceRiskResponse)
@app.post("/api/analyse-voice", response_model=VoiceRiskResponse)
@app.post("/analyze-voice", response_model=VoiceRiskResponse)
@app.post("/api/analyze-voice", response_model=VoiceRiskResponse)
def analyze_voice_endpoint(request: VoiceRiskRequest):
    """Analyze voice transcript and optional voice behaviour features."""
    transcript = request.transcript if request.transcript is not None else request.text
    if transcript is None:
        raise HTTPException(status_code=422, detail="Transcript input cannot be empty.")

    validate_text_input(transcript, "Transcript")

    # Convert voice_features to plain dict safely
    if request.voice_features is not None:
        try:
            voice_features_dict = request.voice_features.model_dump()
        except Exception:
            voice_features_dict = {}
    else:
        voice_features_dict = {}

    # Text risk analysis on the transcript
    text_result = analyze_risk(transcript)

    # Voice behaviour analysis
    voice_result = analyze_voice_behaviour(transcript, voice_features_dict)

    voice_score = voice_result.get("voice_score", 0)
    voice_indicators = voice_result.get("voice_indicators", [])

    # Combine scores
    combined_score = clamp_score(text_result["risk_score"] + voice_score)

    # Recalculate risk level from combined score
    risk_level = get_risk_level(combined_score)
    emergency = text_result["emergency"]

    # Emergency override
    if emergency:
        risk_level = "CRITICAL"
        combined_score = max(combined_score, 90)
        combined_score = clamp_score(combined_score)
    else:
        combined_score = min(combined_score, 80)
        risk_level = get_risk_level(combined_score)

    # Build merged source tag
    source_parts = text_result["source"].replace("rule_engine", "speech_to_text + rule_engine")
    if "ai_classifier" not in source_parts:
        source_parts += ""
    source_parts += " + voice_behaviour_analysis"

    empathetic_response = generate_empathetic_response(
        risk_level=risk_level,
        triggers=text_result["detected_triggers"],
        emergency=emergency,
        is_voice=True,
    )

    explanation = text_result["explanation"]
    recommendation = text_result["recommendation"]

    if voice_indicators:
        indicator_str = ", ".join(voice_indicators[:3])
        if not emergency:
            explanation += f" Voice indicators also suggest: {indicator_str}."

    if emergency:
        recommendation = (
            "This may be urgent. Contact local emergency services or a trusted adult "
            "immediately. Do not wait for online advice."
        )

    # Safety filter
    explanation = apply_safe_language_filter(explanation)
    recommendation = apply_safe_language_filter(recommendation)
    empathetic_response = apply_safe_language_filter(empathetic_response)

    voice_result_for_sms = {
        "risk_level": risk_level,
        "emergency": emergency,
    }
    sms_result = send_crisis_sms(voice_result_for_sms)

    # Store only anonymised summary
    analyzed_cases.append(
        {
            "risk_level": risk_level,
            "detected_triggers": text_result["detected_triggers"],
            "emergency": emergency,
        }
    )

    return VoiceRiskResponse(
        input=transcript,
        risk_level=risk_level,
        risk_score=combined_score,
        score=combined_score,
        confidence=text_result["confidence"],
        detected_triggers=text_result["detected_triggers"],
        voice_indicators=voice_indicators,
        voice_score=voice_score,
        transcript=transcript,
        summary=explanation,
        explanation=explanation,
        recommendation=recommendation,
        recommendations=build_recommendations(recommendation, empathetic_response, emergency),
        empathetic_response=empathetic_response,
        emergency=emergency,
        source=source_parts,
        sms_sent=sms_result["sms_sent"],
        sms_status=sms_result["sms_status"],
    )


@app.get("/demo-cases")
@app.get("/api/demo-cases")
@app.get("/demo")
@app.get("/api/demo")
def get_demo_cases():
    """Return ready-made demo cases for frontend/judge testing."""
    cases = [case.model_dump() for case in DEMO_CASES]
    return {
        "success": True,
        "message": "Demo cases ready",
        "cases": cases,
        "data": {"cases": cases},
    }


@app.get("/dashboard", response_model=DashboardStats)
@app.get("/api/dashboard", response_model=DashboardStats)
@app.get("/dashboard-stats", response_model=DashboardStats)
@app.get("/api/dashboard-stats", response_model=DashboardStats)
def get_dashboard_stats():
    """
    Return aggregate risk statistics.
    Never exposes original user text or transcripts.
    """
    if not analyzed_cases:
        return DashboardStats(
            total_analyses=0,
            high_risk_count=0,
            medium_risk_count=0,
            low_risk_count=0,
            recent_cases=[],
            total_cases=0,
            low=0,
            medium=0,
            high=0,
            critical=0,
            most_common_trigger="None",
        )

    level_counts = Counter(c["risk_level"].upper() for c in analyzed_cases)

    # Most common trigger
    all_triggers = []
    for c in analyzed_cases:
        all_triggers.extend(c.get("detected_triggers", []))

    if all_triggers:
        most_common_trigger = Counter(all_triggers).most_common(1)[0][0]
    else:
        most_common_trigger = "None"

    recent_cases = [
        {
            "risk_level": c.get("risk_level", "LOW"),
            "emergency": c.get("emergency", False),
            "detected_triggers": c.get("detected_triggers", [])[:5],
        }
        for c in analyzed_cases[-5:]
    ]

    return DashboardStats(
        total_analyses=len(analyzed_cases),
        high_risk_count=level_counts.get("HIGH", 0) + level_counts.get("CRITICAL", 0),
        medium_risk_count=level_counts.get("MEDIUM", 0),
        low_risk_count=level_counts.get("LOW", 0),
        recent_cases=recent_cases,
        total_cases=len(analyzed_cases),
        low=level_counts.get("LOW", 0),
        medium=level_counts.get("MEDIUM", 0),
        high=level_counts.get("HIGH", 0),
        critical=level_counts.get("CRITICAL", 0),
        most_common_trigger=most_common_trigger,
    )
