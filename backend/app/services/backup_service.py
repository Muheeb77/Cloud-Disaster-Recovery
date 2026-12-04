from datetime import datetime, timezone
import time
from typing import List, Optional, Set
import uuid

from botocore.exceptions import BotoCoreError, ClientError

from app.core.config import settings
from app.models.schemas import BackupEntry, BackupListResponse
from app.services.s3_client import (
    clear_bucket_prefix,
    ensure_bucket,
    get_json_object,
    get_s3_client,
    list_all_keys,
    put_json_object,
)
from app.services.storage_service import (
    PrimaryStorageUnavailableError,
    StorageConnectionError,
    storage_service,
)


class BackupOverwriteConfirmationRequired(Exception):
    """Raised when an active backup exists and confirm_overwrite is False."""


class BackupService:
    """Manages point-in-time backups from Primary S3 to Backup S3."""

    HISTORY_KEY = "_metadata/backups.json"
    LATEST_PREFIX = "latest/records/"

    def _load_history(self) -> List[BackupEntry]:
        try:
            client = get_s3_client()
            ensure_bucket(client, settings.BACKUP_BUCKET)
            keys = list_all_keys(client, settings.BACKUP_BUCKET, prefix=self.HISTORY_KEY)
            if self.HISTORY_KEY not in keys:
                return []
            raw = get_json_object(client, settings.BACKUP_BUCKET, self.HISTORY_KEY)
            return [BackupEntry(**item) for item in raw]
        except (BotoCoreError, ClientError) as exc:
            raise StorageConnectionError(f"Floci S3 error reading backup history: {exc}") from exc

    def _save_history(self, history: List[BackupEntry]) -> None:
        client = get_s3_client()
        put_json_object(
            client,
            settings.BACKUP_BUCKET,
            self.HISTORY_KEY,
            [item.model_dump() for item in history],
        )

    def get_backups(self) -> BackupListResponse:
        history = self._load_history()
        return BackupListResponse(
            has_backup=len(history) > 0,
            latest_backup=history[0] if history else None,
            history=history,
            backup_bucket=settings.BACKUP_BUCKET,
        )

    def get_latest_backed_up_ids(self) -> Set[str]:
        history = self._load_history()
        if not history:
            return set()
        return set(history[0].record_ids)

    def create_backup(
        self, confirm_overwrite: bool = False, label: Optional[str] = None
    ) -> BackupEntry:
        with storage_service._lock:
            if not storage_service.primary_available:
                storage_service.log_operation(
                    "TAKE_BACKUP",
                    "REJECTED",
                    "Backup rejected: primary storage is unavailable.",
                )
                raise PrimaryStorageUnavailableError(
                    "Cannot create backup while primary storage is unavailable."
                )

            existing_history = self._load_history()
            if existing_history and not confirm_overwrite:
                raise BackupOverwriteConfirmationRequired(
                    "An active backup already exists in backup storage. "
                    "Set confirm_overwrite=true to update the active restore point."
                )

            start = time.perf_counter()
            try:
                client = get_s3_client()
                ensure_bucket(client, settings.PRIMARY_BUCKET)
                ensure_bucket(client, settings.BACKUP_BUCKET)

                records = storage_service._read_primary_records_unlocked()
                backup_id = f"BKP-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}-{uuid.uuid4().hex[:4].upper()}"
                snapshot_prefix = f"snapshots/{backup_id}/records/"

                # Replace the active restore point only after confirmation
                clear_bucket_prefix(client, settings.BACKUP_BUCKET, prefix=self.LATEST_PREFIX)

                record_ids: List[str] = []
                for rec in records:
                    payload = rec.model_dump()
                    payload["backed_up"] = True
                    put_json_object(
                        client,
                        settings.BACKUP_BUCKET,
                        f"{snapshot_prefix}{rec.id}.json",
                        payload,
                    )
                    put_json_object(
                        client,
                        settings.BACKUP_BUCKET,
                        f"{self.LATEST_PREFIX}{rec.id}.json",
                        payload,
                    )
                    record_ids.append(rec.id)

                duration_ms = round((time.perf_counter() - start) * 1000, 2)
                entry = BackupEntry(
                    backup_id=backup_id,
                    timestamp=datetime.now(timezone.utc).isoformat(),
                    record_count=len(record_ids),
                    record_ids=record_ids,
                    label=label or f"Snapshot ({len(record_ids)} records)",
                    bucket_name=settings.BACKUP_BUCKET,
                    status="COMPLETED",
                    duration_ms=duration_ms,
                )

                updated_history = [entry] + existing_history
                self._save_history(updated_history[:25])

                storage_service.log_operation(
                    "TAKE_BACKUP",
                    "SUCCESS",
                    f"Backup {backup_id} copied {len(record_ids)} records to {settings.BACKUP_BUCKET} in {duration_ms} ms.",
                )
                return entry
            except (BotoCoreError, ClientError) as exc:
                raise StorageConnectionError(f"Floci S3 error during backup: {exc}") from exc


backup_service = BackupService()
