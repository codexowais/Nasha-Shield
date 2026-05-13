"""
VoiceAnchor — FastAPI Backend
Main application entry point.
"""
import sys
import os
import logging

# Add project root to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.routes.health import router as health_router
from backend.routes.relapse import router as relapse_router
from backend.routes.voice import router as voice_router
from backend.config.settings import FRONTEND_URL, HOST, PORT, DEBUG

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s"
)
logger = logging.getLogger("voiceanchor")

# Create FastAPI app
app = FastAPI(
    title="VoiceAnchor API",
    description="AI-powered addiction relapse prevention and emotional crisis intervention",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(health_router)
app.include_router(relapse_router)
app.include_router(voice_router)


@app.on_event("startup")
async def startup():
    logger.info("🎯 VoiceAnchor API starting...")
    logger.info(f"📡 CORS allowed origins: {FRONTEND_URL}")
    logger.info(f"📖 API docs available at /docs")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=DEBUG)
