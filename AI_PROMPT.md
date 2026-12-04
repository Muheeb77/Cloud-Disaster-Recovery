# AI Development Prompt

This file preserves the original assignment prompt used to design, implement, test, and document the **Disaster Recovery for a Cloud Application (Case #10)** project.

---

```text
You are an expert full-stack software engineer, cloud architect,
DevOps engineer, and software tester.

I have a B.Tech CSE (AI & ML) Cloud Computing assignment.
Your task is to independently develop a complete, working,
professional-quality project that satisfies the assignment.

PROJECT TITLE:
Disaster Recovery for a Cloud Application

CASE NUMBER:
10

IMPORTANT:
Follow the requirements in my assignment document.
Do not unnecessarily expand the project beyond the assigned scope.

1. PROJECT OBJECTIVE
Build a disaster recovery prototype for a cloud application demonstrating
how a business-critical application can recover from primary storage failure,
using two S3 buckets through Floci (primary storage and backup storage),
supporting:
1. Create records.
2. View existing records.
3. Take backups.
4. Simulate primary storage failure.
5. Restore data from backup.
6. Display recovery time.
7. Calculate and display missing records/data loss.
Use synthetic data only.

2. TECHNOLOGY STACK
- Frontend: React.js, Vite, Tailwind CSS, Recharts, Lucide React icons
- Backend: Python, FastAPI, Pydantic, Boto3
- Cloud: Floci (Amazon S3 API compatibility, two separate S3 buckets)
- Testing: Pytest, FastAPI TestClient
- Version control: Git, GitHub

3. ARCHITECTURE
React Dashboard -> FastAPI Backend -> Storage Service -> Primary & Backup S3 Buckets -> Recovery Service

4. CORE FUNCTIONALITY
- Record Management (synthetic records, unique ID, table, total count, primary S3)
- Backup Management (Take Backup, copy to backup S3, status, timestamp, count, overwrite handling)
- Failure Simulation (Simulate Primary Failure, mark unavailable, block normal read/write, dashboard alert, no host file deletion)
- Disaster Recovery (Restore from Backup, measure actual recovery duration, calculate missing records, recovery status)
- Recovery Metrics (Total records, backed up, created after backup, recovered, missing, RTO measurement, RPO data loss, RTO/RPO objective explanation)

5. TESTING REQUIREMENTS
Implement and execute normal and failure tests (Tests 1-7) and save results in CSV/JSON.

6. DOCUMENTATION & EVIDENCE
Generate README.md, docs/architecture.png, docs/screenshots/, AI_PROMPT.md, and .gitignore.
```
