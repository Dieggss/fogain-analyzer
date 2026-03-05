import { useState } from "react";
import type { SuggestedObservation, ValidationItem, ValidationResponse, ValidationResult } from "../types";
import { SummaryCards } from "./SummaryCards";
import { IconExport } from "./Icons";

interface Props {
  results: ValidationResponse;
  editedObservations: string[];
  onObservationChange: (index: number, text: string) => void;
  onExportPdf: () => void;
  isExporting: boolean;
}

const RESULT_ICON: Record<ValidationResult, string> = {
  ok: "✓",
  revisar: "⚠",
  error: "✕",
};

const RESULT_CLASS: Record<ValidationResult, string> = {
  ok: "result-ok",
  revisar: "result-revisar",
  error: "result-error",
};

const RESULT_LABEL: Record<ValidationResult, string> = {
  ok: "OK",
  revisar: "REVISAR",
  error: "ERROR",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button className="btn btn--secondary btn--sm" onClick={handleCopy}>
      {copied ? "¡Copiado!" : "Copiar"}
    </button>
  );
}

function ValidationCard({ item }: { item: ValidationItem }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={`validation-card ${RESULT_CLASS[item.result]}`}>
      <div className="validation-card__header" onClick={() => setExpanded((p) => !p)}>
        <span className={`result-badge ${RESULT_CLASS[item.result]}`}>
          {RESULT_ICON[item.result]}
        </span>
        <span className="validation-name">{item.name}</span>
        <span className={`result-label-chip ${RESULT_CLASS[item.result]}`}>
          {RESULT_LABEL[item.result]}
        </span>
        <span className="validation-toggle">{expanded ? "▲" : "▼"}</span>
      </div>

      {expanded && (
        <div className="validation-card__body">
          <p className="validation-description">{item.description}</p>
          <p className="validation-detail">{item.detail}</p>
          {item.documents_involved.length > 0 && (
            <div className="validation-tags">
              <span className="tags-label">Documentos:</span>
              {item.documents_involved.map((d) => (
                <span key={d} className="tag tag--doc">{d}</span>
              ))}
            </div>
          )}
          {item.field_references.length > 0 && (
            <div className="validation-tags">
              <span className="tags-label">Campos:</span>
              {item.field_references.map((f) => (
                <span key={f} className="tag tag--field">{f}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ObservationCard({
  obs,
  editedText,
  onChange,
}: {
  obs: SuggestedObservation;
  editedText: string;
  onChange: (text: string) => void;
}) {
  const cls = obs.severity === "error" ? "result-error" : "result-revisar";
  return (
    <div className={`observation-card ${cls}`}>
      <div className="observation-card__header">
        <span className="obs-field">{obs.field}</span>
        <span className={`obs-severity ${cls}`}>
          {obs.severity === "error" ? "ERROR" : "REVISAR"}
        </span>
        <CopyButton text={editedText} />
      </div>
      <textarea
        className="obs-textarea"
        value={editedText}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
      />
    </div>
  );
}

export function ValidationResults({
  results,
  editedObservations,
  onObservationChange,
  onExportPdf,
  isExporting,
}: Props) {
  const [filter, setFilter] = useState<ValidationResult | "all">("all");

  const filtered =
    filter === "all"
      ? results.validations
      : results.validations.filter((v) => v.result === filter);

  return (
    <div className="validation-results">
      <div className="validation-results__header">
        <h2 className="section-title">Resultados de Validación</h2>
        <button className="btn btn--primary" onClick={onExportPdf} disabled={isExporting}>
          <IconExport size={15} color="#fff" />
          {isExporting ? "Exportando…" : "Exportar Informe PDF"}
        </button>
      </div>

      <SummaryCards summary={results.summary} />

      {/* Filter bar */}
      <div className="filter-bar">
        {(["all", "ok", "revisar", "error"] as const).map((f) => (
          <button
            key={f}
            className={`filter-btn ${filter === f ? "filter-btn--active" : ""}`}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "Todos" : f === "ok" ? "OK" : f === "revisar" ? "REVISAR" : "ERROR"}
          </button>
        ))}
      </div>

      {/* Validation list */}
      <div className="validation-list">
        {filtered.map((item) => (
          <ValidationCard key={item.id} item={item} />
        ))}
        {filtered.length === 0 && (
          <p className="empty-msg">No hay validaciones en esta categoría.</p>
        )}
      </div>

      {/* Editable observations */}
      {results.suggested_observations.length > 0 && (
        <div className="observations-section">
          <h3 className="observations-title">Observaciones Sugeridas</h3>
          <p className="observations-subtitle">
            Textos generados por IA — edítalos antes de enviarlos a la institución financiera.
          </p>
          {results.suggested_observations.map((obs, i) => (
            <ObservationCard
              key={i}
              obs={obs}
              editedText={editedObservations[i] ?? obs.suggested_text}
              onChange={(text) => onObservationChange(i, text)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
