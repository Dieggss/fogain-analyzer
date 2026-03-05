import { useRef } from "react";

interface Props {
  numeroExpediente: string;
  fechaRecepcionCorfo: string;
  revisorName: string;
  onChangeNumero: (v: string) => void;
  onChangeFecha: (v: string) => void;
  onChangeRevisor: (v: string) => void;
  onSave: () => void;
  onLoad: (file: File) => void;
  canSave: boolean;
}

export function ExpedienteMetadata({
  numeroExpediente,
  fechaRecepcionCorfo,
  revisorName,
  onChangeNumero,
  onChangeFecha,
  onChangeRevisor,
  onSave,
  onLoad,
  canSave,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="metadata-card">
      <div className="metadata-card__header">
        <h2 className="section-title">Datos del Expediente</h2>
        <div className="metadata-actions">
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) { onLoad(f); e.target.value = ""; }
            }}
          />
          <button className="btn btn--secondary btn--sm" onClick={() => fileRef.current?.click()}>
            ↑ Cargar expediente
          </button>
          <button className="btn btn--secondary btn--sm" onClick={onSave} disabled={!canSave}>
            ↓ Guardar expediente
          </button>
        </div>
      </div>

      <div className="metadata-grid">
        <div className="metadata-field">
          <label className="field-label">Número de expediente</label>
          <input
            className="metadata-input"
            placeholder="Ej: EXP-2024-001"
            value={numeroExpediente}
            onChange={(e) => onChangeNumero(e.target.value)}
          />
        </div>
        <div className="metadata-field">
          <label className="field-label">
            Fecha de recepción CORFO
            <span className="metadata-required"> * necesaria para V16</span>
          </label>
          <input
            type="date"
            className="metadata-input"
            value={fechaRecepcionCorfo}
            onChange={(e) => onChangeFecha(e.target.value)}
          />
        </div>
        <div className="metadata-field">
          <label className="field-label">Nombre del revisor</label>
          <input
            className="metadata-input"
            placeholder="Ej: Juan Pérez"
            value={revisorName}
            onChange={(e) => onChangeRevisor(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
