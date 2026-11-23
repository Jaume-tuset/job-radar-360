import Form from "next/form";
import Link from "next/link";
import type { Filters, Panel } from "@/lib/queries";

const CATS: [string, string][] = [
  ["desarrollo", "Desarrollo web/software"],
  ["sistemas_soporte", "Sistemas y soporte"],
  ["erp_datos", "ERP, datos e integraciones"],
  ["ecommerce_marketing", "E-commerce y SEO"],
  ["complementario_digital", "Digital complementario"],
  ["otros", "Otros compatibles"],
];

/** Filtros combinables como formulario GET: funcionan sin JavaScript y la URL se puede guardar/compartir. */
export function FilterBar({ panel, f, count }: { panel: Panel; f: Filters; count: number }) {
  const active = Object.entries(f).filter(([k, v]) => v && !["sort"].includes(k)).length;
  return (
    <Form action={`/ofertas`} className="card mb-4 p-3">
      <input type="hidden" name="panel" value={panel} />
      <div className="flex flex-wrap items-center gap-2">
        <input name="q" defaultValue={f.q} placeholder="Buscar: puesto, empresa, ciudad, tecnología…" className="input min-w-[200px] flex-1" />
        <select name="minScore" defaultValue={f.minScore ?? ""} className="input w-auto">
          <option value="">Cualquier compatibilidad</option>
          <option value="90">≥ 90 Excelente</option>
          <option value="80">≥ 80 Muy buena</option>
          <option value="70">≥ 70 Buena</option>
          <option value="60">≥ 60 Secundaria</option>
        </select>
        <select name="sort" defaultValue={f.sort ?? "score"} className="input w-auto">
          <option value="score">Orden: compatibilidad</option>
          <option value="recent">Orden: más recientes</option>
          <option value="salary">Orden: salario</option>
          <option value="distance">Orden: distancia</option>
        </select>
        <button className="btn-primary">Aplicar</button>
        {active > 0 && (
          <Link href={`/ofertas?panel=${panel}`} className="btn">
            Limpiar ({active})
          </Link>
        )}
        <span className="ml-auto text-xs text-muted">{count} resultados</span>
      </div>
      <details className="mt-2 group" open={active > 2}>
        <summary className="cursor-pointer select-none text-xs text-accent">Más filtros</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {panel === "todas" && (
            <div>
              <label className="label">Modalidad</label>
              <select name="modality" defaultValue={f.modality ?? ""} className="input">
                <option value="">Todas</option>
                <option value="presencial">Presencial</option>
                <option value="remoto">Remoto</option>
                <option value="hibrido">Híbrido</option>
                <option value="no_verificado">No verificada</option>
              </select>
            </div>
          )}
          {panel === "todas" && (
            <div>
              <label className="label">Objetivo</label>
              <select name="track" defaultValue={f.track ?? ""} className="input">
                <option value="">Ambos</option>
                <option value="principal">A · Cambio de empleo</option>
                <option value="complementario">B · Complementario</option>
              </select>
            </div>
          )}
          <div>
            <label className="label">Categoría</label>
            <select name="category" defaultValue={f.category ?? ""} className="input">
              <option value="">Todas</option>
              {CATS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Salario mín. (€/año)</label>
            <input name="minSalary" type="number" min={0} step={1000} defaultValue={f.minSalary} className="input" />
          </div>
          <div>
            <label className="label">Salario máx. (€/año)</label>
            <input name="maxSalary" type="number" min={0} step={1000} defaultValue={f.maxSalary} className="input" />
          </div>
          <div>
            <label className="label">Salario</label>
            <select name="withSalary" defaultValue={f.withSalary ?? ""} className="input">
              <option value="">Indiferente</option>
              <option value="1">Solo con salario publicado</option>
            </select>
          </div>
          <div>
            <label className="label">Distancia máx. (km)</label>
            <input name="maxDist" type="number" min={0} defaultValue={f.maxDist} className="input" />
          </div>
          <div>
            <label className="label">Localidad</label>
            <input name="city" defaultValue={f.city} className="input" />
          </div>
          <div>
            <label className="label">Provincia</label>
            <input name="province" defaultValue={f.province} className="input" />
          </div>
          <div>
            <label className="label">País / región</label>
            <input name="country" defaultValue={f.country} placeholder="Spain, Europe…" className="input" />
          </div>
          <div>
            <label className="label">Empresa</label>
            <input name="company" defaultValue={f.company} className="input" />
          </div>
          <div>
            <label className="label">Tecnologías (coma)</label>
            <input name="tech" defaultValue={f.tech} placeholder="wordpress, php" className="input" />
          </div>
          <div>
            <label className="label">Idioma</label>
            <select name="lang" defaultValue={f.lang ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="español">Español</option>
              <option value="inglés">Inglés</option>
              <option value="valenciano/catalán">Valenciano/catalán</option>
            </select>
          </div>
          <div>
            <label className="label">Jornada</label>
            <select name="jobType" defaultValue={f.jobType ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="completa">Jornada completa</option>
              <option value="media jornada">Media jornada</option>
              <option value="parcial">Parcial</option>
              <option value="flexible">Horario flexible</option>
              <option value="turnos">Por turnos</option>
            </select>
          </div>
          <div>
            <label className="label">Contrato</label>
            <select name="contract" defaultValue={f.contract ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="indefinido">Indefinido</option>
              <option value="temporal">Temporal</option>
              <option value="prácticas">Prácticas</option>
              <option value="freelance">Freelance / autónomo</option>
            </select>
          </div>
          <div>
            <label className="label">Tarifa mín. (€/h)</label>
            <input name="minHourly" type="number" min={0} step={1} defaultValue={f.minHourly} placeholder="ej. 12" className="input" />
          </div>
          <div>
            <label className="label">Publicada</label>
            <select name="pub" defaultValue={f.pub ?? ""} className="input">
              <option value="">Cualquier fecha</option>
              <option value="1">Último día</option>
              <option value="3">Últimos 3 días</option>
              <option value="7">Última semana</option>
              <option value="30">Último mes</option>
            </select>
          </div>
          <div>
            <label className="label">Experiencia mínima exigida</label>
            <select name="minExp" defaultValue={f.minExp ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="0">Sin experiencia (0 años)</option>
              <option value="1">1 año</option>
              <option value="2">2 años</option>
              <option value="3">3 años</option>
              <option value="4">4 años</option>
              <option value="5">5 años o más</option>
            </select>
          </div>
          <div>
            <label className="label">Experiencia máxima exigida</label>
            <select name="maxExp" defaultValue={f.maxExp ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="0">Sin experiencia (0 años)</option>
              <option value="1">1 año</option>
              <option value="2">2 años</option>
              <option value="3">3 años</option>
              <option value="4">4 años</option>
              <option value="5">5 años o más</option>
            </select>
          </div>
          <div>
            <label className="label">Detectada</label>
            <select name="since" defaultValue={f.since ?? ""} className="input">
              <option value="">Cualquier fecha</option>
              <option value="1">Últimas 24 h</option>
              <option value="3">Últimos 3 días</option>
              <option value="7">Última semana</option>
              <option value="30">Último mes</option>
            </select>
          </div>
          <div>
            <label className="label">Compat. horaria</label>
            <select name="schedule" defaultValue={f.schedule ?? ""} className="input">
              <option value="">Cualquiera</option>
              <option value="si">Compatible</option>
              <option value="si,desconocido">Compatible o no publicado</option>
              <option value="parcial">A revisar</option>
            </select>
          </div>
          <div>
            <label className="label">Estado vacante</label>
            <select name="status" defaultValue={f.status ?? "activas"} className="input">
              <option value="activas">Activas</option>
              <option value="cerrada">Cerradas</option>
              <option value="todas">Todas</option>
            </select>
          </div>
        </div>
      </details>
    </Form>
  );
}
