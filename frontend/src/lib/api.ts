const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

export type RiskLevel = "low" | "medium" | "high";

export interface RelapseAnalysisRequest {
  journal_text: string;
  stress_level: number;
  sleep_hours: number;
  craving_level: number;
}

export interface RelapseAnalysisResponse {
  risk_level: RiskLevel;
  risk_score: number;
  emotion_detected: string[];
  summary: string;
  recommended_actions: string[];
  needs_escalation: boolean;
}

export interface TextRiskAnalysisResponse {
  success: boolean;
  input: string;
  risk_level: string;
  risk_score: number;
  score: number;
  confidence: number;
  detected_triggers: string[];
  summary: string;
  explanation: string;
  recommendation: string;
  recommendations: string[];
  empathetic_response: string;
  emergency: boolean;
  source: string;
  sms_sent: boolean;
  sms_status: string;
}

export interface VulnerabilityExplainRequest {
  component: string;
  version: string;
  cve_id: string;
  severity: string;
  cvss_score: number;
  description: string;
  recommended_action: string;
}

export interface AIExplanation {
  summary: string;
  risk_level: string;
  why_it_matters: string;
  possible_impact: string;
  recommended_fix: string;
  simple_explanation: string;
}

export interface VulnerabilityExplainResponse {
  success: boolean;
  ai_provider: string;
  model: string;
  explanation: AIExplanation;
}

export interface JournalReflectionResponse {
  reflection: string;
}

export interface EmotionScores {
  sadness: number;
  anxiety: number;
  anger: number;
  fear: number;
  calmness: number;
}

export interface VoiceAnalysisResponse {
  transcript: string;
  stress_score: number;
  emotion_scores: EmotionScores;
  voice_risk_level: RiskLevel;
  confidence: number;
}

export interface CrisisChatResponse {
  response: string;
  risk_level: RiskLevel;
  emotions: string[];
  needs_escalation: boolean;
}

export interface DashboardStats {
  success: boolean;
  total_analyses: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  recent_cases: Array<{
    risk_level: string;
    emergency: boolean;
    detected_triggers: string[];
  }>;
}

export interface HealthResponse {
  success?: boolean;
  status: string;
  message?: string;
  service?: string;
  version?: string;
}

class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message = payload?.message || payload?.error || `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

function summarizeRequestBody(body: unknown) {
  if (!body || typeof body !== "object") return body;
  return Object.fromEntries(
    Object.entries(body as Record<string, unknown>).map(([key, value]) => [
      key,
      typeof value === "string" ? `${value.length} chars` : value,
    ])
  );
}

function logApiRequest(method: string, path: string, body?: unknown) {
  console.log(`[VoiceAnchor API] -> ${method} ${path}`, summarizeRequestBody(body));
}

function logApiResponse(path: string, payload: unknown) {
  console.log(`[VoiceAnchor API] <- ${path}`, payload);
}

function logApiError(path: string, error: unknown) {
  console.error(`[VoiceAnchor API] !! ${path}`, error);
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  logApiRequest("POST", path, body);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const payload = await parseJsonResponse<T>(response);
    logApiResponse(path, payload);
    return payload;
  } catch (error) {
    logApiError(path, error);
    throw error;
  }
}

export async function checkHealth(): Promise<HealthResponse> {
  const path = "/health";
  logApiRequest("GET", path);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`);
    const payload = await parseJsonResponse<HealthResponse>(response);
    logApiResponse(path, payload);
    return payload;
  } catch (error) {
    logApiError(path, error);
    throw error;
  }
}

export async function analyzeRelapse(request: RelapseAnalysisRequest): Promise<RelapseAnalysisResponse> {
  return postJson<RelapseAnalysisResponse>("/api/analyze-relapse", request);
}

export async function analyzeRiskText(text: string): Promise<TextRiskAnalysisResponse> {
  const payload = await postJson<TextRiskAnalysisResponse>("/api/analyze-risk", { text });
  console.log("[VoiceAnchor HF] classifier source", {
    source: payload.source,
    confidence: payload.confidence,
    risk_level: payload.risk_level,
    risk_score: payload.risk_score,
    detected_triggers: payload.detected_triggers,
  });
  return payload;
}

export async function explainVulnerability(request: VulnerabilityExplainRequest): Promise<VulnerabilityExplainResponse> {
  const payload = await postJson<VulnerabilityExplainResponse>("/ai/explain", request);
  console.log("[VoiceAnchor HF Router] explanation generated", {
    provider: payload.ai_provider,
    model: payload.model,
    summary: payload.explanation.summary,
    risk_level: payload.explanation.risk_level,
  });
  return payload;
}

export async function reflectJournal(journalText: string, riskLevel: RiskLevel): Promise<JournalReflectionResponse> {
  return postJson<JournalReflectionResponse>("/api/journal-reflect", {
    journal_text: journalText,
    risk_level: riskLevel,
  });
}

export async function crisisChat(params: {
  message: string;
  risk_level?: RiskLevel;
  emotions?: string[];
  stress_level?: number;
  conversation_history?: string[];
}): Promise<CrisisChatResponse> {
  return postJson<CrisisChatResponse>("/api/crisis-chat", params);
}

export async function analyzeVoice(file?: File | null, transcript?: string): Promise<VoiceAnalysisResponse> {
  const formData = new FormData();
  if (file) {
    formData.append("file", file);
  }
  if (transcript?.trim()) {
    formData.append("transcript", transcript.trim());
  }

  const path = "/api/analyze-voice";
  logApiRequest("POST", path, {
    file: file ? `${file.name || "recording"} (${file.size} bytes)` : null,
    transcript: transcript?.trim() ? `${transcript.trim().length} chars` : null,
  });
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      body: formData,
    });

    const payload = await parseJsonResponse<VoiceAnalysisResponse>(response);
    logApiResponse(path, payload);
    return payload;
  } catch (error) {
    logApiError(path, error);
    throw error;
  }
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const path = "/api/dashboard-stats";
  logApiRequest("GET", path);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`);
    const payload = await parseJsonResponse<DashboardStats>(response);
    logApiResponse(path, payload);
    return payload;
  } catch (error) {
    logApiError(path, error);
    throw error;
  }
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

declare global {
  interface Window {
    voiceAnchorApi?: {
      analyzeRiskText: typeof analyzeRiskText;
      explainVulnerability: typeof explainVulnerability;
      getApiBaseUrl: typeof getApiBaseUrl;
    };
  }
}

if (typeof window !== "undefined") {
  window.voiceAnchorApi = {
    analyzeRiskText,
    explainVulnerability,
    getApiBaseUrl,
  };
  console.log("[VoiceAnchor API] browser helpers ready", {
    baseUrl: API_BASE_URL,
    testRisk: "await voiceAnchorApi.analyzeRiskText('I feel cravings tonight')",
    testRouter: "await voiceAnchorApi.explainVulnerability({ component: 'OpenSSL', version: '1.0.1', cve_id: 'CVE-2014-0160', severity: 'HIGH', cvss_score: 7.5, description: 'OpenSSL Heartbeat extension allows remote attackers to obtain sensitive information from process memory.', recommended_action: 'Upgrade OpenSSL to a patched version.' })",
  });
}
