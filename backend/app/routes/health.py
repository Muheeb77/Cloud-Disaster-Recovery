from fastapi import APIRouter

from app.core.config import settings
from app.services.s3_client import check_floci_health
from app.services.storage_service import storage_service

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
def health_check():
    """Return Floci S3 connectivity and bucket availability status."""
    floci_ok, floci_version = check_floci_health()
    if floci_ok:
        try:
            storage_service.ensure_buckets()
        except Exception:
            pass
    return {
        "status": "ok" if floci_ok else "degraded",
        "floci_connected": floci_ok,
        "floci_version": floci_version,
        "endpoint_url": settings.S3_ENDPOINT_URL,
        "primary_bucket": settings.PRIMARY_BUCKET,
        "backup_bucket": settings.BACKUP_BUCKET,
        "primary_available": storage_service.primary_available,
    }
