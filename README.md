# Disaster Recovery for a Cloud Application (Case #10)

**CloudGuard DR Console** is a full-stack cloud disaster recovery prototype built for a B.Tech CSE (AI & ML) Cloud Computing practical assignment (**Case Number: 10**). It demonstrates how a business-critical cloud application stores records in primary object storage, replicates snapshots to isolated backup storage, survives primary storage failure, and measures actual **Recovery Time Objective (RTO)** and **Recovery Point Objective (RPO) / Data Loss** using **Floci** (a local Amazon S3-compatible emulator) and **Boto3**.

---

## 1. Project Introduction

Modern cloud-native applications rely on durable object storage for business-critical transaction records. When a primary storage bucket or availability zone becomes unreachable, organizations need deterministic backup and recovery pipelines along with real-time visibility into recovery duration and potential data loss.

This prototype implements a dual-bucket S3 disaster recovery architecture backed by **Floci v2.6.0**, a **FastAPI** backend using **Boto3**, and an interactive **React + Tailwind + Recharts** monitoring dashboard.

---

## 2. Problem Statement

When primary cloud storage fails unexpectedly:
- Normal application read and write operations must fail safely without corrupting the system or host environment.
- Operators need isolated backup snapshots stored separately from primary storage.
- Any records created *after* the last backup snapshot represent an **RPO data-loss gap** that must be accurately quantified and audited after recovery.
- Teams must distinguish between **configured recovery targets (Target RTO / RPO)** and **actual measured recovery performance**.

---

## 3. Project Objectives

1. **Create and manage synthetic business records** with unique IDs persisted as JSON objects in Primary S3 storage (`dr-primary-storage`).
2. **View existing records** in a searchable table with total record counts and backup protection badges.
3. **Take point-in-time backups** by copying primary S3 objects to a separate Backup S3 bucket (`dr-backup-storage`) with overwrite protection.
4. **Simulate primary storage failure** safely by marking primary storage unavailable and rejecting normal read/write requests (`HTTP 503`) without deleting host files.
5. **Restore data from backup** back into primary storage and measure actual recovery duration (**RTO**).
6. **Calculate and display missing records / data loss** (**RPO**) by comparing pre-failure records against restored records.
7. **Verify all normal and failure behaviors** via an automated **Pytest** + **FastAPI TestClient** suite.

---

## 4. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React.js 18, Vite 7, Tailwind CSS 3, Recharts, Lucide React |
| **Backend** | Python 3.11, FastAPI, Pydantic v2, Boto3, Uvicorn |
| **Cloud / S3 Emulator** | Floci v2.6.0 (`floci-aws`, Amazon S3 API compatible, dual buckets) |
| **Testing** | Pytest, FastAPI `TestClient`, HTTPX |
| **Version Control** | Git, GitHub |

---

## 5. Architecture

```text
React Dashboard (Vite + Tailwind + Recharts)
       |
       v  (HTTP / JSON REST API)
FastAPI Backend (Routes + Pydantic Schemas)
       |
       v  (Boto3 S3 SDK + Dummy Local Credentials)
Storage & Backup Services
       |
       +------ Primary S3 Bucket (s3://dr-primary-storage)
       |
       +------ Backup S3 Bucket  (s3://dr-backup-storage)
                       |
                       v
                Recovery Service (RTO & RPO / Missing Record Analyzer)
```

![Cloud Disaster Recovery Architecture](docs/architecture.png)

---

## 6. Features

- **Record Management (Primary S3)**: Create individual synthetic records or generate batches of synthetic records stored as `records/<ID>.json` in `dr-primary-storage`.
- **Dual-Bucket Backup Management**: Copy all primary records into `dr-backup-storage` (`latest/records/` + immutable `snapshots/<backup_id>/records/`). Enforces an overwrite confirmation guard (`HTTP 409`) when replacing an existing active restore point.
- **Controlled Failure Simulation**: Marks Primary S3 as `FAILED`, snapshots pre-failure record metadata for loss auditing, clears primary S3 objects inside the emulator, and rejects normal reads/writes/backups with `HTTP 503 Service Unavailable`.
- **Automated Disaster Recovery**: Restores objects from `dr-backup-storage` back to `dr-primary-storage` while timing the operation with `time.perf_counter()`.
- **RTO vs. RPO Analytics**:
  - **Measured RTO vs. Configured RTO**: Compares actual restore duration (in ms/s) against the configured SLA ceiling (`5.0s`).
  - **Measured Data Loss vs. Configured RPO**: Identifies exact records created after the last backup that could not be recovered.
- **Interactive Cloud Console UI**: AWS-inspired dark dashboard with live status badges, confirmation dialogs, toast notifications, audit logs, and Recharts visualizations.

---

## 7. Project Structure

