from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.services.storage_service import upload_file_bytes

router = APIRouter(prefix="/storage", tags=["File Storage"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    folder: str = Form(default="documents"),
) -> dict[str, str]:
    """Upload a CV, passport portrait, or deliverable to Supabase Storage (or local fallback)."""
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
        filename=file.filename or "upload.bin",
        content=content,
        content_type=file.content_type or "application/octet-stream",
    )
