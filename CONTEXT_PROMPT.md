# 🧠 VoiceAnchor (Nasha Shield AI) — Full Project Context Prompt

> **Use this prompt to give any AI model complete context about the VoiceAnchor project so it can continue building where we left off.**

---

## 🎯 PROJECT IDENTITY

**Name:** VoiceAnchor (code-named "Nasha Shield AI")
**Purpose:** AI-powered addiction relapse prevention and emotional crisis intervention platform
**Context:** Being built for a high-stakes healthcare AI hackathon
**Goal:** Emotionally impress judges with a futuristic, cinematic, stable demo — NOT research-grade medical accuracy

---

## 📍 CURRENT STATE — WHAT HAS BEEN BUILT

### ✅ Backend (FastAPI — Python) — FULLY BUILT
The backend has TWO coexisting layers that both work together:

#### Layer 1: Original Flat Backend (in `backend/` root)
These files are imported directly by `main.py`:
- `main.py` — FastAPI app entry point (port 8000, CORS for localhost:3000 + 5173)
- `models.py` — Pydantic models for RiskRequest/Response, VoiceRiskRequest/Response, DashboardStats
- `risk_engine.py` — Rule-based risk analysis engine with keyword detection
- `voice_engine.py` — Voice behaviour analysis (speaking rate, pause count, volume, repeated words)
- `empathy_service.py` — **UPGRADED** — Emotionally intelligent response templates with variety and warmth
- `safety_filter.py` — Safe language filtering for all outputs
- `alert_service.py` — Twilio SMS crisis alerts
- `demo_cases.py` — Pre-built demo cases for judge testing

Original endpoints:
- `GET /health`, `GET /api/health`, `GET /` — health check
- `POST /analyze`, `POST /api/analyze-risk`, etc. — text risk analysis
- `POST /analyze-voice`, `POST /api/analyze-voice` — voice transcript analysis
- `GET /demo-cases`, `GET /api/demo` — demo case data
- `GET /dashboard`, `GET /api/dashboard-stats` — aggregate stats

#### Layer 2: VoiceAnchor Modular Backend (in `backend/routes/`, `backend/services/`, `backend/schemas/`)
These are registered as FastAPI routers in `main.py`:

```
backend/
├── config/
│   └── settings.py            # Env vars: GEMINI_API_KEY, OPENAI_API_KEY, DEMO_MODE, etc.
├── schemas/
│   ├── relapse.py             # RelapseAnalysisRequest/Response (Pydantic — IMMUTABLE)
│   └── voice.py               # EmotionScores, VoiceAnalysisResponse (Pydantic — IMMUTABLE)
├── routes/
│   ├── health.py              # GET /health (not registered to avoid conflict)
│   ├── relapse.py             # POST /api/analyze-relapse
│   ├── voice.py               # POST /api/analyze-voice (file upload version)
│   ├── crisis.py              # POST /api/crisis-chat ← NEW
│   └── journal.py             # POST /api/journal-reflect ← NEW
├── services/
│   ├── relapse_analyzer.py    # Gemini AI + holistic heuristic relapse analysis (15 emotion patterns)
│   ├── voice_processor.py     # Whisper/Gemini transcription + AI emotion analysis + heuristic fallback
│   ├── crisis_responder.py    # Compassionate crisis conversation service ← NEW
│   └── journal_reflector.py   # Mentor-like journal reflection generation ← NEW
├── prompts/
│   └── templates.py           # COMPLETE emotional intelligence prompt framework ← UPGRADED
└── utils/
    └── fallbacks.py           # Deterministic fallback responses (never crash)
```

### ✅ Emotional Intelligence Framework — FULLY BUILT

The core AI identity prompt (`VOICEANCHOR_IDENTITY`) defines the emotional tone for ALL AI interactions:
- Compassionate, calm, supportive, emotionally aware
- Never shames, guilts, diagnoses, or uses clinical language
- Detects: anxiety, hopelessness, shame, loneliness, overwhelm, frustration, sadness, fear, guilt, cravings, numbness, panic, isolation, exhaustion
- Recommends: grounding exercises, breathing techniques, journaling, hydration, support outreach, mindfulness
- Escalation: detects relapse intent, hopelessness, emotional collapse → calm encouragement to seek help

