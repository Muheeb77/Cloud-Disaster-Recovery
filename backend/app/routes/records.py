from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.models.schemas import (
    BusinessRecord,
    RecordCreate,
    RecordListResponse,
    SyntheticBatchRequest,
)
from app.services.backup_service import backup_service
from app.services.storage_service import (
    PrimaryStorageUnavailableError,
    StorageConnectionError,
    storage_service,
)

router = APIRouter(prefix="/api/records", tags=["Records"])


@router.get("", response_model=RecordListResponse)
def list_records():
    """Fetch all records from primary S3 storage."""
    try:
        backed_up_ids = backup_service.get_latest_backed_up_ids()
        records = storage_service.list_records(backed_up_ids=backed_up_ids)
        return RecordListResponse(
            records=records,
            total_count=len(records),
            primary_available=True,
            bucket=settings.PRIMARY_BUCKET,
        )
    except PrimaryStorageUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("", response_model=BusinessRecord, status_code=status.HTTP_201_CREATED)
def create_record(payload: RecordCreate):
    """Create a new synthetic business record in primary S3 storage."""
    try:
        return storage_service.create_record(payload)
    except PrimaryStorageUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


@router.post("/synthetic", response_model=RecordListResponse, status_code=status.HTTP_201_CREATED)
def generate_synthetic_records(payload: SyntheticBatchRequest):
    """Generate a batch of synthetic business records in primary S3 storage."""
    try:
        created = storage_service.generate_synthetic_records(payload.count)
        return RecordListResponse(
            records=created,
            total_count=len(created),
            primary_available=True,
            bucket=settings.PRIMARY_BUCKET,
        )
    except PrimaryStorageUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except StorageConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
