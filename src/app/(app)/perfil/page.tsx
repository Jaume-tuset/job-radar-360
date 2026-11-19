import { DocumentsPanel, type DocRow } from "@/components/Documents";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";
import { PROFILE_ANALYSIS as P } from "@/lib/profile-analysis";
import { AVAILABILITY, SKILLS, devExperienceYears } from "@/lib/profile";

const LEVEL: Record<string, [string, string]> = { profesional: ["Experiencia profesional", "text-good"], medio: ["Uso real, sin especialización", "text-info"], exposicion: ["Solo exposición formativa", "text-muted"] };

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="card p-5">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 pl-4 text-sm text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

export const dynamic = "force-dynamic";

export default async function Profile() {
  const { sb, user } = await requireUser();
  const { data: docs } = await sb.from("documents").select("id, kind, title, file_name, mime_type, size_bytes, is_primary, created_at, notes").order("created_at", { ascending: false });
  const byLevel = (l: string) => Object.entries(SKILLS).filter(([, v]) => v === l).map(([k]) => k);
  return (
    <>
      <PageHeader title="Perfil profesional" desc={`${P.headline} Referencia permanente del motor de compatibilidad (~${devExperienceYears()} años de desarrollo).`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <DocumentsPanel userId={user.id} docs={(docs ?? []) as DocRow[]} />
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Competencias (nivel usado para puntuar)</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {Object.entries(LEVEL).map(([l, [label, c]]) => (
              <div key={l}>
                <div className={`mb-1.5 text-xs font-medium ${c}`}>{label}</div>
                <div className="flex flex-wrap gap-1.5">{byLevel(l).map((s) => <span key={s} className="chip">{s}</span>)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Experiencia</h2>
          <ul className="space-y-3 text-sm">
            {P.experience.map((e) => (
              <li key={e.company}>
                <div className="font-medium">{e.role} · <span className="text-muted">{e.company}</span></div>
                <div className="text-xs text-faint">{e.period}</div>
                <ul className="mt-1 list-disc pl-4 text-muted">{e.points.map((p) => <li key={p}>{p}</li>)}</ul>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{P.education}</p>
        </div>
        <div className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Empleabilidad real</h2>
          <p className="text-sm">{P.employability.level}</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">{P.employability.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <h3 className="mt-4 text-xs font-semibold text-muted">Disponibilidad usada en los cálculos</h3>
          <p className="text-sm text-muted">L-V 07:00-15:00 empleo principal · S-D 11:00-20:00 reparto · extra ≈ {AVAILABILITY.realisticExtraHoursMonth} h/mes en tardes laborables (jueves desde 18:30).</p>
        </div>
        <List title="Tecnologías más competitivas" items={P.strengths} />
        <List title="Puntos débiles (sin maquillar)" items={P.weaknesses} />
        <List title="Preparado ahora para" items={P.readyFor} />
        <div className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Alcanzable en 3-6 meses</h2>
          <ul className="space-y-2 text-sm">{P.in3to6Months.map((x) => <li key={x.role}><b className="font-medium">{x.role}</b><div className="text-muted">{x.gap}</div></li>)}</ul>
        </div>
        <List title="Especializaciones con mejor potencial salarial" items={P.salaryPotential} />
        <List title="Empresas internacionales y progresión" items={[P.international, P.progression]} />
        <div className="lg:col-span-2"><List title="Restricciones aplicadas" items={P.restrictions} /></div>
      </div>
    </>
  );
}
