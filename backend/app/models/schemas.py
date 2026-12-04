from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


StorageHealth = Literal["HEALTHY", "FAILED", "RECOVERING", "UNREACHABLE"]


class RecordCreate(BaseModel):
    """Payload to create a single synthetic business record."""

    customer_name: str = Field(..., min_length=2, max_length=100)
    service_tier: Literal["Enterprise", "Business", "Standard", "Starter"] = "Enterprise"
    transaction_amount: float = Field(..., gt=0, le=1_000_000)
    region: str = Field(default="us-east-1", min_length=2, max_length=40)
    status: Literal["ACTIVE", "COMPLETED", "PENDING"] = "ACTIVE"
    notes: Optional[str] = Field(default=None, max_length=250)


class SyntheticBatchRequest(BaseModel):
    """Payload to generate multiple synthetic records at once."""

    count: int = Field(default=5, ge=1, le=50)


class BusinessRecord(BaseModel):
    """Stored business record persisted in S3."""

    id: str
    customer_name: str
    service_tier: str
    transaction_amount: float
    region: str
    status: str
    notes: Optional[str] = None
    created_at: str
    backed_up: bool = False


class RecordListResponse(BaseModel):
    """Response returned when listing records from primary storage."""

    records: List[BusinessRecord]
    total_count: int
    primary_available: bool
    bucket: str


class StorageBucketStatus(BaseModel):
    """Status snapshot for either Primary or Backup S3 bucket."""

    role: Literal["primary", "backup"]
    bucket_name: str
    status: StorageHealth
    available: bool
    object_count: int
    endpoint_url: str
    last_checked_at: str


class BackupRequest(BaseModel):
    """Request to create a backup snapshot from primary to backup S3."""

    confirm_overwrite: bool = False
    label: Optional[str] = Field(default=None, max_length=80)


class BackupEntry(BaseModel):
    """Metadata for a completed backup snapshot."""

    backup_id: str
    timestamp: str
    record_count: int
    record_ids: List[str]
    label: str
    bucket_name: str
    status: str = "COMPLETED"
    duration_ms: float


class BackupListResponse(BaseModel):
    """Backup history and latest backup status."""

    has_backup: bool
    latest_backup: Optional[BackupEntry] = None
    history: List[BackupEntry]
    backup_bucket: str


class FailureSimulationResponse(BaseModel):
    """Result of simulating primary storage failure."""

    status: str
    message: str
    failed_at: str
    pre_failure_record_count: int
    pre_failure_record_ids: List[str]
    primary_available: bool


class MissingRecordInfo(BaseModel):
    """Details of a record lost during failure because it was not backed up."""

    id: str
    customer_name: str
    service_tier: str
    transaction_amount: float
    created_at: str


class RecoveryResponse(BaseModel):
    """Result of restoring primary storage from backup S3."""

    status: str
    message: str
    backup_id_used: str
    backup_timestamp: str
    restored_at: str
    recovery_duration_ms: float
    recovery_duration_seconds: float
    total_before_failure: int
    records_backed_up: int
    records_created_after_backup: int
    records_recovered: int
    missing_records_count: int
    missing_record_ids: List[str]
    missing_records_details: List[MissingRecordInfo]
    rto_met: bool
    configured_rto_seconds: float


class RecoveryEvent(BaseModel):
    """Historical recovery execution record."""

    event_id: str
    restored_at: str
    backup_id_used: str
    recovery_duration_ms: float
    recovery_duration_seconds: float
    records_recovered: int
    missing_records_count: int
    total_before_failure: int
    rto_met: bool


class RecoveryObjectivesComparison(BaseModel):
    """Explains configured RTO/RPO targets vs actual measured values."""

    configured_rto_seconds: float
    measured_rto_seconds: Optional[float]
    rto_status: str
    configured_rpo_minutes: int
    measured_rpo_missing_records: int
    measured_rpo_seconds_since_backup: Optional[float]
    rpo_explanation: str
    rto_explanation: str


class AnalyticsChartPoint(BaseModel):
    """Data point for dashboard charts."""

    label: str
    primary_records: int
    backed_up_records: int
    missing_records: int
    recovery_ms: Optional[float] = None


class RecoveryMetricsResponse(BaseModel):
    """Comprehensive disaster recovery metrics and storage telemetry."""

    primary_storage: StorageBucketStatus
    backup_storage: StorageBucketStatus
    floci_connected: bool
    floci_version: Optional[str] = None
    total_records: int
    records_backed_up: int
    records_created_after_last_backup: int
    records_recovered: int
    missing_records_count: int
    missing_records_details: List[MissingRecordInfo]
    last_backup_timestamp: Optional[str] = None
    last_failure_timestamp: Optional[str] = None
    last_recovery_timestamp: Optional[str] = None
    measured_rto_ms: Optional[float] = None
    measured_rto_seconds: Optional[float] = None
    data_loss_percentage: float
    objectives_comparison: RecoveryObjectivesComparison
    recovery_history: List[RecoveryEvent]
    chart_series: List[AnalyticsChartPoint]
    operation_log: List[Dict[str, str]]
