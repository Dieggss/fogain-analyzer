import type { DocumentRecord } from "../types";

interface Props {
  documents: DocumentRecord[];
}

const KEY_FIELDS: { label: string; match: (name: string) => boolean }[] = [
  { label: "N° IFE / IFEL",     match: (n) => /ife|ifel/i.test(n) },
  { label: "N° CORFO",          match: (n) => /corfo/i.test(n) },
  { label: "Nombre Beneficiario", match: (n) => /beneficiario/i.test(n) && /nombre/i.test(n) },
  { label: "RUT Beneficiario",  match: (n) => /rut/i.test(n) && /beneficiario/i.test(n) },
  { label: "Monto Operación",   match: (n) => /monto/i.test(n) && !/letra|comisi[oó]n|requerid/i.test(n) },
  { label: "Tasa Interés",      match: (n) => /tasa/i.test(n) && !/cobertura/i.test(n) },
  { label: "N° Cuotas",        match: (n) => /cuota/i.test(n) && /n[uú]m|numero/i.test(n) },
  { label: "Fecha Mora",        match: (n) => /mora/i.test(n) },
  { label: "Saldo Insoluto",    match: (n) => /saldo/i.test(n) },
  { label: "Fecha Emisión",     match: (n) => /emisi[oó]n/i.test(n) },
];

function findValue(doc: DocumentRecord, match: (name: string) => boolean): string {
  const field = doc.edited_fields.find((f) => match(f.field_name));
  return field?.value || "—";
}

function cellVariant(values: string[]): "match" | "mismatch" | "neutral" {
  const nonEmpty = values.filter((v) => v && v !== "—" && v.toLowerCase() !== "null");
  if (nonEmpty.length < 2) return "neutral";
  const unique = new Set(nonEmpty.map((v) => v.toLowerCase().trim()));
  return unique.size === 1 ? "match" : "mismatch";
}

export function FieldsComparator({ documents }: Props) {
  const done = documents.filter((d) => d.status === "done");
  if (done.length < 2) return null;

  return (
    <div className="comparator-card">
      <h2 className="section-title" style={{ marginBottom: 6 }}>Comparador de Campos Clave</h2>
      <p className="comparator-hint">
        Campos críticos en paralelo — <span style={{ color: "#b45309" }}>amarillo</span> indica discrepancia entre documentos.
      </p>
      <div className="comparator-wrapper">
        <table className="comparator-table">
          <thead>
            <tr>
              <th className="comparator-th comparator-th--field">Campo</th>
              {done.map((d) => (
                <th key={d.document_id} className="comparator-th">{d.document_type}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {KEY_FIELDS.map(({ label, match }) => {
              const values = done.map((d) => findValue(d, match));
              const variant = cellVariant(values);
              return (
                <tr key={label} className={`comparator-row comparator-row--${variant}`}>
                  <td className="comparator-label">{label}</td>
                  {values.map((val, i) => (
                    <td key={i} className={`comparator-cell comparator-cell--${variant}`}>
                      {val}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
