import { PageHeader } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CAT: Record<string, string> = { desarrollo: "Desarrollo", sistemas_soporte: "Sistemas/soporte", erp_datos: "ERP/datos", ecommerce_marketing: "E-commerce/SEO", complementario_digital: "Digital complem.", otros: "Otros" };
type O = { track: string; category: string; modality: string; seniority: string | null; experience_years: number | null; salary_annual_min: number; salary_annual_max: number | null; salary_is_estimate: boolean; salary_currency: string | null; country: string | null };

function stats(list: O[]) {
  const v = list.map((o) => (o.salary_annual_min + (o.salary_annual_max ?? o.salary_annual_min)) / 2).sort((a, b) => a - b);
  if (!v.length) return null;
  const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  return { n: v.length, p25: q(0.25), med: q(0.5), p75: q(0.75), min: v[0], max: v[v.length - 1] };
}

function Table({ title, groups }: { title: string; groups: [string, O[]][] }) {
  const rows = groups.map(([k, l]) => [k, stats(l)] as const).filter(([, s]) => s);
  const max = Math.max(...rows.map(([, s]) => s!.max), 1);
  return (
    <div className="card p-5">
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      {!rows.length ? (
        <p className="text-sm text-muted">Sin salarios publicados todavía.</p>
      ) : (
        <div className="space-y-3">
          {rows.map(([k, s]) => (
            <div key={k}>
              <div className="flex justify-between text-xs">
                <span className="text-muted">{k} <span className="text-faint">· {s!.n} ofertas</span></span>
                <span className="tabular-nums">mediana {Math.round(s!.med).toLocaleString("es-ES")} €</span>
              </div>
              <div className="relative mt-1 h-2 rounded-full bg-line">
                <div className="absolute h-2 rounded-full bg-accent/30" style={{ left: `${(s!.min / max) * 100}%`, width: `${Math.max(1, ((s!.max - s!.min) / max) * 100)}%` }} />
                <div className="absolute h-2 rounded-full bg-accent" style={{ left: `${(s!.p25 / max) * 100}%`, width: `${Math.max(1, ((s!.p75 - s!.p25) / max) * 100)}%` }} />
              </div>
              <div className="mt-0.5 flex justify-between text-[10px] text-faint tabular-nums">
                <span>{Math.round(s!.min).toLocaleString("es-ES")}</span>
                <span>P25 {Math.round(s!.p25).toLocaleString("es-ES")} · P75 {Math.round(s!.p75).toLocaleString("es-ES")}</span>
                <span>{Math.round(s!.max).toLocaleString("es-ES")}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const group = (list: O[], key: (o: O) => string) => Object.entries(list.reduce<Record<string, O[]>>((a, o) => ((a[key(o)] ??= []).push(o), a), {})).sort((a, b) => b[1].length - a[1].length);

export default async function Salaries() {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("offers")
    .select("track, category, modality, seniority, experience_years, salary_annual_min, salary_annual_max, salary_is_estimate, salary_currency, country")
    .in("status", ["activa", "no_verificada"])
    .not("salary_annual_min", "is", null)
    .eq("salary_is_estimate", false)
    .limit(5000);
  const all = (data ?? []) as O[];
  const main = all.filter((o) => o.track === "principal" && o.salary_annual_min >= 8000);
  const spain = main.filter((o) => (o.salary_currency ?? "EUR") === "EUR");
  const expBucket = (o: O) => (o.seniority === "senior" || o.seniority === "lead" ? "Senior / lead" : o.seniority === "junior" || (o.experience_years ?? 99) <= 1 ? "Junior (≤1 año)" : o.experience_years != null && o.experience_years <= 3 ? "2-3 años" : "No especificada / mid");
  return (
    <>
      <PageHeader title="Salarios" desc="Solo salarios PUBLICADOS por la empresa (se excluyen las estimaciones de los agregadores). Brutos anuales; las ofertas en otras monedas se convierten de forma aproximada." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Table title="Cambio de empleo · por categoría" groups={group(main, (o) => CAT[o.category] ?? o.category)} />
        <Table title="Cambio de empleo · por modalidad" groups={group(main, (o) => o.modality)} />
        <Table title="Cambio de empleo · por experiencia" groups={group(main, expBucket)} />
        <Table title="Solo ofertas en euros (mercado España/UE)" groups={group(spain, (o) => CAT[o.category] ?? o.category)} />
      </div>
      <p className="mt-4 text-xs text-muted">Ofertas con salario publicado: {all.length}. Los trabajos complementarios no se mezclan aquí (su ingreso se ve en el panel complementario).</p>
    </>
  );
}