```text
CC_DisasterMng/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   └── config.py               # Settings (Floci endpoint, dummy creds, RTO/RPO targets)
│   │   ├── models/
│   │   │   └── schemas.py              # Pydantic request/response models
│   │   ├── routes/
│   │   │   ├── backup.py               # GET/POST /api/backups
│   │   │   ├── disaster.py             # Simulate failure, restore, reset endpoints
│   │   │   ├── health.py               # Floci S3 connectivity & bucket health
│   │   │   ├── metrics.py              # GET /api/metrics (RTO/RPO & chart series)
│   │   │   └── records.py              # Record CRUD & synthetic batch generation
│   │   ├── services/
│   │   │   ├── backup_service.py       # S3 backup snapshot & overwrite guard logic
│   │   │   ├── recovery_service.py     # Restore orchestration & missing record analyzer
│   │   │   ├── s3_client.py            # Cached Boto3 S3 client & Floci health check
│   │   │   └── storage_service.py      # Primary S3 operations & failure state machine
│   │   └── main.py                     # FastAPI app entrypoint & CORS config
│   ├── tests/
│   │   ├── conftest.py                 # Pytest session hook for CSV/JSON export
│   │   ├── results_collector.py        # Test evidence collector
│   │   └── test_disaster_recovery.py   # 7 end-to-end test scenarios (Tests 1-7)
│   ├── .env.example
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── BackupHistoryPanel.jsx
│   │   │   ├── ConfirmModal.jsx
│   │   │   ├── ControlsPanel.jsx
│   │   │   ├── RecordManagement.jsx
│   │   │   ├── RecoveryAnalyticsCharts.jsx
│   │   │   ├── RecoveryMetricsPanel.jsx
│   │   │   ├── StatusBadge.jsx
│   │   │   ├── StorageTopologyCard.jsx
│   │   │   └── ToastContainer.jsx
│   │   ├── hooks/
│   │   │   └── useDisasterRecovery.js
│   │   ├── pages/
│   │   │   └── DashboardPage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── docs/
│   ├── architecture.png
│   └── screenshots/
│       ├── 01_initial_dashboard.png
│       ├── 02_primary_storage_working.png
│       ├── 03_records_created.png
│       ├── 04_backup_completed.png
│       ├── 05_primary_failure_simulated.png
│       ├── 06_recovery_operation.png
│       └── 07_final_recovery_metrics.png
├── test-results/
│   ├── floci_s3_evidence.json
│   ├── test_results.csv
│   └── test_results.json
├── .gitignore
├── AI_PROMPT.md
└── README.md
```

---

## 8. Installation Instructions

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** and **npm**
- **Floci** (`floci-aws` standalone binary or `floci start` via Docker/CLI)

### Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd CC_DisasterMng
```

**Backend setup (Windows PowerShell):**
```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\pip install -r backend\requirements.txt
```

**Frontend setup:**
```powershell
cd frontend
npm install
cd ..
```

---

## 9. Configuration Instructions

Copy `backend/.env.example` to `backend/.env` if you want to customize settings (optional; safe Floci defaults are built into `backend/app/core/config.py`):

```env
S3_ENDPOINT_URL=http://127.0.0.1:4566
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=test
AWS_SECRET_ACCESS_KEY=test
PRIMARY_BUCKET=dr-primary-storage
BACKUP_BUCKET=dr-backup-storage
CONFIGURED_RTO_SECONDS=5.0
CONFIGURED_RPO_MINUTES=15
```

> **Note:** Only dummy local credentials (`test` / `test`) are used. No real AWS account or paid cloud resources are ever accessed.

---

## 10. How to Configure Floci

Floci is a lightweight, open-source local AWS emulator compatible with Amazon S3 on port `4566`.

### Option A: Standalone Windows Binary (No Docker Required)
1. Download `floci-aws-windows-amd64.exe` from the [Floci GitHub Releases](https://github.com/floci-io/floci/releases) (tested with **v2.6.0**).
2. Run the binary:
   ```powershell
   .\floci-aws-windows-amd64.exe
   ```
3. Verify Floci S3 is running:
   ```powershell
   Invoke-WebRequest http://127.0.0.1:4566/_floci/health
   ```

### Option B: Floci CLI / Docker
```bash
iwr https://floci.io/install.ps1 | iex   # Windows CLI installer
floci start
```

The backend automatically connects to `http://127.0.0.1:4566` using Boto3 path-style addressing (`addressing_style="path"`) and creates `dr-primary-storage` and `dr-backup-storage` if they do not exist.

---

## 11. How to Run the Backend

Ensure Floci is running on port `4566`, then start FastAPI:

```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

API documentation is available at `http://127.0.0.1:8000/docs`.

---

## 12. How to Run the Frontend

```powershell
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

---

## 13. How to Execute Tests

Make sure Floci is running on `http://127.0.0.1:4566`, then run Pytest from `backend/`:

```powershell
cd backend
.\.venv\Scripts\pytest -v
```

Test results are automatically exported to:
- `test-results/test_results.csv`
- `test-results/test_results.json`

