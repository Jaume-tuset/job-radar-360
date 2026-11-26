/** Gráficos SVG sin dependencias. Se escalan al ancho del contenedor y muestran el valor al pasar el ratón. */

export interface Point {
  label: string;
  value: number | null;
}

export function BarChart({ data, unit = "", ariaLabel, height = 160 }: { data: Point[]; unit?: string; ariaLabel: string; height?: number }) {
  const W = 640;
  const H = height;
  const max = Math.max(1, ...data.map((d) => d.value ?? 0));
  const slot = data.length ? W / data.length : W;
  if (!data.length) return <p className="text-sm text-muted">Sin datos todavía.</p>;
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="h-44 w-full" role="img" aria-label={ariaLabel}>
      {data.map((d, i) => {
        const h = d.value ? (d.value / max) * H : 0;
        const bw = slot * 0.6;
        const x = i * slot + (slot - bw) / 2;
        return (
          <g key={`${d.label}-${i}`}>
            <rect x={x} y={H - h} width={bw} height={Math.max(h, d.value ? 2 : 0)} rx={4} fill="var(--color-accent)" opacity={d.value ? 0.9 : 0.15}>
              <title>{`${d.label}: ${d.value ?? 0}${unit}`}</title>
            </rect>
            <text x={x + bw / 2} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--color-faint)">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function LineChart({ data, unit = "", ariaLabel, height = 170 }: { data: Point[]; unit?: string; ariaLabel: string; height?: number }) {
  const W = 640;
  const H = height;
  const pad = 14;
  const vals = data.map((d) => d.value).filter((v): v is number => v != null);
  if (!vals.length) return <p className="text-sm text-muted">Sin datos todavía.</p>;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i: number) => (data.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (data.length - 1));
  const y = (v: number) => H - pad - ((v - min) / span) * (H - pad * 2);
  const path = data
    .map((d, i) => (d.value == null ? null : `${x(i)},${y(d.value)}`))
    .filter(Boolean)
    .map((p, i) => (i === 0 ? `M${p}` : `L${p}`))
    .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="h-48 w-full" role="img" aria-label={ariaLabel}>
      <path d={path} fill="none" stroke="var(--color-accent)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) =>
        d.value == null ? null : (
          <g key={`${d.label}-${i}`}>
            <circle cx={x(i)} cy={y(d.value)} r={4.5} fill="var(--color-panel)" stroke="var(--color-accent)" strokeWidth={2}>
              <title>{`${d.label}: ${d.value}${unit}`}</title>
            </circle>
            <text x={x(i)} y={H + 16} textAnchor="middle" fontSize="11" fill="var(--color-faint)">{d.label}</text>
          </g>
        ),
      )}
    </svg>
  );
}
