from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routes import backup, disaster, health, metrics, records
from app.services.storage_service import storage_service


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        storage_service.ensure_buckets()
    except Exception:
        # Allow app startup even if Floci is temporarily offline; /api/health reports status.
        pass
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Cloud Disaster Recovery prototype using Floci local S3 buckets and Boto3.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(records.router)
app.include_router(backup.router)
app.include_router(disaster.router)
app.include_router(metrics.router)


@app.get("/")
def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "health": "/api/health",
    }
