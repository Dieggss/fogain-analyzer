import { useRef, useState } from "react";
import { DOCUMENT_TYPES } from "../types";
import type { DocumentTypeName } from "../types";
import { IconUpload } from "./Icons";

interface Props {
  onUpload: (file: File, documentType: string) => void;
  isUploading: boolean;
}

export function DocumentUploader({ onUpload, isUploading }: Props) {
  const [selectedType, setSelectedType] = useState<DocumentTypeName>(DOCUMENT_TYPES[0]);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    onUpload(files[0], selectedType);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div className="uploader-card">
      <h2 className="section-title">Agregar Documento</h2>

      <label className="field-label">Tipo de documento</label>
      <select
        className="select-input"
        value={selectedType}
        onChange={(e) => setSelectedType(e.target.value as DocumentTypeName)}
        disabled={isUploading}
      >
        {DOCUMENT_TYPES.map((t) => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>

      <div
        className={`drop-zone ${dragOver ? "drop-zone--active" : ""} ${isUploading ? "drop-zone--disabled" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => !isUploading && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.tiff,.tif,.pdf"
          style={{ display: "none" }}
          onChange={(e) => handleFiles(e.target.files)}
          disabled={isUploading}
        />
        {isUploading ? (
          <div className="drop-zone__uploading">
            <div className="spinner" />
            <span>Analizando con IA…</span>
          </div>
        ) : (
          <>
            <div className="drop-zone__icon">
              <IconUpload size={40} color="#93c5fd" />
            </div>
            <p className="drop-zone__text">
              Arrastra aquí o <span className="link-text">haz clic para seleccionar</span>
            </p>
            <p className="drop-zone__hint">JPG, PNG, TIFF, PDF · máx. 10 MB</p>
          </>
        )}
      </div>
    </div>
  );
}