#### Prompt Templates Available:
| Prompt | Purpose | Output |
|--------|---------|--------|
| `RELAPSE_ANALYSIS_SYSTEM_PROMPT` | Journal + biometric risk analysis | Structured JSON |
| `RELAPSE_ANALYSIS_USER_PROMPT` | Formats user data into analysis request | Structured JSON |
| `VOICE_EMOTION_SYSTEM_PROMPT` | Voice transcript emotional inference | Structured JSON |
| `VOICE_EMOTION_USER_PROMPT` | Formats transcript for emotion analysis | Structured JSON |
| `CRISIS_CONVERSATION_SYSTEM_PROMPT` | Crisis chat — warm, 2-4 sentence responses | Natural language |
| `CRISIS_CONVERSATION_USER_PROMPT` | Formats crisis message with context | Natural language |
| `JOURNAL_REFLECTION_SYSTEM_PROMPT` | Mentor-like reflection on journal entries | Natural language |
| `JOURNAL_REFLECTION_USER_PROMPT` | Formats journal for reflection generation | Natural language |

---

## 🔌 API CONTRACTS

### Original NashaShield Endpoints:

**`POST /analyze` (or `/api/analyze-risk`)**
```json
// Request
{ "text": "user input text" }
// Response
{ "success": true, "risk_level": "LOW|MEDIUM|HIGH|CRITICAL", "risk_score": 0-100, "confidence": 0-1, "detected_triggers": [], "summary": "", "explanation": "", "recommendation": "", "recommendations": [], "empathetic_response": "", "emergency": false, "source": "", "sms_sent": false }
```

**`POST /analyze-voice` (or `/api/analyze-voice`)**
```json
// Request
{ "transcript": "spoken text", "voice_features": { "speaking_rate": "", "pause_count": 0, "volume_level": "", "repeated_words": [] } }
// Response (same as above + voice_indicators, voice_score, transcript)
```

### VoiceAnchor Modular Endpoints (IMMUTABLE schemas):

**`POST /api/analyze-relapse`**
```json
// Request
{ "journal_text": "string (required)", "stress_level": 0-10, "sleep_hours": 0-24, "craving_level": 0-10 }
// Response
{ "risk_level": "low|medium|high", "risk_score": 0-100, "emotion_detected": [], "summary": "", "recommended_actions": [], "needs_escalation": false }
```

**`POST /api/analyze-voice` (file upload version)**
Request: `multipart/form-data` with `file` field (.mp3, .wav, .m4a, .webm, .ogg, max 25MB)
```json
// Response
{ "transcript": "", "stress_score": 0-100, "emotion_scores": { "sadness": 0-1, "anxiety": 0-1, "anger": 0-1, "fear": 0-1, "calmness": 0-1 }, "voice_risk_level": "low|medium|high", "confidence": 0-1 }
```

**`POST /api/crisis-chat`** ← NEW
```json
// Request
{ "message": "user's message", "risk_level": "optional", "emotions": ["optional"], "stress_level": 0-10 }
// Response
{ "response": "compassionate AI response", "risk_level": "low|medium|high", "emotions": [], "needs_escalation": false }
```

**`POST /api/journal-reflect`** ← NEW
```json
// Request
{ "journal_text": "entry text", "risk_level": "low|medium|high" }
// Response
{ "reflection": "warm, mentor-like reflection (3-5 sentences)" }
```

---

## 🧠 AI Intelligence Details

### Relapse Analyzer (`relapse_analyzer.py`):
- **15 emotion pattern categories** with severity-weighted phrase matching
- Weights: craving intensity (1.8x), hopelessness (1.5x), panic (1.4x), overwhelm + isolation (1.3x), shame + numbness (1.2x), loneliness (1.1x), recovery motivation (-0.8x, reduces risk)
- Escalation phrases: suicide, overdose, relapse, "can't stop", "want to die", etc.
- Compassionate summaries reference specific user words, never sound clinical
- Tailored actions match detected emotions (not generic lists)
- Risk score = (stress × 3.5) + (craving × 4.5) + sleep_penalty + text_emotional_load - recovery_motivation_reduction

### Voice Processor (`voice_processor.py`):
- Transcription chain: OpenAI Whisper → Gemini → Demo transcript → Fallback
- AI emotion analysis via Gemini with `VOICE_EMOTION_SYSTEM_PROMPT`
- Heuristic fallback: keyword scoring + high-risk phrase detection + recovery phrase awareness
- Confidence: based on word count + AI availability

