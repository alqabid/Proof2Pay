from pathlib import Path
import re

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from app.core.permissions import get_optional_current_user
from app.models.user import User
from app.services.storage_service import upload_file_bytes

router = APIRouter(prefix="/storage", tags=["File Storage"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_ANONYMOUS_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
# Signed-out visitors may only upload a signup photo or a vacancy-application CV.
ANONYMOUS_FOLDERS = {"avatars", "covers", "cvs"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf", ".doc", ".docx"}
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def _has_valid_magic_bytes(ext: str, content: bytes) -> bool:
    if ext == ".pdf":
        return content.startswith(b"%PDF-")
    if ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in (".jpg", ".jpeg"):
        return content.startswith(b"\xff\xd8\xff")
    if ext == ".webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if ext == ".docx":
        return content.startswith(b"PK")
    if ext == ".doc":
        return content.startswith(b"\xd0\xcf\x11\xe0")
    return False


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    folder: str = Form(default="documents"),
    viewer: User | None = Depends(get_optional_current_user),
) -> dict[str, str]:
    """Upload a validated CV, passport portrait, or deliverable (extension, MIME, and magic-byte verified)."""
    clean_folder = re.sub(r"[^a-zA-Z0-9_-]", "", folder).lower() or "general"
    if viewer is None and clean_folder not in ANONYMOUS_FOLDERS:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sign in to upload files to this location.",
        )

    ext = Path(file.filename or "").suffix.lower()
    content_type = (file.content_type or "").lower()
    if ext not in ALLOWED_EXTENSIONS or (content_type and content_type not in ALLOWED_MIME_TYPES):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Allowed: JPG, PNG, WEBP, PDF, DOC, DOCX.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")
    if len(content) > MAX_UPLOAD_BYTES or (viewer is None and len(content) > MAX_ANONYMOUS_UPLOAD_BYTES):
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=(
                "File exceeds the 10 MB upload limit"
                if viewer is not None
                else "File exceeds the 5 MB limit for signed-out uploads"
            ),
        )
    if not _has_valid_magic_bytes(ext, content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File contents do not match the declared file extension.",
        )

    return upload_file_bytes(
        folder=clean_folder,
        filename=file.filename or f"upload{ext}",
        content=content,
        content_type=content_type or "application/octet-stream",
    )
