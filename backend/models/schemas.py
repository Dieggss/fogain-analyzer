from pydantic import BaseModel
from typing import Any, Optional
from enum import Enum


class ConfidenceLevel(str, Enum):
    high = "high"
    medium = "medium"
    low = "low"


class ValidationResult(str, Enum):
    ok = "ok"
    revisar = "revisar"
    error = "error"


class DocumentType(str, Enum):
    pagare = "Pagaré"
    anexo1 = "Anexo 1 – Carta Oferta"
    anexo2 = "Anexo 2 – Declaración Jurada"
    anexo5 = "Anexo 5 – Solicitud de Pago"
    cartola = "Cartola / Plan de Pago"
    demanda = "Demanda Judicial"
    liquidacion = "Liquidación del Crédito"
    otro = "Otro"


class ExtractedField(BaseModel):
    field_name: str
    value: str
    confidence: ConfidenceLevel = ConfidenceLevel.medium
    verified: bool = False
    user_note: Optional[str] = None


class ExtractionResult(BaseModel):
    document_type_detected: str
    confidence: ConfidenceLevel
    fields: dict[str, Any]
    extraction_notes: str


class DocumentRecord(BaseModel):
    document_id: str
    document_type: str
    filename: str
    file_path: str
    extraction: Optional[ExtractionResult] = None
    edited_fields: list[ExtractedField] = []
    status: str = "uploaded"  # uploaded | processing | done | error
    error_message: Optional[str] = None


class SessionState(BaseModel):
    session_id: str
    documents: list[DocumentRecord] = []


class FieldUpdate(BaseModel):
    field_name: str
    value: str
    confidence: Optional[ConfidenceLevel] = None
    verified: Optional[bool] = None
    user_note: Optional[str] = None


class FieldsUpdateRequest(BaseModel):
    document_id: str
    fields: list[FieldUpdate]


class ValidationItem(BaseModel):
    id: str
    name: str
    description: str
    result: ValidationResult
    detail: str
    documents_involved: list[str]
    field_references: list[str]


class SuggestedObservation(BaseModel):
    field: str
    severity: str
    suggested_text: str


class ValidationSummary(BaseModel):
    total: int
    ok: int
    revisiones: int
    errors: int


class ValidationResponse(BaseModel):
    validations: list[ValidationItem]
    summary: ValidationSummary
    suggested_observations: list[SuggestedObservation]


class RunValidationRequest(BaseModel):
    session_id: str
    numero_expediente: Optional[str] = None
    fecha_recepcion_corfo: Optional[str] = None
