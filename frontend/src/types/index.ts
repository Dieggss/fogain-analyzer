export type ConfidenceLevel = "high" | "medium" | "low";
export type ValidationResult = "ok" | "revisar" | "error";
export type DocumentStatus = "uploaded" | "processing" | "done" | "error";

export const DOCUMENT_TYPES = [
  "Pagaré",
  "Anexo 1 – Carta Oferta",
  "Anexo 2 – Declaración Jurada",
  "Anexo 5 – Solicitud de Pago",
  "Cartola / Plan de Pago",
  "Demanda Judicial",
  "Liquidación del Crédito",
  "Otro",
] as const;

export type DocumentTypeName = (typeof DOCUMENT_TYPES)[number];

export interface ExtractedField {
  field_name: string;
  value: string;
  confidence: ConfidenceLevel;
  verified: boolean;
  user_note: string | null;
}

export interface ExtractionResult {
  document_type_detected: string;
  confidence: ConfidenceLevel;
  fields: Record<string, string>;
  extraction_notes: string;
}

export interface DocumentRecord {
  document_id: string;
  document_type: string;
  filename: string;
  file_path: string;
  extraction: ExtractionResult | null;
  edited_fields: ExtractedField[];
  status: DocumentStatus;
  error_message: string | null;
}

export interface SessionState {
  session_id: string;
  documents: DocumentRecord[];
}

export interface ValidationItem {
  id: string;
  name: string;
  description: string;
  result: ValidationResult;
  detail: string;
  documents_involved: string[];
  field_references: string[];
}

export interface SuggestedObservation {
  field: string;
  severity: "revisar" | "error";
  suggested_text: string;
}

export interface ValidationSummary {
  total: number;
  ok: number;
  revisiones: number;
  errors: number;
}

export interface ValidationResponse {
  validations: ValidationItem[];
  summary: ValidationSummary;
  suggested_observations: SuggestedObservation[];
}

export interface FieldUpdate {
  field_name: string;
  value: string;
  confidence?: ConfidenceLevel;
  verified?: boolean;
  user_note?: string;
}

export interface ExpedienteMetadata {
  numeroExpediente: string;
  fechaRecepcionCorfo: string;
  revisorName: string;
}
