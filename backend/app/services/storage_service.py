import os
import re
import uuid
from pathlib import Path

import httpx

from app.core.config import get_settings

LOCAL_UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"


def _sanitize_filename(filename: str) -> str:
    base = os.path.basename(filename or "file.bin")
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", base)
    return cleaned[:100] or "file.bin"


def upload_file_bytes(
    *,
    folder: str,
    filename: str,
    content: bytes,
    content_type: str = "application/octet-stream",
) -> dict[str, str]:
    """Upload a file to Supabase Storage when configured, or persist locally in dev."""
    settings = get_settings()
    safe_folder = re.sub(r"[^a-zA-Z0-9_-]", "", folder) or "general"
    safe_name = _sanitize_filename(filename)
    object_path = f"{safe_folder}/{uuid.uuid4().hex[:12]}_{safe_name}"

    if settings.supabase_url and settings.supabase_service_role_key:
        base_url = settings.supabase_url.rstrip("/")
        bucket = settings.supabase_storage_bucket
        upload_url = f"{base_url}/storage/v1/object/{bucket}/{object_path}"
        resp = httpx.post(
            upload_url,
            headers={
                "Authorization": f"Bearer {settings.supabase_service_role_key}",
                "apikey": settings.supabase_service_role_key,
                "Content-Type": content_type,
                "x-upsert": "true",
            },
            content=content,
            timeout=20.0,
        )
        if resp.status_code in (200, 201):
            public_url = f"{base_url}/storage/v1/object/public/{bucket}/{object_path}"
            return {"url": public_url, "provider": "supabase", "path": object_path}

    target_dir = LOCAL_UPLOAD_ROOT / safe_folder
    target_dir.mkdir(parents=True, exist_ok=True)
    disk_name = os.path.basename(object_path)
    (target_dir / disk_name).write_bytes(content)
    return {
        "url": f"/uploads/{safe_folder}/{disk_name}",
        "provider": "local",
        "path": object_path,
    }
