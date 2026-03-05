import type { ValidationSummary } from "../types";

interface Props {
  summary: ValidationSummary;
}

export function SummaryCards({ summary }: Props) {
  const cards = [
    { label: "Total", value: summary.total, color: "#1d4ed8", bg: "#dbeafe" },
    { label: "OK", value: summary.ok, color: "#15803d", bg: "#dcfce7" },
    { label: "REVISAR", value: summary.revisiones, color: "#b45309", bg: "#fef3c7" },
    { label: "ERROR", value: summary.errors, color: "#b91c1c", bg: "#fee2e2" },
  ];

  return (
    <div className="summary-cards">
      {cards.map((c) => (
        <div
          key={c.label}
          className="summary-card"
          style={{ borderColor: c.color, background: c.bg }}
        >
          <span className="summary-card__value" style={{ color: c.color }}>
            {c.value}
          </span>
          <span className="summary-card__label">{c.label}</span>
        </div>
      ))}
    </div>
  );
}
