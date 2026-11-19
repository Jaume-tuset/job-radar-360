import { PageHeader } from "@/components/ui";

/** Ficha de un módulo que todavía no está activo: qué hará y qué falta para ponerlo en marcha. */
export function ComingSoon({ title, desc, does, needs }: { title: string; desc: string; does: string[]; needs: string[] }) {
  return (
    <>
      <PageHeader title={title} desc={desc} />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Qué hará</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{does.map((d) => <li key={d}>{d}</li>)}</ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-2 text-sm font-semibold">Qué falta para activarlo</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{needs.map((d) => <li key={d}>{d}</li>)}</ul>
        </section>
      </div>
    </>
  );
}
