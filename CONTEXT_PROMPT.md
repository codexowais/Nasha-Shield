# 🧠 VoiceAnchor — Full Project Context Prompt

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
The entire backend is complete and functional. It lives in `backend/` and includes:

#### File Structure:
```
backend/
├── main.py                    # FastAPI app entry point (port 8000, CORS configured for localhost:3000)
├── requirements.txt           # Dependencies: fastapi, uvicorn, pydantic, google-generativeai, openai, python-dotenv, etc.
├── config/
│   ├── __init__.py
│   └── settings.py            # Env vars: GEMINI_API_KEY, OPENAI_API_KEY, HOST, PORT, FRONTEND_URL, audio config
├── schemas/
│   ├── __init__.py
│   ├── relapse.py             # RelapseAnalysisRequest, RelapseAnalysisResponse, ErrorResponse (Pydantic models)
│   └── voice.py               # EmotionScores, VoiceAnalysisResponse (Pydantic models)
├── routes/
│   ├── __init__.py
│   ├── health.py              # GET /health
│   ├── relapse.py             # POST /api/analyze-relapse
│   └── voice.py               # POST /api/analyze-voice (multipart file upload)
├── services/
│   ├── __init__.py
│   ├── relapse_analyzer.py    # Gemini AI + heuristic fallback relapse analysis
│   └── voice_processor.py     # OpenAI Whisper / Gemini transcription + heuristic emotion scoring
├── prompts/
│   ├── __init__.py
│   └── templates.py           # RELAPSE_ANALYSIS_SYSTEM_PROMPT, RELAPSE_ANALYSIS_USER_PROMPT, EMOTION_ANALYSIS_PROMPT
└── utils/
    ├── __init__.py
    └── fallbacks.py           # Deterministic fallback responses (never crash the frontend)
```

#### API Contracts (IMMUTABLE — do NOT change these schemas):

**`GET /health`**
```json
{ "status": "ok", "service": "voiceanchor-api", "version": "1.0.0" }
```

**`POST /api/analyze-relapse`**
Request:
```json
{
  "journal_text": "string (required, min 1 char)",
  "stress_level": "int 0-10 (default 5)",
  "sleep_hours": "float 0-24 (default 7)",
  "craving_level": "int 0-10 (default 3)"
}
```
Response:
```json
{
  "risk_level": "low | medium | high",
  "risk_score": 0-100,
  "emotion_detected": ["anxiety", "hopelessness", ...],
  "summary": "Compassionate 2-3 sentence assessment",
  "recommended_actions": ["action1", "action2", ...],
  "needs_escalation": false
}
```

**`POST /api/analyze-voice`**
Request: `multipart/form-data` with `file` field (accepts .mp3, .wav, .m4a, .webm, .ogg, max 25MB)
Response:
```json
{
  "transcript": "transcribed text",
  "stress_score": 0-100,
  "emotion_scores": {
    "sadness": 0-1,
    "anxiety": 0-1,
    "anger": 0-1,
    "fear": 0-1,
    "calmness": 0-1
  },
  "voice_risk_level": "low | medium | high",
  "confidence": 0-1
}
```

#### Backend Intelligence Details:
- **Relapse Analyzer:** Tries Gemini API first (gemini-1.5-flash, temperature 0.3). If that fails, falls back to a keyword-based heuristic that scores risk using weighted stress (3.5x) + craving (4.5x) + sleep penalty. Detects 11 emotion categories via keyword matching. Checks for danger keywords for escalation.
- **Voice Processor:** Tries OpenAI Whisper first, then Gemini for transcription. Emotion analysis is keyword-based from the transcript. Calculates stress score from weighted emotion scores. Confidence is based on transcript word count. Temp files are cleaned up.
- **Fallbacks:** Every endpoint has a hardcoded fallback response. The frontend will NEVER receive a crash or malformed response.
- **Error format:** `{ "error": true, "message": "Processing failed" }`
- **Run command:** `python -m uvicorn backend.main:app --reload` from project root, or `python backend/main.py`

### ✅ Frontend (Next.js) — SCAFFOLDED ONLY
A Next.js project has been initialized in `frontend/` with:
- Next.js 16.2.6 (App Router)
- React 19.2.4
- TypeScript
- Tailwind CSS v4
- ESLint configured
- Default boilerplate pages (NOT customized yet)

