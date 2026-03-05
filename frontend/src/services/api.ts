import type {
  DocumentRecord,
  FieldUpdate,
  SessionState,
  ValidationResponse,
} from "../types";

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      message = err.detail ?? JSON.stringify(err);
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  createSession(): Promise<{ session_id: string }> {
    return request("/documents/session", { method: "POST" });
  },

  getSession(sessionId: string): Promise<SessionState> {
    return request(`/documents/session/${sessionId}`);
  },

  uploadDocument(
    sessionId: string,
    documentType: string,
    file: File
  ): Promise<DocumentRecord> {
    const form = new FormData();
    form.append("session_id", sessionId);
    form.append("document_type", documentType);
    form.append("file", file);
    return request("/documents/upload", { method: "POST", body: form });
  },

  updateFields(
    documentId: string,
    fields: FieldUpdate[]
  ): Promise<{ ok: boolean; field_count: number }> {
    return request("/documents/fields", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document_id: documentId, fields }),
    });
  },

  deleteDocument(documentId: string): Promise<{ ok: boolean }> {
    return request(`/documents/${documentId}`, { method: "DELETE" });
  },

  runValidation(
    sessionId: string,
    metadata: { numero_expediente?: string; fecha_recepcion_corfo?: string } = {}
  ): Promise<ValidationResponse> {
    return request("/validations/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, ...metadata }),
    });
  },

  getDocumentPreview(documentId: string): Promise<{ images: string[]; page_count: number }> {
    return request(`/documents/${documentId}/preview`);
  },

  exportSession(sessionId: string): Promise<unknown> {
    return request(`/documents/session/${sessionId}/export`);
  },

  importSession(data: unknown): Promise<{ session_id: string }> {
    return request("/documents/session/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  },
};
