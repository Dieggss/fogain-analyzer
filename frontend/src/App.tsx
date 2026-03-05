import { useEffect, useRef, useState } from "react";
import { DocumentUploader } from "./components/DocumentUploader";
import { EditableFieldsPanel } from "./components/EditableFieldsPanel";
import { ValidationResults } from "./components/ValidationResults";
import { ExpedienteMetadata } from "./components/ExpedienteMetadata";
import { FieldsComparator } from "./components/FieldsComparator";
import { IconClipboard, IconFolderOpen, IconShield } from "./components/Icons";
import { api } from "./services/api";
import type { DocumentRecord, ExpedienteMetadata as MetadataType, FieldUpdate, ValidationResponse } from "./types";
import "./styles.css";

export default function App() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [validationResults, setValidationResults] = useState<ValidationResponse | null>(null);
  const [editedObservations, setEditedObservations] = useState<string[]>([]);
  const [metadata, setMetadata] = useState<MetadataType>({
    numeroExpediente: "",
    fechaRecepcionCorfo: "",
    revisorName: "",
  });
  const [error, setError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.createSession().then(({ session_id }) => setSessionId(session_id));
  }, []);

  async function handleUpload(file: File, documentType: string) {
    if (!sessionId) return;
    setIsUploading(true);
    setError(null);
    try {
      const doc = await api.uploadDocument(sessionId, documentType, file);
      setDocuments((prev) => [...prev, doc]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al subir el documento");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSaveFields(documentId: string, fields: FieldUpdate[]) {
    try {
      await api.updateFields(documentId, fields);
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.document_id !== documentId) return doc;
          return {
            ...doc,
            edited_fields: fields.map((f) => ({
              field_name: f.field_name,
              value: f.value,
              confidence: f.confidence ?? "medium",
              verified: f.verified ?? false,
              user_note: f.user_note ?? null,
            })),
          };
        })
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al guardar cambios");
    }
  }

  async function handleDeleteDocument(documentId: string) {
    try {
      await api.deleteDocument(documentId);
      setDocuments((prev) => prev.filter((d) => d.document_id !== documentId));
      setValidationResults(null);
      setEditedObservations([]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al eliminar documento");
    }
  }

  async function handleRunValidation() {
    if (!sessionId) return;
    setIsValidating(true);
    setError(null);
    try {
      const results = await api.runValidation(sessionId, {
        numero_expediente: metadata.numeroExpediente || undefined,
        fecha_recepcion_corfo: metadata.fechaRecepcionCorfo || undefined,
      });
      setValidationResults(results);
      setEditedObservations(results.suggested_observations.map((o) => o.suggested_text));
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al ejecutar validación");
    } finally {
      setIsValidating(false);
    }
  }

  function handleObservationChange(index: number, text: string) {
    setEditedObservations((prev) => {
      const next = [...prev];
      next[index] = text;
      return next;
    });
  }

  async function handleSaveExpediente() {
    if (!sessionId) return;
    try {
      const sessionData = await api.exportSession(sessionId);
      const payload = {
        ...(sessionData as object),
        _metadata: metadata,
        _exportedAt: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `expediente_${metadata.numeroExpediente || sessionId.slice(0, 8)}_${new Date().toLocaleDateString("es-CL").replace(/\//g, "-")}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al guardar expediente");
    }
  }

  async function handleLoadExpediente(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (parsed._metadata) {
        setMetadata({
          numeroExpediente: parsed._metadata.numeroExpediente || "",
          fechaRecepcionCorfo: parsed._metadata.fechaRecepcionCorfo || "",
          revisorName: parsed._metadata.revisorName || "",
        });
      }

      const { session_id } = await api.importSession({
        session_id: parsed.session_id,
        documents: parsed.documents || [],
      });
      setSessionId(session_id);

      const restored = await api.getSession(session_id);
      setDocuments(restored.documents);
      setValidationResults(null);
      setEditedObservations([]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al cargar expediente");
    }
  }

  async function handleExportPdf() {
    if (!validationResults) return;
    setIsExporting(true);
    try {
      const html = buildReportHtml(validationResults, documents, editedObservations, metadata);
      const win = window.open("", "_blank");
      if (!win) throw new Error("El navegador bloqueó la ventana emergente. Permite pop-ups para este sitio.");
      win.document.write(html);
      win.document.close();
      win.focus();
      win.print();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al exportar PDF");
    } finally {
      setIsExporting(false);
    }
  }

  const doneDocs = documents.filter((d) => d.status === "done");
  const canValidate = doneDocs.length >= 2 && !isValidating;

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header__inner">
          <div className="app-header__logo">
            <span className="logo-icon"><IconClipboard size={26} color="#fff" /></span>
            <div>
              <h1 className="app-title">Analizador de Expedientes</h1>
              <p className="app-subtitle">FOGAIN / CORFO · Revisión de Solicitudes de Pago</p>
            </div>
          </div>
          {sessionId && (
            <span className="session-badge">Sesión: {sessionId.slice(0, 8)}…</span>
          )}
        </div>
      </header>

      <main className="app-main">
        {error && (
          <div className="error-banner">
            <span>{error}</span>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}

        {/* Metadata panel — always visible */}
        <section className="section">
          <ExpedienteMetadata
            numeroExpediente={metadata.numeroExpediente}
            fechaRecepcionCorfo={metadata.fechaRecepcionCorfo}
            revisorName={metadata.revisorName}
            onChangeNumero={(v) => setMetadata((m) => ({ ...m, numeroExpediente: v }))}
            onChangeFecha={(v) => setMetadata((m) => ({ ...m, fechaRecepcionCorfo: v }))}
            onChangeRevisor={(v) => setMetadata((m) => ({ ...m, revisorName: v }))}
            onSave={handleSaveExpediente}
            onLoad={handleLoadExpediente}
            canSave={!!sessionId && documents.length > 0}
          />
        </section>

        <section className="section">
          <DocumentUploader onUpload={handleUpload} isUploading={isUploading} />
        </section>

        {documents.length > 0 && (
          <section className="section">
            <div className="section-header">
              <h2 className="section-title">Documentos del Expediente</h2>
              <span className="doc-count">
                {documents.length} documento{documents.length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="documents-list">
              {documents.map((doc) => (
                <EditableFieldsPanel
                  key={doc.document_id}
                  document={doc}
                  onSave={handleSaveFields}
                  onDelete={handleDeleteDocument}
                />
              ))}
            </div>
          </section>
        )}

        {/* Key fields comparator — shows when ≥2 done docs */}
        {doneDocs.length >= 2 && (
          <section className="section">
            <FieldsComparator documents={documents} />
          </section>
        )}

        {/* Validate section */}
        {documents.length > 0 && (
          <section className="section validate-section">
            <button
              className="btn btn--primary btn--lg"
              onClick={handleRunValidation}
              disabled={!canValidate}
            >
              {isValidating ? (
                <><span className="spinner spinner--sm" />Validando expediente…</>
              ) : (
                <><IconShield size={18} color="#fff" />Validar Expediente ({doneDocs.length} doc{doneDocs.length !== 1 ? "s" : ""})</>
              )}
            </button>
            {doneDocs.length < 2 && (
              <p className="validate-hint">
                {doneDocs.length === 0
                  ? "Espera a que termine el análisis de los documentos."
                  : `Necesitas al menos 2 documentos procesados. Tienes ${doneDocs.length}.`}
              </p>
            )}
          </section>
        )}

        {validationResults && (
          <section className="section" ref={resultsRef}>
            <ValidationResults
              results={validationResults}
              editedObservations={editedObservations}
              onObservationChange={handleObservationChange}
              onExportPdf={handleExportPdf}
              isExporting={isExporting}
            />
          </section>
        )}

        {documents.length === 0 && !isUploading && (
          <div className="empty-state">
            <div className="empty-state__icon"><IconFolderOpen size={56} color="#93c5fd" /></div>
            <h3>Sube el primer documento del expediente</h3>
            <p>Selecciona el tipo de documento y carga el archivo para iniciar el análisis con IA.</p>
          </div>
        )}
      </main>
    </div>
  );
}

// ─── PDF Report ───────────────────────────────────────────────────────────────

function buildReportHtml(
  results: ValidationResponse,
  docs: DocumentRecord[],
  editedObservations: string[],
  metadata: MetadataType,
): string {
  const RESULT_COLOR = { ok: "#15803d", revisar: "#b45309", error: "#b91c1c" };
  const RESULT_LABEL = { ok: "OK", revisar: "REVISAR", error: "ERROR" };

  const doneDocs = docs.filter((d) => d.status === "done");

  const docRows = doneDocs.map((d) => `
    <tr>
      <td>${d.document_type}</td>
      <td>${d.filename}</td>
      <td>${d.edited_fields.filter((f) => f.verified).length} / ${d.edited_fields.length} verificados</td>
    </tr>`).join("");

  const fieldsSections = doneDocs.map((d) => `
    <h3 style="margin-top:16px;color:#1d4ed8">${d.document_type}</h3>
    <table>
      <thead><tr><th>Campo</th><th>Valor</th><th>Verificado</th></tr></thead>
      <tbody>${d.edited_fields.map((f) => `
        <tr>
          <td>${f.field_name}</td>
          <td>${f.value}</td>
          <td style="text-align:center">${f.verified ? "✓" : ""}</td>
        </tr>`).join("")}
      </tbody>
    </table>`).join("");

  const validationRows = results.validations.map((v) => `
    <tr>
      <td style="color:${RESULT_COLOR[v.result]};font-weight:700">${RESULT_LABEL[v.result]}</td>
      <td>${v.name}</td>
      <td>${v.detail}</td>
    </tr>`).join("");

  const obsRows = results.suggested_observations.map((obs, i) => {
    const text = editedObservations[i] ?? obs.suggested_text;
    const color = obs.severity === "error" ? RESULT_COLOR.error : RESULT_COLOR.revisar;
    return `
    <div style="border-left:4px solid ${color};padding:8px 12px;margin-bottom:12px;background:#fafafa">
      <strong>${obs.field}</strong>
      <p style="margin:6px 0 0">${text}</p>
    </div>`;
  }).join("");

  const metaRows = [
    metadata.numeroExpediente && `<tr><td><strong>N° Expediente</strong></td><td>${metadata.numeroExpediente}</td></tr>`,
    metadata.fechaRecepcionCorfo && `<tr><td><strong>Fecha recepción CORFO</strong></td><td>${metadata.fechaRecepcionCorfo}</td></tr>`,
  ].filter(Boolean).join("");

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<title>Informe de Revisión FOGAIN/CORFO${metadata.numeroExpediente ? " · " + metadata.numeroExpediente : ""}</title>
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; color: #111; padding: 28px; }
  h1 { color: #1d4ed8; font-size: 18px; margin-bottom: 4px; }
  h2 { color: #0f172a; font-size: 14px; margin: 20px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; }
  th { background: #dbeafe; padding: 5px 8px; text-align: left; font-size: 11px; }
  td { padding: 5px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  .summary { display: flex; gap: 16px; margin: 12px 0; }
  .card { padding: 10px 18px; border-radius: 6px; text-align: center; border: 2px solid; }
  .card__val { font-size: 26px; font-weight: 800; display: block; }
  .card__lbl { font-size: 11px; font-weight: 600; }
  .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<h1>Informe de Revisión de Expediente</h1>
<p style="color:#475569;margin:0">FOGAIN / CORFO · Solicitud de Pago de Cobertura</p>
<p style="color:#94a3b8;font-size:11px">Fecha: ${new Date().toLocaleDateString("es-CL", { day:"2-digit", month:"long", year:"numeric" })}</p>

${metaRows ? `<table style="margin-top:10px"><tbody>${metaRows}</tbody></table>` : ""}

<h2>1. Documentos Analizados</h2>
<table>
  <thead><tr><th>Tipo</th><th>Archivo</th><th>Campos verificados</th></tr></thead>
  <tbody>${docRows}</tbody>
</table>

<h2>2. Resumen de Validaciones</h2>
<div class="summary">
  <div class="card" style="border-color:#1d4ed8;background:#dbeafe">
    <span class="card__val" style="color:#1d4ed8">${results.summary.total}</span>
    <span class="card__lbl">Total</span>
  </div>
  <div class="card" style="border-color:#15803d;background:#dcfce7">
    <span class="card__val" style="color:#15803d">${results.summary.ok}</span>
    <span class="card__lbl">OK</span>
  </div>
  <div class="card" style="border-color:#b45309;background:#fef3c7">
    <span class="card__val" style="color:#b45309">${results.summary.revisiones}</span>
    <span class="card__lbl">REVISAR</span>
  </div>
  <div class="card" style="border-color:#b91c1c;background:#fee2e2">
    <span class="card__val" style="color:#b91c1c">${results.summary.errors}</span>
    <span class="card__lbl">ERROR</span>
  </div>
</div>

<h2>3. Detalle de Validaciones</h2>
<table>
  <thead><tr><th style="width:80px">Resultado</th><th>Validación</th><th>Detalle</th></tr></thead>
  <tbody>${validationRows}</tbody>
</table>

<h2>4. Campos Extraídos por Documento</h2>
${fieldsSections}

${results.suggested_observations.length > 0 ? `
<h2>5. Observaciones para la Institución Financiera</h2>
${obsRows}` : ""}

<div class="footer">
  <span>Revisado por: <strong>${metadata.revisorName || "___________________________"}</strong></span>
  <span>Firma: ___________________________</span>
  <span>Fecha: ${new Date().toLocaleDateString("es-CL")}</span>
</div>
<p style="font-size:10px;color:#94a3b8;margin-top:12px">
  Este informe fue generado con asistencia de IA. La IA NO modifica el sistema CORFO.
  Toda decisión final es responsabilidad del revisor.
</p>
</body>
</html>`;
}
