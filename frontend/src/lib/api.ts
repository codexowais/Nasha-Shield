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

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return parseJsonResponse<T>(response);
}

export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`);
  return parseJsonResponse<HealthResponse>(response);
}

export async function analyzeRelapse(request: RelapseAnalysisRequest): Promise<RelapseAnalysisResponse> {
  return postJson<RelapseAnalysisResponse>("/api/analyze-relapse", request);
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
}): Promise<CrisisChatResponse> {
  return postJson<CrisisChatResponse>("/api/crisis-chat", params);
}

export async function analyzeVoice(file: File): Promise<VoiceAnalysisResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/analyze-voice`, {
    method: "POST",
    body: formData,
  });

  return parseJsonResponse<VoiceAnalysisResponse>(response);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const response = await fetch(`${API_BASE_URL}/api/dashboard-stats`);
  return parseJsonResponse<DashboardStats>(response);
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}
