from functools import lru_cache
import json
from typing import Any, List, Optional, Tuple
import urllib.request
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from app.core.config import settings


@lru_cache(maxsize=1)
def get_s3_client():
    """Create a Boto3 S3 client configured for the local Floci emulator."""
    return boto3.client(
        "s3",
        endpoint_url=settings.S3_ENDPOINT_URL,
        region_name=settings.AWS_REGION,
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        config=Config(
            s3={"addressing_style": "path"},
            connect_timeout=3,
            read_timeout=5,
            retries={"max_attempts": 1},
        ),
    )


def check_floci_health() -> Tuple[bool, Optional[str]]:
    """Verify Floci emulator reachability and retrieve its version if available."""
    health_url = f"{settings.S3_ENDPOINT_URL.rstrip('/')}/_floci/health"
    try:
        with urllib.request.urlopen(health_url, timeout=2.5) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                s3_state = payload.get("services", {}).get("s3")
                if payload.get("status") == "UP" and s3_state == "running":
                    return True, payload.get("version")
    except Exception:
        pass

    # Fallback check using S3 ListBuckets API
    try:
        client = get_s3_client()
        client.list_buckets()
        return True, None
    except Exception:
        return False, None


def ensure_bucket(client: Any, bucket_name: str) -> None:
    """Create the S3 bucket if it does not already exist."""
    try:
        client.head_bucket(Bucket=bucket_name)
    except ClientError as exc:
        error_code = str(exc.response.get("Error", {}).get("Code", ""))
        if error_code in {"404", "NoSuchBucket", "NotFound"}:
            client.create_bucket(Bucket=bucket_name)
        else:
            raise


def list_all_keys(client: Any, bucket_name: str, prefix: str = "") -> List[str]:
    """List all object keys under a prefix in an S3 bucket."""
    keys: List[str] = []
    continuation_token: Optional[str] = None
    while True:
        kwargs = {"Bucket": bucket_name, "Prefix": prefix}
        if continuation_token:
            kwargs["ContinuationToken"] = continuation_token
        resp = client.list_objects_v2(**kwargs)
        for obj in resp.get("Contents", []):
            keys.append(obj["Key"])
        if not resp.get("IsTruncated"):
            break
        continuation_token = resp.get("NextContinuationToken")
    return keys


def clear_bucket_prefix(client: Any, bucket_name: str, prefix: str = "") -> int:
    """Delete all S3 objects matching prefix in batches of up to 1000."""
    keys = list_all_keys(client, bucket_name, prefix=prefix)
    if not keys:
        return 0
    deleted = 0
    for idx in range(0, len(keys), 1000):
        batch = [{"Key": k} for k in keys[idx : idx + 1000]]
        client.delete_objects(Bucket=bucket_name, Delete={"Objects": batch})
        deleted += len(batch)
    return deleted


def put_json_object(client: Any, bucket_name: str, key: str, data: Any) -> None:
    """Serialize data as JSON and store it in S3."""
    body = json.dumps(data, indent=2).encode("utf-8")
    client.put_object(
        Bucket=bucket_name,
        Key=key,
        Body=body,
        ContentType="application/json",
    )


def get_json_object(client: Any, bucket_name: str, key: str) -> Any:
    """Fetch and deserialize a JSON object from S3."""
    resp = client.get_object(Bucket=bucket_name, Key=key)
    raw = resp["Body"].read().decode("utf-8")
    return json.loads(raw)