```
frontend/
├── app/
│   ├── layout.tsx      # Default Next.js layout
│   ├── page.tsx        # Default boilerplate landing page
│   ├── globals.css     # Default Tailwind globals
│   └── favicon.ico
├── public/
├── package.json
├── tsconfig.json
├── next.config.ts
├── postcss.config.mjs
├── eslint.config.mjs
└── node_modules/
```

**Frontend dependencies NOT yet installed:** framer-motion, recharts, shadcn/ui, lucide-react, clsx, tailwind-merge

### ✅ Environment Configuration
`.env.example` exists at project root with:
```
GEMINI_API_KEY=
OPENAI_API_KEY=
HOST=0.0.0.0
PORT=8000
DEBUG=true
FRONTEND_URL=http://localhost:3000
```

---

## 🚧 WHAT STILL NEEDS TO BE BUILT

### Frontend — EVERYTHING (this is the main remaining work)

#### 1️⃣ Install remaining dependencies:
```bash
cd frontend
npm install framer-motion recharts lucide-react clsx tailwind-merge
npx shadcn@latest init  # Configure shadcn/ui
```

#### 2️⃣ Build these 5 pages:

**Landing Page (`app/page.tsx`)**
- Cinematic AI healthcare hero section with animated emotional waveform background
- Smooth Framer Motion transitions and startup-style branding
- Emotionally persuasive messaging about addiction recovery AI
- CTA buttons, AI demo preview section, recovery statistics
- Futuristic dark healthcare aesthetic

**Dashboard Page (`app/dashboard/page.tsx`)**
- Relapse risk overview with dynamic risk meter
- Emotional health summary cards
- Stress trend graphs + mood heatmaps (Recharts)
- AI-generated recommendations display
- Emotional waveform visualizations
- Crisis escalation banners
- Recovery insights

**Crisis Interaction Page (`app/crisis/page.tsx`)**
- Emotionally intelligent AI conversation flow
- Live emotional analysis indicators
- Crisis severity UI with escalation prompts
- Calming immersive layout
- Believable AI interaction states (typing indicators, etc.)

**Voice Analysis Page (`app/voice/page.tsx`)**
- Audio upload UI (drag & drop + file picker)
- Microphone recording support (MediaRecorder API)
- Waveform visualization
- Transcript display after analysis
- Emotional scoring charts (radar/bar charts with Recharts)
- Stress visualization meters
- AI interpretation cards
- Calls `POST /api/analyze-voice` on backend

**Journal Submission Page (`app/journal/page.tsx`)**
- Emotional journaling interface (textarea with mood tagging)
- Sliders for stress_level, sleep_hours, craving_level
- AI-generated reflections display after submission
- Sentiment summaries and recovery tracking insights
- Calls `POST /api/analyze-relapse` on backend

#### 3️⃣ Build these shared components:
```
components/
├── ui/                        # shadcn/ui base components
├── shared/
│   ├── Navbar.tsx             # Navigation between pages
│   ├── WaveformVisualizer.tsx # Animated audio waveform (canvas/SVG)
│   ├── RiskMeter.tsx          # Dynamic circular/gauge risk indicator
│   ├── EmotionRadar.tsx       # Radar chart for emotion scores
│   ├── StressTrendGraph.tsx   # Line chart for stress over time
│   ├── MoodHeatmap.tsx        # Calendar/grid heatmap
│   ├── CrisisAlertBanner.tsx  # Red pulsing alert for escalation
│   ├── AIResponseCard.tsx     # Styled card for AI recommendations
│   ├── VoiceRecorderUI.tsx    # Mic recording with visual feedback
│   └── LoadingStates.tsx      # Animated skeleton/pulse loaders
├── landing/                   # Landing page specific sections
├── dashboard/                 # Dashboard widgets
├── crisis/                    # Crisis interaction components
├── voice/                     # Voice analysis components
└── journal/                   # Journal page components
```

#### 4️⃣ Build API client:
```
lib/
├── api.ts                     # Fetch wrapper for backend calls (http://localhost:8000)
└── utils.ts                   # Utility functions (cn, formatters, etc.)

hooks/
├── useVoiceRecorder.ts        # MediaRecorder hook for mic recording
└── useApi.ts                  # Custom hook for API calls with loading/error states
```

---

## 🎨 DESIGN REQUIREMENTS

### Visual Identity:
- **Theme:** Dark mode, futuristic healthcare AI
- **Colors:** Deep navy/slate backgrounds, calming teal/cyan accents, warm amber for warnings, red for crisis
- **Typography:** Inter or Outfit from Google Fonts
- **Effects:** Glassmorphism cards, subtle gradients, glow effects, smooth transitions
- **Animations:** Framer Motion for page transitions, micro-interactions, staggered reveals

