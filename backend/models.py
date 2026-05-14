from pydantic import BaseModel, Field
from typing import Optional


class RiskRequest(BaseModel):
    text: str


class VulnerabilityExplainRequest(BaseModel):
    component: str = ""
    version: str = ""
    cve_id: str = ""
    severity: str = ""
    cvss_score: Optional[float] = None
    description: str = ""
    recommended_action: str = ""


class AIExplanation(BaseModel):
    summary: str
    risk_level: str
    why_it_matters: str
    possible_impact: str
    recommended_fix: str
    simple_explanation: str


class AIExplainResponse(BaseModel):
    success: bool = True
    ai_provider: str
    model: str
    explanation: AIExplanation


class RiskResponse(BaseModel):
    success: bool = True
    input: str = ""
    risk_level: str
    risk_score: int
    score: int
    confidence: float
    detected_triggers: list[str]
    summary: str
    explanation: str
    recommendation: str
    recommendations: list[str] = Field(default_factory=list)
    empathetic_response: str
    emergency: bool
    source: str
    sms_sent: bool = False
    sms_status: str = "SMS not required"


class VoiceFeatures(BaseModel):
    speaking_rate: Optional[str] = None
    pause_count: Optional[int] = 0
    volume_level: Optional[str] = None
    repeated_words: Optional[list[str]] = Field(default_factory=list)


class VoiceRiskRequest(BaseModel):
    transcript: Optional[str] = None
    text: Optional[str] = None
    voice_features: Optional[VoiceFeatures] = None


class VoiceRiskResponse(BaseModel):
    success: bool = True
    input: str = ""
    risk_level: str
    risk_score: int
    score: int
    confidence: float
    detected_triggers: list[str]
    voice_indicators: list[str]
    voice_score: int
    transcript: str
    summary: str
    explanation: str
    recommendation: str
    recommendations: list[str] = Field(default_factory=list)
    empathetic_response: str
    emergency: bool
    source: str
    sms_sent: bool = False
    sms_status: str = "SMS not required"


class DemoCase(BaseModel):
    id: str
    title: str
    text: str
    expected_risk: str


class DashboardStats(BaseModel):
    success: bool = True
    message: str = "Dashboard stats ready"
    total_analyses: int
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    recent_cases: list[dict] = Field(default_factory=list)
    total_cases: int
    low: int
    medium: int
    high: int
    critical: int
    most_common_trigger: str
