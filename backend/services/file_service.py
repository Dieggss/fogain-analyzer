import os
import io
import base64
import uuid
from pathlib import Path
from PIL import Image

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

MAX_IMAGE_SIZE = (2048, 2048)  # OpenAI vision limit


def save_upload(file_bytes: bytes, filename: str, session_id: str) -> tuple[str, str]:
    """Save uploaded file and return (document_id, file_path)."""
    doc_id = str(uuid.uuid4())
    session_dir = UPLOAD_DIR / session_id
    session_dir.mkdir(parents=True, exist_ok=True)
    file_path = session_dir / f"{doc_id}_{filename}"
    file_path.write_bytes(file_bytes)
    return doc_id, str(file_path)


def file_to_base64_images(file_path: str) -> list[str]:
    """
    Convert a file (image or PDF) to a list of base64-encoded PNG images.
    Returns list of base64 strings (one per page for PDF, one for images).
    """
    path = Path(file_path)
    suffix = path.suffix.lower()

    if suffix == ".pdf":
        return _pdf_to_base64_images(file_path)
    else:
        return [_image_to_base64(file_path)]


def _image_to_base64(file_path: str) -> str:
    """Open an image, resize if needed, and return base64 PNG."""
    with Image.open(file_path) as img:
        img = img.convert("RGB")
        img.thumbnail(MAX_IMAGE_SIZE, Image.LANCZOS)
        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        return base64.b64encode(buffer.getvalue()).decode("utf-8")


def _pdf_to_base64_images(file_path: str) -> list[str]:
    """Convert each PDF page to a base64 PNG."""
    try:
        from pdf2image import convert_from_path
    except ImportError:
        raise RuntimeError(
            "pdf2image is not installed. Install it with: pip install pdf2image\n"
            "Also ensure poppler is installed on your system."
        )

    pages = convert_from_path(file_path, dpi=200)
    results = []
    for page in pages:
        page.thumbnail(MAX_IMAGE_SIZE, Image.LANCZOS)
        buffer = io.BytesIO()
        page.save(buffer, format="PNG")
        results.append(base64.b64encode(buffer.getvalue()).decode("utf-8"))
    return results


def cleanup_session(session_id: str) -> None:
    """Remove all files for a session."""
    import shutil
    session_dir = UPLOAD_DIR / session_id
    if session_dir.exists():
        shutil.rmtree(session_dir)
