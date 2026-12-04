from datetime import datetime, timezone
import time
from typing import List
import uuid

from botocore.exceptions import BotoCoreError, ClientError

from app.core.config import settings
from app.models.schemas import (
    AnalyticsChartPoint,
    BusinessRecord,
    MissingRecordInfo,
    RecoveryEvent,
    RecoveryMetricsResponse,
    RecoveryObjectivesComparison,
    RecoveryResponse,
)
from app.services.backup_service import backup_service
from app.services.s3_client import (
    check_floci_health,
    clear_bucket_prefix,
    ensure_bucket,
    get_json_object,
    get_s3_client,
    list_all_keys,
    put_json_object,
)
from app.services.storage_service import StorageConnectionError, storage_service


class NoBackupAvailableError(Exception):
    """Raised when restore is requested without any backup snapshot."""


class RecoveryService:
    """Handles disaster recovery from Backup S3 to Primary S3 and calculates RTO/RPO metrics."""

    def restore_from_backup(self) -> RecoveryResponse:
        with storage_service._lock:
            backups = backup_service.get_backups()
            if not backups.has_backup or not backups.latest_backup:
                storage_service.log_operation(
                    "RESTORE_BACKUP",
                    "FAILED",
                    "Restore failed: no backup snapshot available in backup storage.",
                )
                raise NoBackupAvailableError(
                    "No backup available in backup storage. Take a backup first."
                )

            latest_backup = backups.latest_backup
            start = time.perf_counter()

            try:
                client = get_s3_client()
                ensure_bucket(client, settings.PRIMARY_BUCKET)
                ensure_bucket(client, settings.BACKUP_BUCKET)

                backup_keys = list_all_keys(
                    client, settings.BACKUP_BUCKET, prefix=backup_service.LATEST_PREFIX
                )
                backup_record_keys = [k for k in backup_keys if k.endswith(".json")]

                # Reset primary bucket prefix and restore all backup records
                clear_bucket_prefix(
                    client, settings.PRIMARY_BUCKET, prefix=storage_service.RECORD_PREFIX
                )

                restored_records: List[BusinessRecord] = []
                for b_key in backup_record_keys:
                    data = get_json_object(client, settings.BACKUP_BUCKET, b_key)
                    rec = BusinessRecord(**data)
                    rec.backed_up = True
                    put_json_object(
                        client,
                        settings.PRIMARY_BUCKET,
                        f"{storage_service.RECORD_PREFIX}{rec.id}.json",
                        rec.model_dump(),
                    )
                    restored_records.append(rec)

                duration_ms = round((time.perf_counter() - start) * 1000, 2)
                duration_s = round(duration_ms / 1000.0, 4)

                storage_service.primary_available = True
                restored_at = datetime.now(timezone.utc).isoformat()

                restored_ids = {r.id for r in restored_records}
                pre_failure = storage_service.pre_failure_records
                if pre_failure:
                    total_before = len(pre_failure)
                    missing_records = [r for r in pre_failure if r.id not in restored_ids]
                else:
                    total_before = len(restored_records)
                    missing_records = []

                backed_up_ids = set(latest_backup.record_ids)
                created_after_backup = len(
                    [r for r in pre_failure if r.id not in backed_up_ids]
                ) if pre_failure else 0

                missing_details = [
                    MissingRecordInfo(
                        id=r.id,
                        customer_name=r.customer_name,
                        service_tier=r.service_tier,
                        transaction_amount=r.transaction_amount,
                        created_at=r.created_at,
                    )
                    for r in missing_records
                ]

                rto_met = duration_s <= settings.CONFIGURED_RTO_SECONDS

                response = RecoveryResponse(
                    status="RECOVERED",
                    message=(
                        f"Restored {len(restored_records)} records from backup "
                        f"{latest_backup.backup_id} in {duration_ms} ms. "
                        f"Missing records: {len(missing_details)}."
                    ),
                    backup_id_used=latest_backup.backup_id,
                    backup_timestamp=latest_backup.timestamp,
                    restored_at=restored_at,
                    recovery_duration_ms=duration_ms,
                    recovery_duration_seconds=duration_s,
                    total_before_failure=total_before,
                    records_backed_up=latest_backup.record_count,
                    records_created_after_backup=created_after_backup,
                    records_recovered=len(restored_records),
                    missing_records_count=len(missing_details),
                    missing_record_ids=[m.id for m in missing_details],
                    missing_records_details=missing_details,
                    rto_met=rto_met,
                    configured_rto_seconds=settings.CONFIGURED_RTO_SECONDS,
                )

                storage_service.last_recovery_result = response
                storage_service.recovery_history.insert(
                    0,
                    RecoveryEvent(
                        event_id=f"REC-EVT-{uuid.uuid4().hex[:6].upper()}",
                        restored_at=restored_at,
                        backup_id_used=latest_backup.backup_id,
                        recovery_duration_ms=duration_ms,
                        recovery_duration_seconds=duration_s,
                        records_recovered=len(restored_records),
                        missing_records_count=len(missing_details),
                        total_before_failure=total_before,
                        rto_met=rto_met,
                    ),
                )
                storage_service.recovery_history = storage_service.recovery_history[:25]
                storage_service.log_operation(
                    "RESTORE_BACKUP",
                    "SUCCESS",
                    f"Recovered {len(restored_records)}/{total_before} records in {duration_ms} ms ({len(missing_details)} missing).",
                )
                return response
            except (BotoCoreError, ClientError) as exc:
                raise StorageConnectionError(f"Floci S3 error during restore: {exc}") from exc

    def get_metrics(self) -> RecoveryMetricsResponse:
        with storage_service._lock:
            floci_ok, floci_version = check_floci_health()
            primary_status = storage_service.get_primary_status()
            backup_status = storage_service.get_backup_status()
            backups = backup_service.get_backups()
            latest_backup = backups.latest_backup
            backed_up_ids = set(latest_backup.record_ids) if latest_backup else set()

            if storage_service.primary_available:
                try:
                    current_records = storage_service._read_primary_records_unlocked()
                except Exception:
                    current_records = []
                total_records = len(current_records)
                created_after_backup = len(
                    [r for r in current_records if r.id not in backed_up_ids]
                )
            else:
                pre_failure = storage_service.pre_failure_records
                total_records = len(pre_failure)
                created_after_backup = len(
                    [r for r in pre_failure if r.id not in backed_up_ids]
                )

            last_rec = storage_service.last_recovery_result
            if not storage_service.primary_available:
                # Failure active, recovery not yet run
                records_recovered = 0
                missing_count = max(0, total_records - len(backed_up_ids))
                missing_details = [
                    MissingRecordInfo(
                        id=r.id,
                        customer_name=r.customer_name,
                        service_tier=r.service_tier,
                        transaction_amount=r.transaction_amount,
                        created_at=r.created_at,
                    )
                    for r in storage_service.pre_failure_records
                    if r.id not in backed_up_ids
                ]
            elif last_rec is not None:
                records_recovered = last_rec.records_recovered
                missing_count = last_rec.missing_records_count
                missing_details = last_rec.missing_records_details
            else:
                records_recovered = 0
                missing_count = 0
                missing_details = []

            denominator = (
                last_rec.total_before_failure
                if (last_rec and last_rec.total_before_failure > 0)
                else total_records
            )
            data_loss_pct = (
                round((missing_count / denominator) * 100.0, 2) if denominator > 0 else 0.0
            )

            measured_rto_s = last_rec.recovery_duration_seconds if last_rec else None
            measured_rto_ms = last_rec.recovery_duration_ms if last_rec else None

            if measured_rto_s is None:
                rto_status = "NOT_MEASURED"
            elif measured_rto_s <= settings.CONFIGURED_RTO_SECONDS:
                rto_status = "WITHIN_TARGET"
            else:
                rto_status = "EXCEEDED_TARGET"

            rpo_seconds_since_backup: Optional[float] = None
            if latest_backup and storage_service.last_failure_timestamp:
                try:
                    t_bkp = datetime.fromisoformat(latest_backup.timestamp)
                    t_fail = datetime.fromisoformat(storage_service.last_failure_timestamp)
                    rpo_seconds_since_backup = round(
                        max(0.0, (t_fail - t_bkp).total_seconds()), 2
                    )
                except Exception:
                    rpo_seconds_since_backup = None

            objectives = RecoveryObjectivesComparison(
                configured_rto_seconds=settings.CONFIGURED_RTO_SECONDS,
                measured_rto_seconds=measured_rto_s,
                rto_status=rto_status,
                configured_rpo_minutes=settings.CONFIGURED_RPO_MINUTES,
                measured_rpo_missing_records=missing_count,
                measured_rpo_seconds_since_backup=rpo_seconds_since_backup,
                rto_explanation=(
                    f"Configured RTO ({settings.CONFIGURED_RTO_SECONDS}s) is the target SLA ceiling "
                    "for bringing Primary S3 back online. Measured RTO is the actual wall-clock duration "
                    "recorded during restore_from_backup()."
                ),
                rpo_explanation=(
                    f"Configured RPO ({settings.CONFIGURED_RPO_MINUTES} min) defines the maximum tolerable "
                    "age of lost data. Actual data loss reflects records written to Primary S3 after the "
                    "last backup snapshot that were not yet replicated to Backup S3."
                ),
            )

            chart_series: List[AnalyticsChartPoint] = []
            for evt in reversed(storage_service.recovery_history[:8]):
                chart_series.append(
                    AnalyticsChartPoint(
                        label=evt.restored_at[11:19],
                        primary_records=evt.total_before_failure,
                        backed_up_records=evt.records_recovered,
                        missing_records=evt.missing_records_count,
                        recovery_ms=evt.recovery_duration_ms,
                    )
                )
            if not chart_series:
                chart_series.append(
                    AnalyticsChartPoint(
                        label="Current",
                        primary_records=total_records,
                        backed_up_records=latest_backup.record_count if latest_backup else 0,
                        missing_records=missing_count,
                        recovery_ms=measured_rto_ms,
                    )
                )

            return RecoveryMetricsResponse(
                primary_storage=primary_status,
                backup_storage=backup_status,
                floci_connected=floci_ok,
                floci_version=floci_version,
                total_records=total_records,
                records_backed_up=latest_backup.record_count if latest_backup else 0,
                records_created_after_last_backup=created_after_backup,
                records_recovered=records_recovered,
                missing_records_count=missing_count,
                missing_records_details=missing_details,
                last_backup_timestamp=latest_backup.timestamp if latest_backup else None,
                last_failure_timestamp=storage_service.last_failure_timestamp,
                last_recovery_timestamp=last_rec.restored_at if last_rec else None,
                measured_rto_ms=measured_rto_ms,
                measured_rto_seconds=measured_rto_s,
                data_loss_percentage=data_loss_pct,
                objectives_comparison=objectives,
                recovery_history=storage_service.recovery_history,
                chart_series=chart_series,
                operation_log=storage_service.operation_log,
            )


recovery_service = RecoveryService()