### Crisis Responder (`crisis_responder.py`):
- Pre-written compassionate responses for low/medium/high risk levels
- AI-powered via Gemini with `CRISIS_CONVERSATION_SYSTEM_PROMPT` (temperature 0.5)
- Auto-detects risk from message content when context not provided
- Always calm, 2-4 sentences, never lectures

### Journal Reflector (`journal_reflector.py`):
- Mentor-like reflections — NOT clinical reports
- AI-powered via Gemini with `JOURNAL_REFLECTION_SYSTEM_PROMPT` (temperature 0.6)
- Heuristic fallback: theme-specific reflections for struggle, craving, progress, isolation, exhaustion, fear
- References specific words from the entry
- Ends with one gentle suggestion

---

## ✅ Frontend — SCAFFOLDED, NEEDS FULL BUILD

Next.js 16 project initialized in `frontend/` with TypeScript + Tailwind v4. **All pages and components still need to be built.**

### Still needs to be built:

#### Pages:
1. **Landing Page** (`app/page.tsx`) — cinematic hero, waveform animation, CTAs
2. **Dashboard** (`app/dashboard/page.tsx`) — risk overview, charts, mood heatmap
3. **Crisis Chat** (`app/crisis/page.tsx`) — AI conversation flow
4. **Voice Analysis** (`app/voice/page.tsx`) — upload + recording + results
5. **Journal** (`app/journal/page.tsx`) — entry form + AI reflection display

#### Dependencies to install:
```bash
cd frontend && npm install framer-motion recharts lucide-react clsx tailwind-merge
npx shadcn@latest init
```

#### Components to build:
- Navbar, WaveformVisualizer, RiskMeter, EmotionRadar, StressTrendGraph
- MoodHeatmap, CrisisAlertBanner, AIResponseCard, VoiceRecorderUI, LoadingStates

#### API client (`lib/api.ts`):
- Must call both Layer 1 endpoints (`/analyze`, `/analyze-voice`) and Layer 2 endpoints (`/api/analyze-relapse`, `/api/crisis-chat`, `/api/journal-reflect`)

---

## 🏃 HOW TO RUN

### Backend:
```bash
cd "Nasha Shield Ai/backend"
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
# API docs: http://localhost:8000/docs
```

### Frontend:
```bash
cd "Nasha Shield Ai/frontend"
npm install && npm run dev
# Runs on http://localhost:3000
```

### Environment (.env in backend/):
```
GEMINI_API_KEY=your_key_here
OPENAI_API_KEY=optional
DEMO_MODE=true
```

---

## 🛡️ CRITICAL RULES

### NEVER:
- Break API response schemas — they are immutable contracts
- Let the frontend crash on API errors — always use fallbacks
- Sound clinical, robotic, or shaming in AI responses
- Build realtime/websocket systems or train custom ML models
- Claim diagnostic certainty or give medical advice

### ALWAYS:
- Return valid JSON from analysis endpoints
- Wrap all API calls in try/catch with graceful fallbacks
- Use compassionate, grounded emotional tone in all AI outputs
- Prioritize emotional impact and visual polish for demo
- Detect and escalate high-risk situations calmly and responsibly

---

## 📋 PRIORITY ORDER FOR REMAINING WORK

### PHASE 1 (Critical):
1. Install frontend deps (framer-motion, recharts, shadcn, lucide-react)
2. Global layout with Navbar, dark theme, Google Font (Inter)
3. Landing Page — cinematic hero with waveform animation
4. Journal Page — form → `/api/analyze-relapse` + `/api/journal-reflect` → display
5. Dashboard — charts, risk meter, summary cards

### PHASE 2 (Important):
6. Voice Analysis Page — upload → `/api/analyze-voice` → results
7. Crisis Chat Page — conversation flow → `/api/crisis-chat`
8. Shared components (RiskMeter, EmotionRadar, etc.)

### PHASE 3 (Polish):
9. Framer Motion animations, page transitions
10. Demo data seeding
11. Error boundaries

### NEVER CUT:
- Dashboard + risk visualization
- Journal submission + AI reflection
- Landing page visual impact
- Dark mode aesthetic
- Crisis helpline numbers in high-risk responses

---

## 📂 FULL PROJECT PATH
```
C:\Users\owais\Documents\Nasha Shield Ai\
```

---

