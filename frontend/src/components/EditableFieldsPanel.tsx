import { useEffect, useRef, useState } from "react";
import type { ConfidenceLevel, DocumentRecord, ExtractedField, FieldUpdate } from "../types";
import { IconClose, IconInfo, IconNote, IconSave } from "./Icons";
import { api } from "../services/api";
import { isRutField, validateRut } from "../utils/rut";

interface Props {
  document: DocumentRecord;
  onSave: (documentId: string, fields: FieldUpdate[]) => void;
  onDelete: (documentId: string) => void;
}

const CONFIDENCE_COLOR: Record<ConfidenceLevel, string> = {
  high: "#22c55e",
  medium: "#f59e0b",
  low: "#ef4444",
};
const CONFIDENCE_LABEL: Record<ConfidenceLevel, string> = {
  high: "Alta",
  medium: "Media",
  low: "Baja",
};

type LocalField = ExtractedField & { _dirty: boolean; _new: boolean };

function toLocal(fields: ExtractedField[]): LocalField[] {
  return fields.map((f) => ({ ...f, _dirty: false, _new: false }));
}

export function EditableFieldsPanel({ document: doc, onSave, onDelete }: Props) {
  const [fields, setFields] = useState<LocalField[]>(toLocal(doc.edited_fields));
  const [saving, setSaving] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [newFieldName, setNewFieldName] = useState("");
  const [previewImages, setPreviewImages] = useState<string[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setFields(toLocal(doc.edited_fields));
  }, [doc.edited_fields]);

  function update(index: number, patch: Partial<LocalField>) {
    setFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, ...patch, _dirty: true } : f))
    );
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>, index: number) {
    if (e.key === "Tab") {
      e.preventDefault();
      const keys = Object.keys(inputRefs.current);
      const next = keys[index + 1] ?? keys[0];
      inputRefs.current[next]?.focus();
    }
  }

  function addField() {
    const name = newFieldName.trim();
    if (!name) return;
    if (fields.some((f) => f.field_name === name)) return;
    setFields((prev) => [
      ...prev,
      { field_name: name, value: "", confidence: "medium", verified: false, user_note: null, _dirty: true, _new: true },
    ]);
    setNewFieldName("");
  }

  function removeField(index: number) {
    setFields((prev) => prev.filter((_, i) => i !== index));
  }

  function toggleNote(fieldName: string) {
    setExpandedNotes((prev) => {
      const next = new Set(prev);
      next.has(fieldName) ? next.delete(fieldName) : next.add(fieldName);
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    const updates: FieldUpdate[] = fields.map((f) => ({
      field_name: f.field_name,
      value: f.value,
      confidence: f.confidence,
      verified: f.verified,
      user_note: f.user_note ?? undefined,
    }));
    await onSave(doc.document_id, updates);
    setFields((prev) => prev.map((f) => ({ ...f, _dirty: false })));
    setSaving(false);
  }

  async function togglePreview() {
    if (previewImages !== null) {
      setPreviewImages(null);
      setPreviewError(false);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(false);
    try {
      const { images } = await api.getDocumentPreview(doc.document_id);
      setPreviewImages(images);
    } catch {
      setPreviewError(true);
      setPreviewImages([]);
    } finally {
      setPreviewLoading(false);
    }
  }

  const hasDirty = fields.some((f) => f._dirty);
  const verifiedCount = fields.filter((f) => f.verified).length;

  if (doc.status === "processing") {
    return (
      <div className="fields-panel fields-panel--loading">
        <div className="fields-panel__header">
          <span className="doc-type-badge">{doc.document_type}</span>
          <span className="doc-filename">{doc.filename}</span>
        </div>
        <div className="skeleton-loader">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="skeleton-row">
              <div className="skeleton skeleton--label" />
              <div className="skeleton skeleton--value" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (doc.status === "error") {
    return (
      <div className="fields-panel fields-panel--error">
        <div className="fields-panel__header">
          <span className="doc-type-badge doc-type-badge--error">{doc.document_type}</span>
          <span className="doc-filename">{doc.filename}</span>
          <button className="btn-icon btn-icon--danger" onClick={() => onDelete(doc.document_id)} title="Eliminar">
            <IconClose size={14} />
          </button>
        </div>
        <p className="error-msg">Error: {doc.error_message}</p>
      </div>
    );
  }

  return (
    <div className="fields-panel">
      <div className="fields-panel__header">
        <div className="fields-panel__header-left">
          <span className="doc-type-badge">{doc.document_type}</span>
          <span className="doc-filename">{doc.filename}</span>
          {doc.extraction && (
            <span className="detected-type">
              Detectado: <em>{doc.extraction.document_type_detected}</em>
            </span>
          )}
        </div>
        <div className="fields-panel__header-right">
          <span className="verified-count">{verifiedCount}/{fields.length} verificados</span>
          <button
            className={`btn btn--secondary btn--sm${previewImages !== null ? " btn--active-preview" : ""}`}
            onClick={togglePreview}
            disabled={previewLoading}
          >
            {previewLoading ? "Cargando…" : previewImages !== null ? "Ocultar doc." : "Ver doc."}
          </button>
          {hasDirty && (
            <button className="btn btn--primary btn--sm" onClick={handleSave} disabled={saving}>
              <IconSave size={13} color="#fff" />
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          )}
          <button className="btn-icon btn-icon--danger" onClick={() => onDelete(doc.document_id)} title="Eliminar documento">
            <IconClose size={14} />
          </button>
        </div>
      </div>

      {doc.extraction?.extraction_notes && (
        <div className="extraction-notes">
          <IconInfo size={14} color="#b45309" />
          {doc.extraction.extraction_notes}
        </div>
      )}

      {/* Document preview panel */}
      {previewImages !== null && (
        <div className="preview-panel">
          <div className="preview-panel__header">
            <span className="preview-panel__title">
              Vista previa · {previewImages.length} página{previewImages.length !== 1 ? "s" : ""}
            </span>
          </div>
          {previewError ? (
            <p className="preview-error">Vista previa no disponible para este documento.</p>
          ) : (
            <div className="preview-scroll">
              {previewImages.map((img, idx) => (
                <img
                  key={idx}
                  src={`data:image/png;base64,${img}`}
                  alt={`Página ${idx + 1}`}
                  className="preview-img"
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="fields-table-wrapper">
        <table className="fields-table">
          <thead>
            <tr>
              <th style={{ width: 24 }}></th>
              <th>Campo</th>
              <th>Valor extraído / editado</th>
              <th style={{ width: 80 }}>Conf.</th>
              <th style={{ width: 90 }}>Verificado</th>
              <th style={{ width: 36 }}></th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field, i) => {
              const isRut = isRutField(field.field_name);
              const rutInvalid = isRut && field.value.length > 0 && !validateRut(field.value);
              return (
                <>
                  <tr
                    key={field.field_name}
                    className={`fields-row ${field.verified ? "fields-row--verified" : ""} ${field._dirty ? "fields-row--dirty" : ""}`}
                  >
                    <td>
                      <span
                        className="conf-dot"
                        style={{ background: CONFIDENCE_COLOR[field.confidence] }}
                        title={CONFIDENCE_LABEL[field.confidence]}
                      />
                    </td>
                    <td>
                      <input
                        className="field-name-input"
                        value={field.field_name}
                        onChange={(e) => update(i, { field_name: e.target.value })}
                      />
                    </td>
                    <td>
                      <div className="field-value-cell">
                        <input
                          ref={(el) => { inputRefs.current[`val-${i}`] = el; }}
                          className={`field-value-input${rutInvalid ? " rut-invalid-input" : ""}`}
                          value={field.value}
                          onChange={(e) => update(i, { value: e.target.value })}
                          onKeyDown={(e) => handleKeyDown(e, i)}
                        />
                        {rutInvalid && (
                          <em className="rut-warning-icon" title="RUT inválido: verifique el dígito verificador">⚠</em>
                        )}
                      </div>
                    </td>
                    <td>
                      <select
                        className="conf-select"
                        value={field.confidence}
                        onChange={(e) => update(i, { confidence: e.target.value as ConfidenceLevel })}
                      >
                        <option value="high">Alta</option>
                        <option value="medium">Media</option>
                        <option value="low">Baja</option>
                      </select>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        className="verified-checkbox"
                        checked={field.verified}
                        onChange={(e) => update(i, { verified: e.target.checked })}
                      />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="btn-icon" title="Agregar nota" onClick={() => toggleNote(field.field_name)}>
                          <IconNote size={14} />
                        </button>
                        <button className="btn-icon btn-icon--danger" title="Eliminar campo" onClick={() => removeField(i)}>
                          <IconClose size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {expandedNotes.has(field.field_name) && (
                    <tr key={`note-${field.field_name}`} className="note-row">
                      <td colSpan={6}>
                        <input
                          className="note-input"
                          placeholder="Nota del revisor…"
                          value={field.user_note ?? ""}
                          onChange={(e) => update(i, { user_note: e.target.value || null, _dirty: true })}
                        />
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="add-field-row">
        <input
          className="new-field-input"
          placeholder="Nombre del nuevo campo…"
          value={newFieldName}
          onChange={(e) => setNewFieldName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addField()}
        />
        <button className="btn btn--secondary btn--sm" onClick={addField}>
          + Agregar campo
        </button>
      </div>
    </div>
  );
}
