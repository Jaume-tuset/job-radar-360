/** Ejecuta una búsqueda completa contra la BD real (sin Next). Uso: npx tsx --conditions=react-server --env-file=.env.local scripts/run-once.mts */
import { runRadar } from "../src/lib/pipeline";
const r = await runRadar("manual");
console.log(JSON.stringify(r, null, 2).slice(0, 3000));
