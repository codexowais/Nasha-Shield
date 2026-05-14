# NashaShield AI Project Architecture

## Project Overview

NashaShield AI is a prevention and recovery support application for detecting early substance-use risk signals and providing safe, empathetic guidance. The project combines a React frontend with a FastAPI backend that analyzes text, journal entries, crisis messages, and voice transcripts.

The system is designed as a support tool, not a diagnosis tool. It detects possible risk signals, highlights urgency when needed, and returns prevention-focused recommendations without claiming to diagnose addiction, intoxication, depression, or any medical condition.

## High-Level Architecture

```text
User
  |
  v
React/Vite Frontend
  |
  | HTTP requests
  v
FastAPI Backend
  |
  +-- Rule-based risk engines
  +-- AI provider services
  +-- Safety filters and empathetic responses
  +-- Optional crisis SMS alerts
  |
  v
External/Local AI Providers
  +-- Ollama Qwen 2.5, local primary provider
  +-- Hugging Face classifier/router
  +-- Gemini fallback
  +-- OpenAI Whisper for optional audio transcription
```

## Repository Layout

```text
.
+-- backend/
|   +-- main.py                    FastAPI app entry point and legacy risk endpoints
|   +-- models.py                  Pydantic models for core API requests/responses
|   +-- risk_engine.py             Rule-based text risk scoring
|   +-- voice_engine.py            Voice behavior scoring for legacy voice endpoint
|   +-- ai_service.py              Hugging Face classifier and router integration
|   +-- empathy_service.py         Template-based supportive responses
|   +-- safety_filter.py           Output language guardrails
|   +-- alert_service.py           Optional Twilio crisis SMS integration
|   +-- routes/                    Modular VoiceAnchor-style API routes
|   +-- services/                  AI-backed service layer and fallbacks
|   +-- schemas/                   Pydantic schemas for modular routes
|   +-- prompts/                   Prompt templates for AI services
|   +-- utils/                     Shared fallback helpers
|   +-- config/                    Environment-driven settings
|
+-- frontend/
|   +-- src/
|   |   +-- App.tsx                Client routing and protected routes
|   |   +-- lib/api.ts             Frontend API client
|   |   +-- lib/auth.tsx           Client auth state
|   |   +-- pages/                 Application screens
|   |   +-- components/            Reusable UI, charts, dashboard, voice widgets
|   +-- server.ts                  Express/Vite development server entry
|   +-- package.json               Frontend scripts and dependencies
|   +-- vite.config.ts             Vite configuration
|
+-- README.md                      Root project placeholder
+-- CONTEXT_PROMPT.md              Project context/prompts
+-- voiceanchor_prompts.md         Additional prompt notes
+-- PROJECT_ARCHITECTURE.md        This architecture document
```

## Frontend Architecture

The frontend is a React 19 application built with Vite, TypeScript, React Router, Tailwind CSS, Motion, Recharts, and Lucide icons.

Primary screens live in `frontend/src/pages/`:

- `LandingPage.tsx`: public entry screen.
- `SignInPage.tsx` and `SignUpPage.tsx`: public authentication screens.
- `DashboardPage.tsx`: aggregate risk and status view.
- `CrisisPage.tsx`: crisis conversation interface.
- `VoiceAnalysisPage.tsx`: voice or transcript-based emotional analysis.
- `JournalPage.tsx`: journaling and reflection workflow.
- `RecoveryPage.tsx`: recovery support workflow.

Routing is defined in `frontend/src/App.tsx`. Dashboard, crisis, and voice analysis routes are protected by `ProtectedRoute`, which reads authentication state from `frontend/src/lib/auth.tsx`. Journal and recovery routes are currently mounted inside the app layout without the same protection wrapper.

The frontend talks to the backend through `frontend/src/lib/api.ts`. The base URL is read from:

```text
VITE_API_BASE_URL
```

If that environment variable is not set, it defaults to:

```text
http://localhost:8000
```

## Backend Architecture

The backend is a FastAPI application. `backend/main.py` creates the app, configures CORS, registers routes, and exposes the legacy NashaShield endpoints.

Core responsibilities:

- Validate user text and transcripts.
- Analyze text for substance-use, peer-pressure, dependency, emotional distress, and emergency signals.
- Combine deterministic rule scoring with optional AI classification.
- Generate empathetic and safe recommendations.
- Analyze relapse risk from journal, stress, sleep, and craving inputs.
- Analyze voice uploads or browser-provided transcripts for emotion and stress indicators.
- Return fallback responses instead of crashing when an AI provider is unavailable.
- Keep only anonymized in-memory summary statistics for dashboard responses.

## Main API Surface

Core endpoints in `backend/main.py`:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health`, `/api/health`, `/` | Backend health check |
| `POST` | `/api/analyze-risk` | Analyze typed text for drug-risk signals |
| `POST` | `/api/analyze-voice` | Legacy transcript and voice-feature risk analysis |
| `GET` | `/api/demo-cases` | Return sample demo cases |
| `GET` | `/api/dashboard-stats` | Return aggregate risk stats |
| `POST` | `/ai/explain` | Explain a firmware/security vulnerability using Hugging Face Router |

Modular routes in `backend/routes/`:

| Method | Path | File | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/crisis-chat` | `routes/crisis.py` | Compassionate crisis conversation response |
| `POST` | `/api/journal-reflect` | `routes/journal.py` | AI-generated journal reflection |
| `POST` | `/api/analyze-relapse` | `routes/relapse.py` | Relapse risk analysis from journal and metrics |
| `POST` | `/api/analyze-voice` | `routes/voice.py` | Audio or transcript emotional voice analysis |

