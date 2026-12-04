from fastapi.testclient import TestClient
import pytest

from app.core.config import settings
from app.main import app
from app.services.s3_client import check_floci_health, get_s3_client, list_all_keys
from tests.results_collector import record_test_result


@pytest.fixture(scope="module")
def client():
    floci_ok, _ = check_floci_health()
    assert floci_ok, "Floci S3 emulator must be running on http://127.0.0.1:4566 before running tests."
    with TestClient(app) as tc:
        reset_resp = tc.post("/api/disaster/reset")
        assert reset_resp.status_code == 200
        yield tc


def test_01_normal_record_creation(client: TestClient):
    """TEST 1: Normal record creation - New records stored in Primary S3."""
    expected = "New records stored in Primary S3 bucket and returned in GET /api/records"
    passed = False
    actual = ""
    try:
        r1 = client.post(
            "/api/records",
            json={
                "customer_name": "Apex Cloud Logistics",
                "service_tier": "Enterprise",
                "transaction_amount": 4200.50,
                "region": "us-east-1",
                "status": "ACTIVE",
            },
        )
        r2 = client.post("/api/records/synthetic", json={"count": 3})
        listing = client.get("/api/records")

        assert r1.status_code == 201
        assert r2.status_code == 201
        assert listing.status_code == 200
        body = listing.json()
        assert body["total_count"] == 4
        assert body["primary_available"] is True

        # Verify objects genuinely exist in Floci Primary S3 bucket via Boto3
        s3 = get_s3_client()
        s3_keys = list_all_keys(s3, settings.PRIMARY_BUCKET, prefix="records/")
        assert len(s3_keys) == 4

        actual = (
            f"Created 4 records; GET /api/records returned {body['total_count']} records "
            f"and Floci bucket '{settings.PRIMARY_BUCKET}' holds {len(s3_keys)} S3 objects."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 1", "Normal record creation", expected, actual, passed)


def test_02_backup_creation(client: TestClient):
    """TEST 2: Backup creation - All existing primary records copied to backup storage."""
    expected = "All 4 primary records copied to Backup S3 bucket; overwrite without confirmation blocked (HTTP 409)"
    passed = False
    actual = ""
    try:
        bkp = client.post(
            "/api/backups",
            json={"confirm_overwrite": False, "label": "Baseline Snapshot"},
        )
        assert bkp.status_code == 201
        bkp_data = bkp.json()
        assert bkp_data["record_count"] == 4
        assert bkp_data["status"] == "COMPLETED"

        # Verify overwrite guard
        guard = client.post("/api/backups", json={"confirm_overwrite": False})
        assert guard.status_code == 409

        # Verify objects genuinely exist in Floci Backup S3 bucket via Boto3
        s3 = get_s3_client()
        backup_keys = list_all_keys(s3, settings.BACKUP_BUCKET, prefix="latest/records/")
        assert len(backup_keys) == 4

        actual = (
            f"Backup {bkp_data['backup_id']} copied {bkp_data['record_count']} records to Floci "
            f"bucket '{settings.BACKUP_BUCKET}' ({len(backup_keys)} S3 objects) in {bkp_data['duration_ms']} ms; "
            f"unconfirmed overwrite returned HTTP 409."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 2", "Backup creation", expected, actual, passed)


def test_03_primary_storage_failure(client: TestClient):
    """TEST 3: Primary storage failure - Primary storage becomes unavailable."""
    expected = "Primary storage marked FAILED/unavailable; reads blocked with HTTP 503"
    passed = False
    actual = ""
    try:
        # Create 2 records AFTER the last backup so RPO data loss can be verified after recovery
        for idx in range(2):
            cr = client.post(
                "/api/records",
                json={
                    "customer_name": f"Post-Backup Client {idx + 1}",
                    "service_tier": "Business",
                    "transaction_amount": 1500.0 + idx * 250,
                    "region": "us-west-2",
                    "status": "PENDING",
                },
            )
            assert cr.status_code == 201

        fail_resp = client.post("/api/disaster/simulate-failure")
        assert fail_resp.status_code == 200
        fail_data = fail_resp.json()
        assert fail_data["status"] == "FAILED"
        assert fail_data["primary_available"] is False
        assert fail_data["pre_failure_record_count"] == 6

        read_resp = client.get("/api/records")
        assert read_resp.status_code == 503

        actual = (
            f"Added 2 post-backup records (total 6); simulated failure marked primary unavailable "
            f"and GET /api/records returned HTTP {read_resp.status_code}."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 3", "Primary storage failure", expected, actual, passed)


def test_04_recovery(client: TestClient):
    """TEST 4: Recovery - Records from backup restored successfully to primary storage."""
    expected = "Backup records restored to Primary S3 storage successfully"
    passed = False
    actual = ""
    try:
        restore_resp = client.post("/api/disaster/restore")
        assert restore_resp.status_code == 200
        rec = restore_resp.json()
        assert rec["status"] == "RECOVERED"
        assert rec["records_recovered"] == 4

        listing = client.get("/api/records")
        assert listing.status_code == 200
        assert listing.json()["total_count"] == 4

        s3 = get_s3_client()
        restored_keys = list_all_keys(s3, settings.PRIMARY_BUCKET, prefix="records/")
        assert len(restored_keys) == 4

        actual = (
            f"Restored {rec['records_recovered']} records from {rec['backup_id_used']} into "
            f"Floci bucket '{settings.PRIMARY_BUCKET}' ({len(restored_keys)} S3 objects); primary online."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 4", "Recovery", expected, actual, passed)


def test_05_data_loss_verification(client: TestClient):
    """TEST 5: Data loss verification - Records created after last backup identified as missing."""
    expected = "2 records created after the last backup identified as missing in recovery metrics"
    passed = False
    actual = ""
    try:
        metrics_resp = client.get("/api/metrics")
        assert metrics_resp.status_code == 200
        metrics = metrics_resp.json()

        assert metrics["records_backed_up"] == 4
        assert metrics["records_recovered"] == 4
        assert metrics["missing_records_count"] == 2
        missing_names = [m["customer_name"] for m in metrics["missing_records_details"]]
        assert len(missing_names) == 2
        assert all("Post-Backup Client" in name for name in missing_names)

        actual = (
            f"Metrics identified {metrics['missing_records_count']} missing records "
            f"({metrics['data_loss_percentage']}% loss): {', '.join(missing_names)}."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 5", "Data loss verification", expected, actual, passed)


def test_06_recovery_time(client: TestClient):
    """TEST 6: Recovery time - Actual recovery duration measured and compared to configured RTO."""
    expected = "Actual recovery duration measured (> 0 ms) and exposed alongside configured RTO"
    passed = False
    actual = ""
    try:
        metrics_resp = client.get("/api/metrics")
        assert metrics_resp.status_code == 200
        metrics = metrics_resp.json()

        assert metrics["measured_rto_ms"] is not None and metrics["measured_rto_ms"] > 0
        assert metrics["measured_rto_seconds"] is not None and metrics["measured_rto_seconds"] > 0
        obj = metrics["objectives_comparison"]
        assert obj["configured_rto_seconds"] == settings.CONFIGURED_RTO_SECONDS
        assert obj["rto_status"] == "WITHIN_TARGET"

        actual = (
            f"Measured actual recovery duration: {metrics['measured_rto_ms']} ms "
            f"({metrics['measured_rto_seconds']} s) vs configured RTO {obj['configured_rto_seconds']} s "
            f"[{obj['rto_status']}]."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 6", "Recovery time", expected, actual, passed)


def test_07_operation_during_failure(client: TestClient):
    """TEST 7: Operation during failure - Writes to failed primary storage rejected."""
    expected = "Manual write, synthetic batch write, and backup rejected with HTTP 503 during failure"
    passed = False
    actual = ""
    try:
        fail_resp = client.post("/api/disaster/simulate-failure")
        assert fail_resp.status_code == 200

        write_resp = client.post(
            "/api/records",
            json={
                "customer_name": "Blocked During Outage Corp",
                "service_tier": "Standard",
                "transaction_amount": 900.0,
                "region": "us-east-1",
                "status": "ACTIVE",
            },
        )
        synth_resp = client.post("/api/records/synthetic", json={"count": 2})
        bkp_resp = client.post("/api/backups", json={"confirm_overwrite": True})

        assert write_resp.status_code == 503
        assert synth_resp.status_code == 503
        assert bkp_resp.status_code == 503

        # Restore cleanly after validating outage rejection
        restore_resp = client.post("/api/disaster/restore")
        assert restore_resp.status_code == 200

        actual = (
            f"Manual write ({write_resp.status_code}), synthetic write ({synth_resp.status_code}), "
            f"and backup ({bkp_resp.status_code}) all rejected during primary outage."
        )
        passed = True
    except AssertionError as exc:
        actual = f"Assertion failed: {exc}"
        raise
    finally:
        record_test_result("TEST 7", "Operation during failure", expected, actual, passed)