## CONTEXT AUDIT - 2026-05-13

### Audit Result
- `CONTEXT_PROMPT.md` was checked against the current repository state.
- The file now describes a newer backend shape with two coexisting layers:
  - Original flat NashaShield backend files in `backend/`.
  - Modular VoiceAnchor routes/services/schemas in `backend/routes`, `backend/services`, and `backend/schemas`.
- This dual-layer description matches the files currently present on disk.
- The previously appended chronological backend test notes were not present in the current context file at audit time, likely because another update replaced or rewrote the file. This audit restores the important project-memory signal.

### Verified Files Present
- `backend/main.py`
- `backend/models.py`
- `backend/risk_engine.py`
- `backend/voice_engine.py`
- `backend/empathy_service.py`
- `backend/safety_filter.py`
- `backend/alert_service.py`
- `backend/demo_cases.py`
- `backend/routes/crisis.py`
- `backend/routes/journal.py`
- `backend/routes/relapse.py`
- `backend/routes/voice.py`
- `backend/services/crisis_responder.py`
- `backend/services/journal_reflector.py`
- `backend/services/relapse_analyzer.py`
- `backend/services/voice_processor.py`
- `backend/prompts/templates.py`

### Verified Route Registration
- `backend/main.py` registers modular routes conditionally:
  - `crisis_router`
  - `journal_router`
  - `relapse_router`
  - `voice_analysis_router`
- `health_router` is intentionally not registered to avoid conflict with the flat backend `/health`.
- The flat backend also defines multiple compatibility aliases, including:
  - `/health`, `/api/health`, `/`
  - `/analyze`, `/api/analyze-risk`, and related aliases
  - `/analyze-voice`, `/api/analyze-voice`, and related aliases
  - `/demo-cases`, `/api/demo`
  - `/dashboard`, `/api/dashboard-stats`

### Important Integration Caveat
- There is a potential route collision on `POST /api/analyze-voice`:
  - The flat backend defines a JSON transcript-based `/api/analyze-voice`.
  - The modular backend defines a multipart file-upload `/api/analyze-voice`.
- Because `main.py` includes modular routers before the flat route decorators, FastAPI route matching order should be verified before frontend integration.
- Safe integration assumption until tested:
  - Frontend voice upload should use multipart `file`.
  - Legacy transcript analysis may still be available through `/analyze-voice` aliases, but this must be tested explicitly.

### Run Command Note
- Current context says to run backend from `backend/`:
```bash
cd "Nasha Shield Ai/backend"
python -m uvicorn main:app --reload --port 8000
```
- This is likely the safest command for the current dual-layer backend because `main.py` imports flat modules like `models`, `risk_engine`, and `voice_engine`.
- If running from project root, verify before relying on:
```bash
python -m uvicorn backend.main:app --reload --port 8000
```

### Encoding Note
- PowerShell displayed mojibake for emoji and box-drawing characters in this file.
- This may be terminal encoding rather than file corruption, but future edits should avoid unnecessary decorative Unicode and prefer simple ASCII headings for stable cross-tool readability.

---

## LIVE ROUTE TEST - 2026-05-13

### Backend Launch Method Tested
```bash
cd "Nasha Shield Ai/backend"
python -m uvicorn main:app --host 127.0.0.1 --port 8010
```

### Health Endpoint Runtime Result
- `GET /health` returned HTTP 200:
```json
{
  "success": true,
  "status": "ok",
  "message": "NashaShield AI backend is running"
}
```
- Important: current live health response is the flat backend health shape, not the older modular-only `{ "status": "ok", "service": "voiceanchor-api", "version": "1.0.0" }` shape.

### Voice Route Collision Result
- `POST /api/analyze-voice` is currently owned by the modular multipart audio-upload route.
- Multipart test with field name `file` returned HTTP 200 and modular voice schema:
```json
{
  "transcript": "I feel anxious and overwhelmed, but I want help before this craving gets worse.",
  "stress_score": 38.6,
  "emotion_scores": {
    "sadness": 0.08,
    "anxiety": 0.89,
    "anger": 0.08,
    "fear": 0.08,
    "calmness": 0.08
  },
  "voice_risk_level": "medium",
  "confidence": 0.55
}
```
- JSON transcript payload to `POST /api/analyze-voice` returned HTTP 422:
```json
{
  "success": false,
  "error": "Field required",
  "details": [
    {
      "type": "missing",
      "loc": ["body", "file"],
      "msg": "Field required",
      "input": null
    }
  ]
}
```

