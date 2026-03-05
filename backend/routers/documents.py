import uuid
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from ..models.schemas import (
    DocumentRecord,
    ExtractedField,
    FieldsUpdateRequest,
    SessionState,
)
from ..services import file_service, openai_service

router = APIRouter(prefix="/documents", tags=["documents"])

# In-memory session store: session_id -> SessionState
_sessions: dict[str, SessionState] = {}

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/tiff",
    "application/pdf",
}

MAX_FILE_BYTES = int(__import__("os").environ.get("MAX_FILE_SIZE_MB", "10")) * 1024 * 1024


def get_session(session_id: str) -> SessionState:
    if session_id not in _sessions:
        _sessions[session_id] = SessionState(session_id=session_id)
    return _sessions[session_id]


@router.post("/session")
async def create_session():
    """Create a new analysis session and return its ID."""
    session_id = str(uuid.uuid4())
    _sessions[session_id] = SessionState(session_id=session_id)
    return {"session_id": session_id}


@router.get("/session/{session_id}")
async def get_session_state(session_id: str):
    """Return the full session state."""
    session = get_session(session_id)
    return session.model_dump()


@router.post("/upload")
async def upload_document(
    session_id: str = Form(...),
    document_type: str = Form(...),
    file: UploadFile = File(...),
):
    """Upload a document and trigger AI field extraction."""
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type: {file.content_type}. Allowed: JPEG, PNG, TIFF, PDF.",
        )

    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds maximum allowed size.")

    session = get_session(session_id)

    # Save file
    doc_id, file_path = file_service.save_upload(file_bytes, file.filename or "doc", session_id)

    # Register document in session
    doc = DocumentRecord(
        document_id=doc_id,
        document_type=document_type,
        filename=file.filename or "doc",
        file_path=file_path,
        status="processing",
    )
    session.documents.append(doc)

    # Convert to images and extract
    try:
        images = file_service.file_to_base64_images(file_path)
        extraction = await openai_service.extract_fields_from_images(
            images, document_type, file.filename or "doc"
        )
        doc.extraction = extraction
        doc.status = "done"

        # Initialise edited_fields from extraction
        doc.edited_fields = [
            ExtractedField(
                field_name=k,
                value=str(v) if v is not None else "",
                confidence=extraction.confidence,
            )
            for k, v in extraction.fields.items()
        ]
    except Exception as exc:
        doc.status = "error"
        doc.error_message = str(exc)

    return doc.model_dump()


@router.put("/fields")
async def update_fields(body: FieldsUpdateRequest):
    """Update edited fields for a document (user edits)."""
    # Find the session that contains this document
    session = None
    doc = None
    for s in _sessions.values():
        for d in s.documents:
            if d.document_id == body.document_id:
                session = s
                doc = d
                break
        if doc:
            break

    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    # Build a lookup of existing fields
    existing: dict[str, ExtractedField] = {f.field_name: f for f in doc.edited_fields}

    for update in body.fields:
        if update.field_name in existing:
            field = existing[update.field_name]
            field.value = update.value
            if update.confidence is not None:
                field.confidence = update.confidence
            if update.verified is not None:
                field.verified = update.verified
            if update.user_note is not None:
                field.user_note = update.user_note
        else:
            # New field added by user
            existing[update.field_name] = ExtractedField(
                field_name=update.field_name,
                value=update.value,
                confidence=update.confidence or "medium",
                verified=update.verified or False,
                user_note=update.user_note,
            )

    doc.edited_fields = list(existing.values())
    return {"ok": True, "field_count": len(doc.edited_fields)}


@router.delete("/{document_id}")
async def delete_document(document_id: str):
    """Remove a document from its session."""
    for session in _sessions.values():
        for i, doc in enumerate(session.documents):
            if doc.document_id == document_id:
                session.documents.pop(i)
                return {"ok": True}
    raise HTTPException(status_code=404, detail="Document not found.")


@router.get("/{document_id}/preview")
async def get_document_preview(document_id: str):
    """Return base64 page images for a document."""
    doc = None
    for s in _sessions.values():
        for d in s.documents:
            if d.document_id == document_id:
                doc = d
                break
        if doc:
            break
    if doc is None:
        raise HTTPException(status_code=404, detail="Documento no encontrado.")
    try:
        images = file_service.file_to_base64_images(doc.file_path)
        return {"images": images, "page_count": len(images)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Vista previa no disponible: {exc}")


@router.get("/session/{session_id}/export")
async def export_session_data(session_id: str):
    """Export the full session as JSON."""
    session = _sessions.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Sesión no encontrada.")
    return session.model_dump()


@router.post("/session/import")
async def import_session_data(body: dict):
    """Create a new session from previously exported JSON data."""
    try:
        documents = [DocumentRecord(**d) for d in body.get("documents", [])]
        new_id = str(uuid.uuid4())
        _sessions[new_id] = SessionState(session_id=new_id, documents=documents)
        return {"session_id": new_id}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Datos inválidos: {exc}")
