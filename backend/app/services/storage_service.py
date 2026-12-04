from datetime import datetime, timezone
import random
import threading
import uuid
from typing import Dict, List, Optional

from botocore.exceptions import BotoCoreError, ClientError

from app.core.config import settings
from app.models.schemas import (
    BusinessRecord,
    FailureSimulationResponse,
    RecordCreate,
    RecoveryEvent,
    RecoveryResponse,
    StorageBucketStatus,
)
from app.services.s3_client import (
    clear_bucket_prefix,
    ensure_bucket,
    get_json_object,
    get_s3_client,
    list_all_keys,
    put_json_object,
)


SYNTHETIC_CUSTOMERS = [
    ("Apex Cloud Logistics", "Enterprise", "us-east-1"),
    ("NovaMed Health Systems", "Enterprise", "us-west-2"),
    ("Vertex FinTech Labs", "Business", "eu-west-1"),
    ("Helios Energy Grid", "Enterprise", "us-east-1"),
    ("Meridian Retail Group", "Standard", "ap-south-1"),
    ("BluePeak Analytics", "Business", "us-east-2"),
    ("Stratos Aviation Cargo", "Enterprise", "eu-central-1"),
    ("Crestline BioTech", "Business", "us-west-1"),
    ("Orion Supply Chain", "Standard", "ap-southeast-1"),
    ("Zenith InsureTech", "Starter", "us-east-1"),
]


class PrimaryStorageUnavailableError(Exception):
    """Raised when normal read/write operations hit a failed primary bucket."""


class PrimaryAlreadyFailedError(Exception):
    """Raised when failure simulation is triggered while already failed."""