### Emotional Design Principles:
- The UI should feel **calming** and **safe** — not clinical
- AI responses should feel **warm and human**, not robotic
- Crisis states should feel **urgent but not panic-inducing**
- Data visualizations should feel **alive** with subtle animations
- The overall experience should make judges think: "This AI genuinely understands emotional distress"

---

## 🛡️ CRITICAL RULES

### NEVER:
- Break the API response schemas (they are immutable contracts)
- Build realtime/websocket systems
- Train custom ML models
- Create overly complex infrastructure
- Let the frontend crash on API errors
- Provide clinical diagnosis claims in any AI text
- Give harmful or triggering advice

### ALWAYS:
- Return valid JSON from all endpoints
- Wrap all API calls in try/catch with graceful fallbacks
- Use deterministic outputs
- Keep the demo stable and reliable
- Prioritize emotional impact and visual polish
- Show loading states during API calls
- Handle edge cases (empty responses, network errors)

---

## 🏃 HOW TO RUN

### Backend:
```bash
cd "Nasha Shield Ai"
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload
# Runs on http://localhost:8000
# API docs at http://localhost:8000/docs
```

### Frontend:
```bash
cd "Nasha Shield Ai/frontend"
npm install
npm run dev
# Runs on http://localhost:3000
```

### Environment:
Copy `.env.example` to `.env` at project root and fill in API keys. Backend works without keys (uses heuristic fallbacks).

---

## 📋 PRIORITY ORDER FOR REMAINING WORK

### PHASE 1 (Critical — build first):
1. Install frontend dependencies (framer-motion, recharts, shadcn/ui, lucide-react)
2. Create global layout with Navbar, dark theme, Google Font
3. Build Landing Page (cinematic hero, waveform animation, CTAs)
4. Build Journal Page (form → API call → display results)
5. Build Dashboard Page (charts, risk meter, summary cards)

### PHASE 2 (Important):
6. Build Voice Analysis Page (upload + recording + results display)
7. Build Crisis Interaction Page (chat-style AI conversation)
8. Add shared components (WaveformVisualizer, RiskMeter, etc.)

### PHASE 3 (Polish):
9. Advanced Framer Motion animations (page transitions, staggered lists)
10. Enhanced chart animations
11. Demo data seeding for impressive presentations
12. Error boundaries and loading skeletons

### IF RUNNING OUT OF TIME — CUT FIRST:
- Microphone recording (keep file upload only)
- Mood heatmap (keep simpler charts)
- Advanced page transitions
- Crisis page (keep other 4 pages polished)

### NEVER CUT:
- Dashboard with risk visualization
- Journal submission with AI analysis
- Landing page visual impact
- Voice upload with transcript display
- Clean, stable API integration
- Dark mode aesthetic

---

## 🏆 DEMO FLOW (for hackathon presentation)

1. **Open Landing Page** → cinematic first impression, waveform animation, "AI that understands recovery"
2. **Navigate to Journal** → type a journal entry, set stress/craving sliders, submit → watch AI analyze emotions
3. **Navigate to Dashboard** → show risk score, emotion charts, AI recommendations, trend graphs
4. **Navigate to Voice** → upload a pre-recorded audio clip → see transcript + emotion scores + stress meter
5. **Trigger Crisis** → show high-risk scenario → escalation banner appears with helpline numbers

**Key judge impression:** "This is a futuristic AI healthcare platform capable of emotionally understanding addiction recovery struggles in real time."

---

## 🔧 TECH STACK SUMMARY

| Layer | Technology |
|-------|-----------|
| Frontend Framework | Next.js 16 (App Router) |
| Styling | Tailwind CSS v4 |
| UI Components | shadcn/ui |
| Animations | Framer Motion |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Python FastAPI |
| Validation | Pydantic v2 |
| AI Provider | Google Gemini API (gemini-1.5-flash) |
| Transcription | OpenAI Whisper / Gemini |
| Environment | python-dotenv |

---

## 📂 FULL PROJECT PATH
```
C:\Users\owais\Documents\Nasha Shield Ai\
```

This is the complete context. The backend is finished and functional. The frontend needs to be built from the scaffolded Next.js project. Focus on making it visually stunning, emotionally powerful, and demo-ready.
