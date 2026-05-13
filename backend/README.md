# NashaShield AI Backend

A FastAPI backend for early drug-risk signal detection and prevention support using
rule-based safety logic, optional AI classification, voice transcript analysis, and
safe empathetic responses.

---

## Features

- Text risk analysis
- Voice transcript analysis
- Rule-based safety engine
- Hugging Face zero-shot classifier (facebook/bart-large-mnli)
- Voice behaviour signal analysis
- Template-based empathetic response
- Safe language filter (no diagnostic language ever returned)
- Optional Twilio crisis SMS alert
- Demo cases API
- Dashboard stats API (privacy-safe — no user text stored)
- Edge-case safe validation
- Hinglish support

---

## Setup

### 1. Create virtual environment

```bash
python -m venv venv
```

### 2. Activate

**Windows:**
```bash
venv\Scripts\activate
```

**Mac / Linux:**
```bash
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Create `.env` file

```env
HUGGINGFACE_API_TOKEN=your_token_here
ENABLE_SMS_ALERTS=false
```

### 5. Run the backend

```bash
uvicorn main:app --reload
```

### 6. Open Swagger UI

```
http://127.0.0.1:8000/docs
```

---

## API Endpoints

| Method | Endpoint          | Description                          |
|--------|-------------------|--------------------------------------|
| GET    | /health           | Health check                         |
| POST   | /analyze-risk     | Analyze typed text for risk signals  |
| POST   | /analyze-voice    | Analyze voice transcript + features  |
| GET    | /demo-cases       | Ready-made demo examples             |
| GET    | /dashboard-stats  | Aggregate risk stats (no user data)  |

---

## Quick Test

### POST /analyze-risk

```json
{
  "text": "My friends are forcing me to try weed at a party."
}
```

### POST /analyze-voice

```json
{
  "transcript": "Please help my friend took many pills and is not responding",
  "voice_features": {
    "speaking_rate": "fast",
    "pause_count": 5,
    "volume_level": "high",
    "repeated_words": ["please", "help"]
  }
}
```

---

## Project Structure

```
backend/
├── main.py               FastAPI app, routes
├── risk_engine.py        Rule-based + AI risk analysis
├── ai_service.py         Hugging Face integration
├── voice_engine.py       Voice behaviour scoring
├── empathy_service.py    Template-based empathetic responses
├── safety_filter.py      Safe language filter
├── alert_service.py      Optional Twilio SMS alert
├── models.py             Pydantic request/response models
├── demo_cases.py         Demo case list
├── requirements.txt
├── .env.example
├── README.md
├── test_cases.md
└── data/
    └── nashashield_demo.csv
```

---

## Privacy Note

> This MVP does not store personal data permanently. Analyzed results are kept only
> as summary statistics in memory during server runtime.

## Safety Note

> NashaShield AI is not a diagnosis tool. It detects possible risk signals and
> emergency patterns for prevention support only. It never diagnoses addiction,
> depression, intoxication, or any medical condition.

---

## Environment Variables

| Variable               | Required | Default | Description                    |
|------------------------|----------|---------|--------------------------------|
| HUGGINGFACE_API_TOKEN  | No       | —       | HF token for AI classification |
| ENABLE_SMS_ALERTS      | No       | false   | Enable Twilio SMS alerts       |
| TWILIO_ACCOUNT_SID     | No       | —       | Twilio account SID             |
| TWILIO_AUTH_TOKEN      | No       | —       | Twilio auth token              |
| TWILIO_PHONE_NUMBER    | No       | —       | Twilio sender number           |
| CRISIS_CONTACT_PHONE   | No       | —       | Recipient number for alerts    |

---

## Tech Stack

- Python 3.10+
- FastAPI
- Uvicorn
- Pydantic v2
- Requests
- Python-dotenv
- Hugging Face Inference API (facebook/bart-large-mnli)
- Twilio (optional)
