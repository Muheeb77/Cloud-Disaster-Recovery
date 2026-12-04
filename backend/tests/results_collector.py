import csv
import json
from pathlib import Path
from typing import Dict, List

RESULTS: List[Dict[str, str]] = []


def record_test_result(
    test_id: str,
    test_name: str,
    expected_result: str,
    actual_result: str,
    passed: bool,
) -> None:
    RESULTS.append(
        {
            "test_id": test_id,
            "test_name": test_name,
            "expected_result": expected_result,
            "actual_result": actual_result,
            "status": "PASS" if passed else "FAIL",
        }
    )


def write_results() -> None:
    if not RESULTS:
        return
    repo_root = Path(__file__).resolve().parents[2]
    out_dir = repo_root / "test-results"
    out_dir.mkdir(parents=True, exist_ok=True)

    json_path = out_dir / "test_results.json"
    csv_path = out_dir / "test_results.csv"

    with json_path.open("w", encoding="utf-8") as jf:
        json.dump(
            {
                "suite": "Cloud Disaster Recovery (Case 10) - Floci S3 Integration",
                "total": len(RESULTS),
                "passed": sum(1 for r in RESULTS if r["status"] == "PASS"),
                "failed": sum(1 for r in RESULTS if r["status"] == "FAIL"),
                "results": RESULTS,
            },
            jf,
            indent=2,
        )

    with csv_path.open("w", newline="", encoding="utf-8") as cf:
        writer = csv.DictWriter(
            cf,
            fieldnames=[
                "test_id",
                "test_name",
                "expected_result",
                "actual_result",
                "status",
            ],
        )
        writer.writeheader()
        writer.writerows(RESULTS)
