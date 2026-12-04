from fastapi import APIRouter

from app.models.schemas import RecoveryMetricsResponse
from app.services.recovery_service import recovery_service

router = APIRouter(prefix="/api/metrics", tags=["Metrics"])


@router.get("", response_model=RecoveryMetricsResponse)
def get_recovery_metrics():
    """Return real-time storage statuses, RTO/RPO metrics, and recovery analytics."""
    return recovery_service.get_metrics()