### Legacy JSON Voice Endpoints
- `POST /analyze-voice` accepts JSON transcript payload and returned HTTP 200 with `VoiceRiskResponse`.
- `POST /api/analyse-voice` accepts JSON transcript payload and returned HTTP 200 with `VoiceRiskResponse`.
- Tested JSON payload:
```json
{
  "transcript": "I feel anxious and overwhelmed, but I am trying to stay sober.",
  "voice_features": {
    "speaking_rate": "fast",
    "pause_count": 6,
    "volume_level": "low",
    "repeated_words": ["craving", "craving"]
  }
}
```
- Runtime response was `risk_level: "MEDIUM"`, `risk_score: 59`, `voice_score: 24`, with indicators:
```json
["Fast speech", "Frequent pauses", "Repeated words detected"]
```

### Integration Decision
- Frontend audio upload must call:
```http
POST /api/analyze-voice
Content-Type: multipart/form-data
field: file
```
- Frontend or demo tools that already have a transcript and voice features should call:
```http
POST /analyze-voice
Content-Type: application/json
```
or:
```http
POST /api/analyse-voice
Content-Type: application/json
```
- Do not send JSON transcript payloads to `/api/analyze-voice`; it will fail with 422 because the multipart modular route is matched first.

---

## FRONTEND-BACKEND INTEGRATION UPDATE - 2026-05-13

### Scope
- User uploaded a Vite React frontend design under `frontend/src`.
- Integration goal changed from backend-only to connecting the uploaded frontend design to the existing FastAPI backend.
- The visual design was preserved. Work focused on API wiring, state handling, validation, and build stability.

### Frontend Architecture Confirmed
- Active frontend is Vite + React, not the older Next.js scaffold.
- Active entry files:
  - `frontend/src/main.tsx`
  - `frontend/src/App.tsx`
  - `frontend/src/index.css`
- Active pages:
  - `frontend/src/pages/LandingPage.tsx`
  - `frontend/src/pages/DashboardPage.tsx`
  - `frontend/src/pages/JournalPage.tsx`
  - `frontend/src/pages/VoiceAnalysisPage.tsx`
  - `frontend/src/pages/CrisisPage.tsx`
  - `frontend/src/pages/RecoveryPage.tsx`
- Active shared UI:
  - `frontend/src/components/ui/Layout.tsx`
  - `frontend/src/components/ui/CrisisAlertBanner.tsx`
  - `frontend/src/components/dashboard/RiskMeter.tsx`
  - `frontend/src/components/charts/StressTrendChart.tsx`
  - `frontend/src/components/voice/EmotionalWaveform.tsx`
  - `frontend/src/components/ai/AIOrbAnimation.tsx`

### New API Client
- Added `frontend/src/lib/api.ts`.
- Default backend base URL:
```ts
http://localhost:8000
```
- Configurable with:
```env
VITE_API_BASE_URL="http://localhost:8000"
```
- Added this variable to `frontend/.env.example`.

### API Client Contracts
- `checkHealth()` calls:
```http
GET /health
```
- `analyzeRelapse()` calls:
```http
POST /api/analyze-relapse
Content-Type: application/json
```
- `reflectJournal()` calls:
```http
POST /api/journal-reflect
Content-Type: application/json
```
- `crisisChat()` calls:
```http
POST /api/crisis-chat
Content-Type: application/json
```
- `analyzeVoice()` calls:
```http
POST /api/analyze-voice
Content-Type: multipart/form-data
field: file
```
- `getDashboardStats()` calls:
```http
GET /api/dashboard-stats
```

### Page Integrations Completed
- `JournalPage.tsx`
  - Added editable journal state.
  - Added stress, sleep, and craving sliders.
  - Calls `/api/analyze-relapse`.
  - Calls `/api/journal-reflect` after relapse analysis succeeds.
  - Displays risk level, risk score, detected emotions, recommendations, summary, and reflection.
  - Stores latest relapse result in:
```js
localStorage["voiceanchor:lastRelapseAnalysis"]
```
- `VoiceAnalysisPage.tsx`
  - Added file picker for audio uploads.
  - Sends multipart `file` to `/api/analyze-voice`.
  - Keeps a tiny generated demo WAV fallback for backend demo mode when no file is selected.
  - Displays backend transcript, stress score, voice risk level, dominant emotion, and emotion scores.
  - Stores latest voice result in:
```js
localStorage["voiceanchor:lastVoiceAnalysis"]
```
- `CrisisPage.tsx`
  - Connected chat input and simulated mic transcript to `/api/crisis-chat`.
  - Displays live AI/user messages.
  - Updates page pulse state based on backend risk level and escalation flag.
  - Stores latest crisis response in:
```js
localStorage["voiceanchor:lastCrisisResponse"]
```
- `DashboardPage.tsx`
  - Checks backend health.
  - Pulls `/api/dashboard-stats`.
  - Reads latest Journal and Voice analysis from local storage.
  - Displays backend online/offline state.
  - Uses live analysis values in the risk meter, recent reflection panel, and AI insight card.

### Build and Type Fixes
- Added `frontend/src/vite-env.d.ts` for Vite `import.meta.env` typing.
- Updated `frontend/tsconfig.json`:
  - Includes active Vite frontend files.
  - Excludes stale Next.js scaffold files from Vite typechecking.
- Fixed missing icon imports in `frontend/src/pages/RecoveryPage.tsx`.
- Updated `frontend/postcss.config.mjs`:
  - Removed stale `@tailwindcss/postcss` plugin reference.
  - Vite already uses `@tailwindcss/vite`.
- Updated `frontend/server.ts`:
  - Uses `PORT` env var, defaulting to `3000`.
  - Detects bundled `dist/server.cjs` and serves static build output instead of starting Vite middleware in production bundle mode.

### Validation Results
- TypeScript validation passed:
```bash
cd frontend
npm run lint
```
- Production build passed:
```bash
cd frontend
npm run build
```
- Build warning:
  - Main JS chunk is larger than 500 kB after minification.
  - This is acceptable for hackathon/demo stability; code splitting can be future polish.

### Live Smoke Test Notes
- Backend live health and journal endpoint were already validated in earlier route tests.
- Frontend build succeeded, but live frontend serving on `localhost:3000` could not be fully smoke-tested because port `3000` was already occupied.
- Temporary port probes also encountered occupied-port leftovers from interrupted server tests.
- Important operational note:
  - Before final demo, make sure no stale Node server is occupying port `3000`.
  - Then run:
```bash
cd "Nasha Shield Ai/frontend"
npm run build
npm start
```
or for development:
```bash
cd "Nasha Shield Ai/frontend"
npm run dev
```
- Backend should run separately:
```bash
cd "Nasha Shield Ai/backend"
python -m uvicorn main:app --reload --port 8000
```

### Integration Risks
- `POST /api/analyze-voice` must remain multipart upload. Do not change the frontend to send JSON to that path.
- The dashboard currently uses localStorage to share latest page-level analysis results. This is intentionally low-risk for hackathon speed and avoids inventing new backend persistence.
- The uploaded design still contains some cinematic/demo claims in UI copy. Backend responses are safer and more grounded; future polish should align copy with non-clinical language rules.
- Existing stale Next.js files remain in `frontend/app` but are excluded from Vite typechecking. Do not treat them as the active frontend unless the project explicitly migrates again.