class StorageConnectionError(Exception):
    """Raised when Floci S3 endpoint cannot be reached."""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class StorageService:
    """Manages synthetic business records in Primary S3 and failure simulation state."""

    RECORD_PREFIX = "records/"

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.primary_available: bool = True
        self.last_failure_timestamp: Optional[str] = None
        self.pre_failure_records: List[BusinessRecord] = []
        self.last_recovery_result: Optional[RecoveryResponse] = None
        self.recovery_history: List[RecoveryEvent] = []
        self.operation_log: List[Dict[str, str]] = []
        self._seq_counter: int = 1000

    def log_operation(self, action: str, status: str, details: str) -> None:
        with self._lock:
            self.operation_log.insert(
                0,
                {
                    "timestamp": utc_now_iso(),
                    "action": action,
                    "status": status,
                    "details": details,
                },
            )
            self.operation_log = self.operation_log[:50]

    def ensure_buckets(self) -> None:
        try:
            client = get_s3_client()
            ensure_bucket(client, settings.PRIMARY_BUCKET)
            ensure_bucket(client, settings.BACKUP_BUCKET)
        except (BotoCoreError, ClientError, Exception) as exc:
            raise StorageConnectionError(f"Unable to connect to Floci S3: {exc}") from exc

    def _next_record_id(self) -> str:
        self._seq_counter += 1
        suffix = uuid.uuid4().hex[:4].upper()
        return f"REC-{self._seq_counter}-{suffix}"

    def _read_primary_records_unlocked(self) -> List[BusinessRecord]:
        client = get_s3_client()
        ensure_bucket(client, settings.PRIMARY_BUCKET)
        keys = list_all_keys(client, settings.PRIMARY_BUCKET, prefix=self.RECORD_PREFIX)
        records: List[BusinessRecord] = []
        for key in keys:
            if not key.endswith(".json"):
                continue
            data = get_json_object(client, settings.PRIMARY_BUCKET, key)
            records.append(BusinessRecord(**data))
        records.sort(key=lambda r: r.created_at, reverse=True)
        return records

    def list_records(self, backed_up_ids: Optional[set] = None) -> List[BusinessRecord]:
        with self._lock:
            if not self.primary_available:
                raise PrimaryStorageUnavailableError(
                    "Primary storage is currently unavailable due to simulated failure."
                )
            try:
                records = self._read_primary_records_unlocked()
            except (BotoCoreError, ClientError) as exc:
                raise StorageConnectionError(f"Floci S3 error: {exc}") from exc

            if backed_up_ids is not None:
                for rec in records:
                    rec.backed_up = rec.id in backed_up_ids
            return records

    def create_record(self, payload: RecordCreate) -> BusinessRecord:
        with self._lock:
            if not self.primary_available:
                self.log_operation(
                    "CREATE_RECORD",
                    "REJECTED",
                    f"Write rejected for {payload.customer_name}: primary storage failed.",
                )
                raise PrimaryStorageUnavailableError(
                    "Write rejected: Primary S3 storage is unavailable."
                )
            try:
                client = get_s3_client()
                ensure_bucket(client, settings.PRIMARY_BUCKET)
                record = BusinessRecord(
                    id=self._next_record_id(),
                    customer_name=payload.customer_name,
                    service_tier=payload.service_tier,
                    transaction_amount=round(payload.transaction_amount, 2),
                    region=payload.region,
                    status=payload.status,
                    notes=payload.notes,
                    created_at=utc_now_iso(),
                    backed_up=False,
                )
                key = f"{self.RECORD_PREFIX}{record.id}.json"
                put_json_object(client, settings.PRIMARY_BUCKET, key, record.model_dump())
                self.log_operation(
                    "CREATE_RECORD",
                    "SUCCESS",
                    f"Stored record {record.id} ({record.customer_name}) in {settings.PRIMARY_BUCKET}.",
                )
                return record
            except (BotoCoreError, ClientError) as exc:
                raise StorageConnectionError(f"Floci S3 error: {exc}") from exc

    def generate_synthetic_records(self, count: int) -> List[BusinessRecord]:
        created: List[BusinessRecord] = []
        statuses = ["ACTIVE", "COMPLETED", "PENDING"]
        for i in range(count):
            customer, tier, region = SYNTHETIC_CUSTOMERS[
                (self._seq_counter + i) % len(SYNTHETIC_CUSTOMERS)
            ]
            amount = round(random.uniform(250.0, 24500.0), 2)
            payload = RecordCreate(
                customer_name=customer,
                service_tier=tier,
                transaction_amount=amount,
                region=region,
                status=statuses[i % len(statuses)],
                notes="Synthetic cloud billing transaction",
            )
            created.append(self.create_record(payload))
        return created

    def get_primary_status(self) -> StorageBucketStatus:
        with self._lock:
            now = utc_now_iso()
            if not self.primary_available:
                return StorageBucketStatus(
                    role="primary",
                    bucket_name=settings.PRIMARY_BUCKET,
                    status="FAILED",
                    available=False,
                    object_count=0,
                    endpoint_url=settings.S3_ENDPOINT_URL,
                    last_checked_at=now,
                )
            try:
                client = get_s3_client()
                ensure_bucket(client, settings.PRIMARY_BUCKET)
                keys = list_all_keys(client, settings.PRIMARY_BUCKET, prefix=self.RECORD_PREFIX)
                return StorageBucketStatus(
                    role="primary",
                    bucket_name=settings.PRIMARY_BUCKET,
                    status="HEALTHY",
                    available=True,
                    object_count=len([k for k in keys if k.endswith(".json")]),
                    endpoint_url=settings.S3_ENDPOINT_URL,
                    last_checked_at=now,
                )
            except Exception:
                return StorageBucketStatus(
                    role="primary",
                    bucket_name=settings.PRIMARY_BUCKET,
                    status="UNREACHABLE",
                    available=False,
                    object_count=0,
                    endpoint_url=settings.S3_ENDPOINT_URL,
                    last_checked_at=now,
                )

    def get_backup_status(self) -> StorageBucketStatus:
        now = utc_now_iso()
        try:
            client = get_s3_client()
            ensure_bucket(client, settings.BACKUP_BUCKET)
            keys = list_all_keys(client, settings.BACKUP_BUCKET, prefix="latest/records/")
            return StorageBucketStatus(
                role="backup",
                bucket_name=settings.BACKUP_BUCKET,
                status="HEALTHY",
                available=True,
                object_count=len([k for k in keys if k.endswith(".json")]),
                endpoint_url=settings.S3_ENDPOINT_URL,
                last_checked_at=now,
            )
        except Exception:
            return StorageBucketStatus(
                role="backup",
                bucket_name=settings.BACKUP_BUCKET,
                status="UNREACHABLE",
                available=False,
                object_count=0,
                endpoint_url=settings.S3_ENDPOINT_URL,
                last_checked_at=now,
            )

    def simulate_failure(self) -> FailureSimulationResponse:
        with self._lock:
            if not self.primary_available:
                raise PrimaryAlreadyFailedError(
                    "Primary storage failure is already active. Restore from backup to recover."
                )
            try:
                snapshot_before = self._read_primary_records_unlocked()
                client = get_s3_client()
                # Clear only emulated S3 objects in the primary bucket; never touch host filesystem.
                clear_bucket_prefix(client, settings.PRIMARY_BUCKET, prefix=self.RECORD_PREFIX)
                self.pre_failure_records = snapshot_before
                self.primary_available = False
                self.last_failure_timestamp = utc_now_iso()
                self.log_operation(
                    "SIMULATE_FAILURE",
                    "ALERT",
                    f"Simulated failure on {settings.PRIMARY_BUCKET}. {len(snapshot_before)} records impacted.",
                )
                return FailureSimulationResponse(
                    status="FAILED",
                    message=(
                        f"Primary S3 bucket '{settings.PRIMARY_BUCKET}' marked unavailable. "
                        "Read/write operations are now blocked."
                    ),
                    failed_at=self.last_failure_timestamp,
                    pre_failure_record_count=len(snapshot_before),
                    pre_failure_record_ids=[r.id for r in snapshot_before],
                    primary_available=False,
                )
            except (BotoCoreError, ClientError) as exc:
                raise StorageConnectionError(f"Floci S3 error: {exc}") from exc

    def reset_all(self) -> None:
        """Reset primary and backup S3 buckets and in-memory state cleanly."""
        with self._lock:
            client = get_s3_client()
            ensure_bucket(client, settings.PRIMARY_BUCKET)
            ensure_bucket(client, settings.BACKUP_BUCKET)
            clear_bucket_prefix(client, settings.PRIMARY_BUCKET)
            clear_bucket_prefix(client, settings.BACKUP_BUCKET)
            self.primary_available = True
            self.last_failure_timestamp = None
            self.pre_failure_records = []
            self.last_recovery_result = None
            self.recovery_history = []
            self.operation_log = []
            self._seq_counter = 1000
            self.log_operation(
                "SYSTEM_RESET",
                "SUCCESS",
                "Reset primary and backup S3 buckets to clean initial state.",
            )


storage_service = StorageService()
