import "server-only";

export const AI_CATEGORIES = ["lacteos", "carne", "pescado", "fruta", "verdura", "pan_cereales", "bebidas", "conservas", "congelados", "condimentos", "dulces", "higiene_limpieza", "otros"] as const;

export interface DetectedItem {
  name: string;
  brand: string | null;
  category: (typeof AI_CATEGORIES)[number];
  quantity: number;
  unit: string;
  estimated_content: string | null;
  expires_on: string | null;
  date_type: "caducidad" | "consumo_preferente" | null;
  date_confidence: number;
  identification_confidence: number;
  needs_confirmation: boolean;
  storage_info: string | null;
  /** [ymin, xmin, ymax, xmax] normalizado 0–1000 sobre la imagen enviada. */
  box_2d: number[] | null;
}

const MODEL = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";

const PROMPT = `Eres un asistente de inventario de nevera y despensa. Analiza la foto y devuelve SOLO un array JSON, un objeto por producto distinto visible.
Reglas estrictas:
- No inventes nada que no aparezca en la foto. Si no lo ves, usa null.
- Fechas: expires_on en formato AAAA-MM-DD solo si aparece impresa. Distingue "caducidad" (caduca el) de "consumo preferente" (consumir preferentemente antes del). No confundas con fecha de envasado, fabricación o lote. Si no hay fecha legible, expires_on = null y date_type = null.
- quantity: unidades visibles. Si no se pueden contar, estima y pon needs_confirmation = true.
- date_confidence e identification_confidence: número entre 0 y 1.
- needs_confirmation = true si dudas del nombre, la marca, la cantidad o la fecha.
- box_2d: rectángulo [ymin, xmin, ymax, xmax] con valores 0–1000 que rodea ese producto. Si no puedes delimitarlo con fiabilidad, null.
- category: una de: ${AI_CATEGORIES.join(", ")}.
- storage_info: texto de conservación visible en el envase (p. ej. "Mantener refrigerado"), o null.
- unit: "ud", "kg", "g", "l", "ml", "paquete", "lata" o "botella".`;

const SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      name: { type: "STRING" },
      brand: { type: "STRING", nullable: true },
      category: { type: "STRING", enum: [...AI_CATEGORIES] },
      quantity: { type: "NUMBER" },
      unit: { type: "STRING" },
      estimated_content: { type: "STRING", nullable: true },
      expires_on: { type: "STRING", nullable: true },
      date_type: { type: "STRING", enum: ["caducidad", "consumo_preferente"], nullable: true },
      date_confidence: { type: "NUMBER" },
      identification_confidence: { type: "NUMBER" },
      needs_confirmation: { type: "BOOLEAN" },
      storage_info: { type: "STRING", nullable: true },
      box_2d: { type: "ARRAY", items: { type: "NUMBER" }, nullable: true },
    },
    required: ["name", "category", "quantity", "unit", "date_confidence", "identification_confidence", "needs_confirmation"],
  },
};

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const clamp01 = (v: unknown) => (typeof v === "number" && isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** Llama a Gemini con una imagen ya reducida. Lanza error con mensaje claro si falla. */
export async function analyzePhoto(base64: string, mimeType: string): Promise<DetectedItem[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Falta configurar GEMINI_API_KEY en Vercel.");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL()}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: base64 } }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.1 },
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (res.status === 429) throw new Error("Gemini tiene el límite de peticiones alcanzado en este momento. Inténtalo más tarde o añade los productos a mano.");
  if (!res.ok) {
    const detail = (await res.text()).replace(/s+/g, " ").slice(0, 220);
    throw new Error(`Gemini devolvió ${res.status} (modelo ${MODEL()}): ${detail}`);
  }
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("La IA no devolvió un formato válido. Prueba con otra foto.");
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof x.name === "string")
    .slice(0, 50)
    .map((x) => {
      const cat = AI_CATEGORIES.includes(x.category as (typeof AI_CATEGORIES)[number]) ? (x.category as (typeof AI_CATEGORIES)[number]) : "otros";
      const exp = typeof x.expires_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.expires_on) ? x.expires_on : null;
      return {
        name: str(x.name, 120) ?? "Producto sin nombre",
        brand: str(x.brand, 80),
        category: cat,
        quantity: typeof x.quantity === "number" && x.quantity > 0 ? x.quantity : 1,
        unit: str(x.unit, 20) ?? "ud",
        estimated_content: str(x.estimated_content, 80),
        expires_on: exp,
        date_type: exp ? (x.date_type === "consumo_preferente" ? "consumo_preferente" : "caducidad") : null,
        date_confidence: clamp01(x.date_confidence),
        identification_confidence: clamp01(x.identification_confidence),
        needs_confirmation: x.needs_confirmation === true || !exp,
        storage_info: str(x.storage_info, 160),
        box_2d: Array.isArray(x.box_2d) && x.box_2d.length === 4 ? (x.box_2d as number[]) : null,
      };
    });
}
