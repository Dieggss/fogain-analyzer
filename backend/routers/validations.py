from fastapi import APIRouter, HTTPException

from ..models.schemas import RunValidationRequest, ValidationResponse
from ..services import openai_service
from .documents import _sessions

router = APIRouter(prefix="/validations", tags=["validations"])


@router.post("/run", response_model=ValidationResponse)
async def run_validation(body: RunValidationRequest):
    """Run cross-document validation for a session."""
    session = _sessions.get(body.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    done_docs = [d for d in session.documents if d.status == "done"]
    if len(done_docs) < 2:
        raise HTTPException(
            status_code=400,
            detail="Se requieren al menos 2 documentos procesados para ejecutar la validación cruzada.",
        )

    # Build payload for OpenAI: each document with its current (edited) fields
    docs_payload = []
    for doc in done_docs:
        fields_dict = {f.field_name: f.value for f in doc.edited_fields}
        # Include extraction notes if available
        notes = doc.extraction.extraction_notes if doc.extraction else ""
        docs_payload.append(
            {
                "document_type": doc.document_type,
                "filename": doc.filename,
                "extraction_notes": notes,
                "fields": fields_dict,
            }
        )

    result = await openai_service.run_cross_validation(
        docs_payload,
        fecha_recepcion_corfo=body.fecha_recepcion_corfo,
        numero_expediente=body.numero_expediente,
    )
    return result
