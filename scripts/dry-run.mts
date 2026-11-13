/**
 * Ejecuta la recogida REAL contra las fuentes (sin base de datos) y escribe el resultado en un JSON.
 * Uso: npx tsx --env-file-if-exists=.env.local scripts/dry-run.mts [salida.json]
 */
import { writeFileSync } from "node:fs";
import { collect } from "../src/lib/collect";
import { DEFAULT_PREFERENCES } from "../src/lib/profile";

const out = process.argv[2] ?? "dry-run.json";
const t0 = Date.now();
const r = await collect(DEFAULT_PREFERENCES);
console.table(r.sourceLogs);
console.log("Descartadas:", r.rejected);
console.log(`Conservadas: ${r.offers.length} en ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
for (const o of r.offers.slice(0, 25)) {
  console.log(
    `${String(o.score.total).padStart(3)} ${o.score.label.padEnd(14)} ${o.track.padEnd(14)} ${o.modality.padEnd(11)} ${o.title.slice(0, 60).padEnd(60)} | ${(o.company ?? "?").slice(0, 25)} | ${o.remoteRegion ?? o.city ?? ""}`,
  );
}
writeFileSync(out, JSON.stringify(r, null, 2));
console.log(`\nGuardado en ${out}`);