Note: both `main.py` and `routes/voice.py` define `/api/analyze-voice`. Because the modular router is registered before the legacy route definitions, check FastAPI's generated docs when debugging this path to confirm which handler is active.

## Risk Analysis Flow

Text risk analysis follows this path:

```text
Frontend text input
  -> POST /api/analyze-risk
  -> validate_text_input()
  -> risk_engine.analyze_risk()
  -> optional Hugging Face zero-shot classifier
  -> empathy_service.generate_empathetic_response()
  -> safety_filter.apply_safe_language_filter()
  -> optional alert_service.send_crisis_sms()
  -> anonymized summary added to in-memory dashboard stats
  -> RiskResponse returned to frontend
```

`risk_engine.py` is the deterministic source of the core text risk score. It uses keyword groups for emergency risk, dependency/loss of control, peer pressure, emotional distress, substance exposure, isolation, awareness/prevention, and educational context. If the Hugging Face classifier is configured, its top label can adjust the score, but emergency rules still override the final level to `CRITICAL`.

## Relapse Analysis Flow

Relapse analysis uses journal text plus numeric context:

```text
Frontend journal and metrics
  -> POST /api/analyze-relapse
  -> services.relapse_analyzer.analyze_relapse_with_ai()
  -> off-topic guard
  -> Ollama JSON analysis
  -> Gemini fallback if configured
  -> deterministic heuristic fallback
  -> normalized RelapseAnalysisResponse
```

The deterministic heuristic remains the safety baseline. AI can enrich summaries and emotional nuance, but the service normalizes and clamps model output so it fits the expected schema and cannot lower a higher heuristic risk level.

## Voice Analysis Flow

The newer voice route accepts either an uploaded audio file or a browser-provided transcript:

```text
Frontend voice file or transcript
  -> POST /api/analyze-voice
  -> routes.voice.analyze_voice()
  -> validate file type and size when present
  -> services.voice_processor.process_voice()
  -> use provided transcript, or transcribe with OpenAI/Gemini when configured
  -> Ollama or Gemini emotion analysis
  -> heuristic emotion analysis fallback
  -> VoiceAnalysisResponse returned
```

Supported audio extensions are configured in `backend/config/settings.py`:

```text
.mp3, .wav, .m4a, .webm, .ogg
```

Temporary audio files are written under `backend/temp_audio` and removed after processing.

## AI Provider Strategy

The backend uses a layered provider strategy:

- Ollama Qwen 2.5 is the preferred local provider for relapse, crisis, journal, and voice emotion workflows.
- Gemini is a cloud fallback for some emotional analysis and transcription flows when `GEMINI_API_KEY` is configured.
- OpenAI Whisper is used only for optional audio transcription when `OPENAI_API_KEY` is configured.
- Hugging Face Inference API supports zero-shot text risk classification when `HUGGINGFACE_API_TOKEN` is configured.
- Hugging Face Router supports `/ai/explain` when `HF_TOKEN` or `HUGGINGFACE_API_TOKEN` is configured.
- Deterministic heuristics and static fallbacks keep the API usable when AI providers are missing or unreachable.

This design lets the app run in a low-cost local mode while still supporting cloud-backed enhancements.

## Safety and Privacy Design

Important safety choices:

- The app avoids diagnostic language.
- Emergency keywords force urgent recommendations.
- AI output is parsed, normalized, clamped, and filtered before returning to the frontend.
- Off-topic guards keep AI support focused on addiction recovery, substance use, cravings, relapse risk, sobriety, and related emotional support.
- Fallback responses are designed to be compassionate and safe instead of exposing stack traces or raw provider failures.

Important privacy choices:

- `main.py` stores only anonymized summary fields for dashboard stats during the server runtime.
- Original user text and transcripts are not stored in the dashboard summary list.
- Uploaded voice files are temporary and removed after processing.
- Secrets should stay in local `.env` files and should not be committed.

## Configuration

Backend configuration is loaded from environment variables by `backend/config/settings.py` and `backend/ai_service.py`.

Common backend variables:

| Variable | Purpose |
| --- | --- |
| `OLLAMA_BASE_URL` | Local Ollama endpoint, default `http://localhost:11434` |
| `OLLAMA_MODEL` | Local model name, default `qwen2.5` |
| `OLLAMA_ENABLED` | Enable or disable Ollama provider |
| `GEMINI_API_KEY` | Gemini fallback and optional transcription |
| `OPENAI_API_KEY` | Optional Whisper transcription |
| `HUGGINGFACE_API_TOKEN` | Hugging Face classifier and fallback router token |
| `HF_TOKEN` | Hugging Face Router token |
| `ENABLE_SMS_ALERTS` | Enable optional Twilio alerting |
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Twilio sender number |
| `CRISIS_CONTACT_PHONE` | SMS alert recipient |

Common frontend variable:

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Backend base URL for browser API calls |

## Local Development

Backend:

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Typical local URLs:

```text
Frontend: http://localhost:5173 or the port printed by Vite
Backend:  http://localhost:8000
API docs: http://localhost:8000/docs
```

## Key Design Principles

- Safety first: deterministic emergency and risk rules are always available.
- Graceful degradation: AI failures fall back to heuristic responses.
- Local-first AI: Ollama is the primary emotional intelligence provider.
- Privacy-aware dashboarding: aggregate stats do not expose raw user content.
- Clear frontend/backend boundary: the frontend owns interaction and presentation, while the backend owns analysis, scoring, safety filtering, and provider orchestration.
