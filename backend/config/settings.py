"""
VoiceAnchor — Configuration Settings
"""
import os
from dotenv import load_dotenv

load_dotenv()

# API Keys
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")

# Server
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))
DEBUG = os.getenv("DEBUG", "true").lower() == "true"

# CORS
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

# Demo controls
DEMO_MODE = os.getenv("DEMO_MODE", "false").lower() == "true"
DEMO_TRANSCRIPT = os.getenv(
    "DEMO_TRANSCRIPT",
    "I have been feeling overwhelmed tonight, and the craving is stronger than usual. "
    "I do not want to relapse, so I am trying to slow down and ask for support."
)

# Audio
MAX_AUDIO_SIZE_MB = 25
ALLOWED_AUDIO_TYPES = [".mp3", ".wav", ".m4a", ".webm", ".ogg"]
TEMP_AUDIO_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "temp_audio")

# Ensure temp dir exists
os.makedirs(TEMP_AUDIO_DIR, exist_ok=True)