### Completed Files From This Integration Pass
- `frontend/src/lib/api.ts`
- `frontend/src/vite-env.d.ts`
- `frontend/src/pages/JournalPage.tsx`
- `frontend/src/pages/VoiceAnalysisPage.tsx`
- `frontend/src/pages/CrisisPage.tsx`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/RecoveryPage.tsx`
- `frontend/tsconfig.json`
- `frontend/postcss.config.mjs`
- `frontend/server.ts`
- `frontend/.env.example`

---

## VOICEANCHOR PROMPT INTEGRATION UPDATE - 2026-05-13

### Source File Analyzed
- `voiceanchor_prompts.md`

### Integration Summary
- The VoiceAnchor prompt set from `voiceanchor_prompts.md` was applied to the backend prompt framework.
- Runtime API contracts were preserved. Prompt outputs may contain richer fields, but services normalize them into the existing response schemas.
- Ollama/Qwen remains the first AI provider path, Gemini remains the cloud fallback, and deterministic fallbacks remain the final safety layer.

### Files Updated
- `backend/prompts/templates.py`
  - Replaced the older prompt framework with the VoiceAnchor prompt set.
  - Added/updated:
    - `VOICEANCHOR_IDENTITY`
    - `RELAPSE_ANALYSIS_SYSTEM_PROMPT`
    - `RELAPSE_ANALYSIS_USER_PROMPT`
    - `VOICE_EMOTION_SYSTEM_PROMPT`
    - `VOICE_EMOTION_USER_PROMPT`
    - `CRISIS_CONVERSATION_SYSTEM_PROMPT`
    - `CRISIS_CONVERSATION_USER_PROMPT`
    - `JOURNAL_REFLECTION_SYSTEM_PROMPT`
    - `JOURNAL_REFLECTION_USER_PROMPT`
    - `RECOVERY_MIRROR_SYSTEM_PROMPT`
    - `RECOVERY_MIRROR_USER_PROMPT`
    - `SPONSOR_ALERT_SMS_PROMPT`
  - File was normalized to stable ASCII to avoid PowerShell mojibake issues.

- `backend/services/crisis_responder.py`
  - Crisis AI output now expects JSON from the new prompt.
  - Normalizes model output into the existing crisis route response:
```json
{
  "response": "string",
  "risk_level": "low|medium|high",
  "emotions": [],
  "needs_escalation": false
}
```
  - Added support for the new escalation trigger phrases:
    - `already used`
    - `have a bottle`
    - `have pills`
    - `it's too late`
    - `done fighting`
    - `i give up`
  - High-risk fallback responses now include India-focused crisis resources:
    - iCall: `9152987821`
    - Vandrevala Foundation: `1860-2662-345`

- `backend/services/voice_processor.py`
  - AI voice analysis now accepts the nested prompt output:
```json
{
  "emotion_scores": {
    "sadness": 0.0,
    "anxiety": 0.0,
    "anger": 0.0,
    "fear": 0.0,
    "calmness": 0.0
  },
  "stress_score": 0,
  "voice_risk_level": "low|medium|high",
  "confidence": 0.0
}
```
  - Extra prompt fields such as `transcript_summary`, `dominant_emotion`, and `key_phrases` are currently ignored because the immutable `VoiceAnalysisResponse` schema does not expose them.

- `backend/services/journal_reflector.py`
  - `JOURNAL_REFLECTION_USER_PROMPT` now receives both:
    - `journal_text`
    - `risk_level`

- `backend/services/relapse_analyzer.py`
  - Added new escalation phrases from the VoiceAnchor prompt set.
  - Updated heuristic sleep scoring to match the prompt:
    - `<5h = +12`
    - `<7h = +6`
    - `>=8h = -5`
  - Updated heuristic risk thresholds:
    - `0-30 = low`
    - `31-60 = medium`
    - `61-100 = high`
  - Escalation actions now use iCall and Vandrevala resources instead of US-only crisis copy.

- `backend/routes/crisis.py`
  - Endpoint fallback copy now uses iCall and Vandrevala resources.

- `backend/alert_service.py`
  - Twilio SMS body was changed from robotic alert language to a warmer trusted-contact check-in:
```text
Someone you care about may need support tonight. A calm check-in from you could matter right now.
```

### Important Contract Notes
- Do not change the public schemas unless explicitly requested.
- Crisis prompt returns JSON internally, but `/api/crisis-chat` response remains unchanged.
- Voice prompt returns richer JSON internally, but `/api/analyze-voice` still returns:
```json
{
  "transcript": "",
  "stress_score": 0,
  "emotion_scores": {
    "sadness": 0,
    "anxiety": 0,
    "anger": 0,
    "fear": 0,
    "calmness": 0
  },
  "voice_risk_level": "low|medium|high",
  "confidence": 0
}
```
- `RECOVERY_MIRROR_*` and `SPONSOR_ALERT_SMS_PROMPT` are available in `templates.py` for future features, but no route currently consumes them.

### Validation
- Python AST parse passed for updated backend files.
- Prompt placeholder formatting passed for relapse, voice, crisis, and journal prompts.
- Service-level fallback smoke test passed with `OLLAMA_ENABLED=false`.
- Direct `py_compile` was not used because Windows denied writing into `backend/prompts/__pycache__`; AST parsing validated syntax without writing bytecode.

---

## OLLAMA PROVIDER CONTEXT UPDATE - 2026-05-13

### File Analyzed
- `backend/services/ollama_provider.py`

