from fastapi import APIRouter, HTTPException, status

from app.models.schemas import FailureSimulationResponse, RecoveryResponse
from app.services.recovery_service import NoBackupAvailableError, recovery_service
from app.services.storage_service import (
    PrimaryAlreadyFailedError,
    StorageConnectionError,
    storage_service,
)

router = APIRouter(prefix="/api/disaster", tags=["Disaster Recovery"])


@router.post("/simulate-failure", response_model=FailureSimulationResponse)
def simulate_failure():
    """Simulate primary storage failure without touching host files."""
    try:
        return storage_service.simulate_failure()
    except PrimaryAlreadyFailedError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("/restore", response_model=RecoveryResponse)
def restore_from_backup():
    """Restore primary S3 storage from the latest backup snapshot."""
    try:
        return recovery_service.restore_from_backup()
    except NoBackupAvailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("/reset")
def reset_demo():
    """Reset both S3 buckets and runtime metrics to a clean state."""
    try:
        storage_service.reset_all()
        return {"status": "reset", "message": "Primary and backup buckets cleared."}
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to reset storage: {exc}",
        ) from exc
