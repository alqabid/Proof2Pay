from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.services.storage_service import upload_file_bytes

router = APIRouter(prefix="/storage", tags=["File Storage"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf", ".doc", ".docx"}
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    folder: str = Form(default="documents"),
) -> dict[str, str]:
    """Upload a validated CV, passport portrait, or deliverable (strict extension & MIME allowlist)."""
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
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="File exceeds 10 MB upload limit",
        )

    return upload_file_bytes(
        folder=folder,
        filename=file.filename or f"upload{ext}",
        content=content,
        content_type=content_type or "application/octet-stream",
    )
