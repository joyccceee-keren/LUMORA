from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS
from database.db import init_db
from routes.assistant import router as assistant_router
from routes.documents import router as documents_router
from routes.health import router as health_router
from routes.media import router as media_router
from routes.preferences import router as preferences_router
from routes.tts import router as tts_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="LUMORA API",
    description="Backend API for LUMORA Inclusive Learning Content Tool",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(documents_router)
app.include_router(media_router)
app.include_router(preferences_router)
app.include_router(assistant_router)
app.include_router(tts_router)