### Current Role
- `ollama_provider.py` is the local AI provider wrapper for VoiceAnchor.
- It is designed as the primary AI provider path for local Qwen 2.5 inference through Ollama.
- Gemini and OpenAI remain cloud fallbacks or transcription providers, but emotional analysis and natural language generation should try Ollama first when enabled.

### Provider Configuration
- Ollama settings are loaded from `backend/config/settings.py`:
```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5
OLLAMA_TIMEOUT=30
OLLAMA_ENABLED=true
```
- Default local endpoint:
```http
http://localhost:11434/api/generate
```
- The provider sends:
  - `model`: configured `OLLAMA_MODEL`
  - `prompt`: user prompt
  - `system`: system prompt
  - `stream`: `false`
  - `options.temperature`
  - `options.num_predict`
  - `options.top_p = 0.9`
  - `options.repeat_penalty = 1.1`

### Exported Provider Functions
- `ollama_generate(system_prompt, user_prompt, temperature=0.4, max_tokens=1024)`
  - Sends the raw request to Ollama.
  - Returns raw text from `response["response"]`.
  - Returns `None` when disabled, unreachable, timed out, empty, or failed.
- `ollama_generate_json(system_prompt, user_prompt, temperature=0.3, max_tokens=1024)`
  - Calls `ollama_generate`.
  - Extracts and parses the first JSON object from direct JSON, markdown fenced JSON, or prose-wrapped JSON.
  - Returns `None` if no valid JSON object can be extracted.
- `ollama_generate_text(system_prompt, user_prompt, temperature=0.5, max_tokens=300)`
  - Calls `ollama_generate`.
  - Cleans wrapping quotes and markdown fences.
  - Returns natural language text.
- `ollama_health_check()`
  - Calls `GET /api/tags`.
  - Returns `true` only when Ollama is enabled and reachable.

### Runtime Integration
- `backend/services/relapse_analyzer.py`
  - Provider chain: Ollama -> Gemini -> deterministic heuristic.
  - Uses `ollama_generate_json` with `RELAPSE_ANALYSIS_SYSTEM_PROMPT`.
- `backend/services/voice_processor.py`
  - Transcription still uses OpenAI Whisper -> Gemini -> demo/fallback.
  - Transcript emotion analysis uses Ollama -> Gemini -> heuristic.
- `backend/services/crisis_responder.py`
  - Provider chain: Ollama -> Gemini -> heuristic response.
  - Uses `ollama_generate_text`.
- `backend/services/journal_reflector.py`
  - Provider chain: Ollama -> Gemini -> heuristic reflection.
  - Uses `ollama_generate_text`.

### Operational Notes
- For the best local demo, run Ollama separately before starting FastAPI:
```bash
ollama serve
ollama pull qwen2.5
```
- Backend still works if Ollama is unavailable because each service falls through to Gemini or deterministic fallbacks.
- `OLLAMA_ENABLED=false` disables the local provider cleanly.
- Keep prompts compact and explicit because Qwen 2.5 through Ollama is the first model to receive most prompt templates.
- Structured endpoints must continue to request strict JSON and validate model output before returning API responses.

---

## NON-DEMO OUTPUT CONFIGURATION UPDATE - 2026-05-13

### What Changed
- Added local backend environment file:
```text
backend/.env
```
- Added local frontend environment file:
```text
frontend/.env
```
- Set backend demo mode off:
```env
DEMO_MODE=false
```
- Set frontend API base URL:
```env
VITE_API_BASE_URL=http://localhost:8000
```
- Updated `frontend/src/pages/VoiceAnalysisPage.tsx` so it no longer sends a generated demo WAV file when no audio is selected.
- Voice analysis now requires the user to upload a real audio file before calling `/api/analyze-voice`.

### Required For Full AI Outputs
- Paste real provider keys into `backend/.env`:
```env
GEMINI_API_KEY=your_real_gemini_key
OPENAI_API_KEY=your_real_openai_key
```
- `GEMINI_API_KEY` enables full Gemini-powered journal, crisis, reflection, and deeper voice emotion analysis.
- `OPENAI_API_KEY` enables real Whisper transcription for uploaded voice audio.
- Without these keys, backend still returns safe deterministic fallbacks, but output will not feel fully AI-powered.

### Validation
- Frontend TypeScript validation passed after the change:
```bash
cd frontend
npm run lint
```