---

## 14. Screenshots

### 1. Initial Dashboard
![Initial Dashboard](docs/screenshots/01_initial_dashboard.png)

### 2. Primary Storage Working
![Primary Storage Working](docs/screenshots/02_primary_storage_working.png)

### 3. Records Created
![Records Created](docs/screenshots/03_records_created.png)

### 4. Backup Completed
![Backup Completed](docs/screenshots/04_backup_completed.png)

### 5. Primary Failure Simulated
![Primary Failure Simulated](docs/screenshots/05_primary_failure_simulated.png)

### 6. Recovery Operation Completed
![Recovery Operation](docs/screenshots/06_recovery_operation.png)

### 7. Final Recovery Metrics & Analytics
![Final Recovery Metrics](docs/screenshots/07_final_recovery_metrics.png)

---

## 15. Results and Observations

### Automated Pytest Execution (`7 passed in 1.06s` against Floci v2.6.0)

| Test ID | Test Name | Expected Result | Observed Actual Result | Status |
| --- | --- | --- | --- | --- |
| TEST 1 | Normal record creation | New records stored in Primary S3 bucket and returned in `GET /api/records` | Created 4 records; `GET /api/records` returned 4 records and Floci bucket `dr-primary-storage` held 4 S3 objects | **PASS** |
| TEST 2 | Backup creation | All 4 primary records copied to Backup S3; unconfirmed overwrite blocked (`409`) | Backup `BKP-20261204-091457-B66A` copied 4 records to `dr-backup-storage` in `21.3 ms`; unconfirmed overwrite returned `HTTP 409` | **PASS** |
| TEST 3 | Primary storage failure | Primary storage marked `FAILED`/unavailable; reads blocked with `HTTP 503` | Added 2 post-backup records (total 6); failure marked primary unavailable and `GET /api/records` returned `HTTP 503` | **PASS** |
| TEST 4 | Recovery | Backup records restored to Primary S3 storage successfully | Restored 4 records into `dr-primary-storage` (4 S3 objects); primary back online | **PASS** |
| TEST 5 | Data loss verification | 2 records created after last backup identified as missing | Metrics identified 2 missing records (`33.33%` loss): `Post-Backup Client 2`, `Post-Backup Client 1` | **PASS** |
| TEST 6 | Recovery time | Actual recovery duration measured (`> 0 ms`) alongside configured RTO | Measured actual RTO: `15.2 ms` (`0.0152 s`) vs configured RTO `5.0 s` (`WITHIN_TARGET`) | **PASS** |
| TEST 7 | Operation during failure | Manual write, synthetic batch write, and backup rejected (`HTTP 503`) | Manual write (`503`), synthetic write (`503`), and backup (`503`) all rejected during primary outage | **PASS** |

### Live Dashboard Walkthrough Observations
- In the live end-to-end UI run: 6 records were backed up (`BKP-20261204-092149-DA93` in `33.86 ms`), 2 post-backup orders (`Post-Backup Order Alpha` and `Post-Backup Order Beta`) were added before simulating primary failure, and recovery restored 6 of 8 records in `26.69 ms` (`0.0267 s`), accurately flagging the 2 unbacked records (`25%` data loss).
- **Configured vs. Measured Objectives**:
  - **Configured RTO (`5.0 s`)** represents the SLA ceiling for bringing primary storage back online, whereas **Measured RTO (`15.2 ms` in tests / `26.69 ms` in UI)** is the actual observed wall-clock duration of `restore_from_backup()`.
  - **Configured RPO (`15 min`)** defines the policy window for acceptable data age, whereas **Actual Data Loss** reflects the exact count of records created *after* the last backup snapshot before failure.

---

## 16. Limitations

- Runtime failure state (`primary_available`, `pre_failure_records`, and `operation_log`) is maintained in backend process memory for the single-node prototype; restarting the FastAPI process resets failure flags while S3 objects remain in Floci (memory/local mode).
- Floci v2.6.0 runs in local in-memory storage mode by default unless persistent volume flags are configured.
- The prototype focuses on single-tenant synthetic JSON records rather than multi-part binary blobs or cross-region replication.

---

## 17. Simulation Assumptions

- **Real Floci S3 API Calls Used**: All bucket creations (`CreateBucket`), object writes (`PutObject`), object listings (`ListObjectsV2`), reads (`GetObject`), and object deletions (`DeleteObjects`) are real Boto3 S3 API calls executed against local **Floci v2.6.0** on `http://127.0.0.1:4566` (see `test-results/floci_s3_evidence.json`).
- **Safe Failure Simulation**: Clicking **Simulate Primary Failure** clears emulated objects inside `dr-primary-storage` and sets the application storage gate to `FAILED` (`HTTP 503`) so normal reads/writes fail safely without damaging host OS files or terminating the Floci process (which would also take down `dr-backup-storage`).
