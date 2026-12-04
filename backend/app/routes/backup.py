from fastapi import APIRouter, HTTPException, status

from app.models.schemas import BackupEntry, BackupListResponse, BackupRequest
from app.services.backup_service import (
    BackupOverwriteConfirmationRequired,
    backup_service,
)
from app.services.storage_service import (
    PrimaryStorageUnavailableError,
    StorageConnectionError,
)

router = APIRouter(prefix="/api/backups", tags=["Backups"])


@router.get("", response_model=BackupListResponse)
def get_backups():
    """Return latest backup status and full backup snapshot history."""
    try:
        return backup_service.get_backups()
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("", response_model=BackupEntry, status_code=status.HTTP_201_CREATED)
def take_backup(payload: BackupRequest):
    """Copy all primary S3 records to backup S3 storage."""
    try:
        return backup_service.create_backup(
            confirm_overwrite=payload.confirm_overwrite,
            label=payload.label,
        )
    except PrimaryStorageUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except BackupOverwriteConfirmationRequired as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
