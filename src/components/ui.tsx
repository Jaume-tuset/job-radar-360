import Link from "next/link";
import type { OfferRow } from "@/lib/queries";

export const fmtEur = (n: number | null | undefined) => (n == null ? null : `${Math.round(n).toLocaleString("es-ES")} €`);

export function fmtDate(d: string | null | undefined, withTime = false) {
  if (!d) return "No publicado";
  return new Date(d).toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "short", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : { year: "2-digit" }) });
}

export function relDays(d: string | null | undefined) {
  if (!d) return "—";
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  return days <= 0 ? "hoy" : days === 1 ? "ayer" : `hace ${days} d`;
}

export function scoreColor(s: number) {
  return s >= 90 ? "text-good" : s >= 80 ? "text-[#8fdc6a]" : s >= 70 ? "text-info" : s >= 60 ? "text-warn" : "text-muted";
}

export function ScoreBadge({ score, label, size = "md" }: { score: number; label?: string; size?: "sm" | "md" | "lg" }) {
  const ring = score >= 90 ? "border-good/50 bg-good/10" : score >= 80 ? "border-[#8fdc6a]/40 bg-[#8fdc6a]/10" : score >= 70 ? "border-info/40 bg-info/10" : score >= 60 ? "border-warn/40 bg-warn/10" : "border-line-2 bg-panel-2";
  const dim = size === "lg" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  return (
    <div className="flex items-center gap-2" title={label}>
      <div className={`grid shrink-0 place-items-center rounded-full border font-semibold tabular-nums ${ring} ${dim} ${scoreColor(score)}`}>{score}</div>
      {label && size !== "sm" && <span className={`text-xs ${scoreColor(score)}`}>{label}</span>}
    </div>
  );
}

const MOD: Record<string, [string, string]> = {
  presencial: ["Presencial", "border-warn/30 text-warn"],
  remoto: ["Remoto", "border-good/30 text-good"],
  hibrido: ["Híbrido", "border-info/30 text-info"],
  no_verificado: ["Modalidad no verificada", "border-line-2 text-muted"],
};
export function ModalityBadge({ m }: { m: string }) {
  const [t, c] = MOD[m] ?? MOD.no_verificado;
  return <span className={`chip ${c}`}>{t}</span>;
}

const FIT: Record<string, [string, string]> = {
  si: ["Horario compatible", "text-good"],
  parcial: ["Horario a revisar", "text-warn"],
  no: ["Horario incompatible", "text-bad"],
  desconocido: ["Horario no publicado", "text-muted"],
};
export function FitBadge({ f }: { f: string }) {
  const [t, c] = FIT[f] ?? FIT.desconocido;
  return <span className={`text-xs ${c}`}>{t}</span>;
}

export function Salary({ o, compact }: { o: OfferRow; compact?: boolean }) {
  if (o.salary_min == null) return <span className="text-faint">No publicado</span>;
  const cur = o.salary_currency === "EUR" || !o.salary_currency ? "€" : ` ${o.salary_currency}`;
  const per = o.salary_period === "hora" ? "/h" : o.salary_period === "mensual" ? "/mes" : "/año";
  const val = (n: number | null) => (n == null ? "" : Math.round(n).toLocaleString("es-ES"));
  const range = o.salary_max && o.salary_max !== o.salary_min ? `${val(o.salary_min)}–${val(o.salary_max)}` : val(o.salary_min);
  return (
    <span className="tabular-nums">
      {range}
      {cur}
      {per} <span className="text-[10px] text-faint">bruto</span>
      {o.salary_is_estimate && <span className="ml-1 chip border-warn/30 text-warn">estimado por la fuente</span>}
      {!compact && o.net_monthly_estimate && <span className="block text-[11px] text-faint">≈ {fmtEur(o.net_monthly_estimate)}/mes neto (estimación)</span>}
    </span>
  );
}

export function StatusPill({ s }: { s?: string }) {
  if (!s || s === "pendiente") return null;
  const map: Record<string, string> = {
    favorita: "border-warn/40 text-warn",
    enviada: "border-accent/40 text-accent",
    entrevista: "border-info/40 text-info",
    rechazada: "border-bad/40 text-bad",
    descartada: "border-line-2 text-faint",
    contratado: "border-good/40 text-good",
  };
  const label: Record<string, string> = { favorita: "Favorita", enviada: "Candidatura enviada", entrevista: "Entrevista", rechazada: "Rechazada", descartada: "Descartada", contratado: "Contratado" };
  return <span className={`chip ${map[s] ?? ""}`}>{label[s] ?? s}</span>;
}

export function OfferStatusTag({ s }: { s: string }) {
  if (s === "activa") return null;
  const t: Record<string, string> = { no_verificada: "No verificada hoy", cerrada: "Cerrada", expirada: "Expirada" };
  return <span className={`chip ${s === "no_verificada" ? "text-warn" : "text-bad"}`}>{t[s] ?? s}</span>;
}

export function SourceLink({ o }: { o: Pick<OfferRow, "url" | "source_id"> }) {
  return (
    <a href={o.url} target="_blank" rel="noopener" className="text-accent hover:underline">
      Ver oferta ↗
    </a>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card grid place-items-center px-6 py-14 text-center">
      <div className="text-sm font-medium">{title}</div>
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {desc && <p className="mt-0.5 text-sm text-muted">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

export function OfferLink({ o, children }: { o: Pick<OfferRow, "id">; children: React.ReactNode }) {
  return (
    <Link href={`/ofertas/${o.id}`} className="hover:text-accent">
      {children}
    </Link>
  );
}
