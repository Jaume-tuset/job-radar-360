import "server-only";

export interface DetectedItem {
  name: string;
  quantity: number;
  unit: string;
  expires_on: string | null;
}

const PROMPT = `Eres un asistente de nevera y despensa. En la foto hay productos alimentarios o de casa.
Devuelve SOLO un array JSON. Por cada producto distinto:
- name: nombre corto en español (ej. "Yogur natural", "Leche entera").
- quantity: número de unidades visibles o indicadas en el envase (si no se ve, 1).
- unit: "ud", "l", "kg", "g", "ml" o "paquete" según el envase.
- expires_on: fecha de caducidad en formato AAAA-MM-DD si se lee en el envase, o null si no se ve. No inventes fechas.
No incluyas personas, textos que no sean productos, ni precios.`;

/** Analiza una foto con Gemini (nivel gratuito) y devuelve productos detectados. Las fechas dudosas se dejan en null. */
export async function analyzePhoto(base64: string, mimeType: string): Promise<DetectedItem[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Falta configurar GEMINI_API_KEY en Vercel.");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: base64 } }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              quantity: { type: "NUMBER" },
              unit: { type: "STRING" },
              expires_on: { type: "STRING", nullable: true },
            },
            required: ["name", "quantity", "unit"],
          },
        },
      },
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Gemini (${res.status}): ${t.slice(0, 200)}`);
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
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && typeof (x as { name?: unknown }).name === "string")
    .map((x) => ({
      name: String(x.name).slice(0, 120),
      quantity: Number(x.quantity) > 0 ? Number(x.quantity) : 1,
      unit: String(x.unit || "ud").slice(0, 20),
      expires_on: typeof x.expires_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.expires_on) ? x.expires_on : null,
    }))
    .slice(0, 50);
}
