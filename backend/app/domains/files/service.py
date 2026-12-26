import uuid

from fastapi import HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.domains.files.models import StoredFile

MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MB
IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
PROOF_TYPES = IMAGE_TYPES | {"application/pdf"}


def _detect_content_type(raw: bytes) -> str | None:
    """Identify the file from its leading bytes; the client-sent type is not trusted."""
    if raw.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    if raw.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def store_upload(
    db: Session,
    file: UploadFile,
    *,
    purpose: str,
    allowed_types: set[str],
    user_id: uuid.UUID,
) -> StoredFile:
    raw = file.file.read(MAX_FILE_BYTES + 1)
    if not raw:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw) > MAX_FILE_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="File exceeds the 5 MB maximum size.")

    content_type = _detect_content_type(raw)
    if content_type not in allowed_types:
        accepted = "JPG, PNG, WebP, or PDF" if "application/pdf" in allowed_types else "JPG, PNG, or WebP"
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format. Please upload a {accepted} file.",
        )

    stored = StoredFile(
        purpose=purpose,
        filename=(file.filename or "upload")[-255:],
        content_type=content_type,
        size_bytes=len(raw),
        data=raw,
        uploaded_by=user_id,
    )
    db.add(stored)
    db.flush()
    return stored


def file_response(stored: StoredFile, *, public: bool) -> Response:
    return Response(
        content=stored.data,
        media_type=stored.content_type,
        headers={
            "Cache-Control": "public, max-age=31536000, immutable" if public else "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
