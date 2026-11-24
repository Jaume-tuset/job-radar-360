export interface PantryRow {
  id: number;
  name: string;
  is_fixed: boolean;
  quantity: number;
  unit: string;
  min_qty: number;
  expires_on: string | null;
  price: number | null;
  photo_path: string | null;
  brand?: string | null;
}

export type Expiry = "caducado" | "pronto" | "ok" | "sin_fecha";

/** Caducidad: caducado si ya pasó, "pronto" si caduca en 3 días o menos. */
export function expiry(p: Pick<PantryRow, "expires_on">, today = new Date()): Expiry {
  if (!p.expires_on) return "sin_fecha";
  const d = new Date(`${p.expires_on}T23:59:59`);
  const days = Math.ceil((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return "caducado";
  if (days <= 3) return "pronto";
  return "ok";
}

/** Lista de la compra: lo que está agotado, por debajo del mínimo o caducado (se tira y hay que reponer). */
export function shoppingList(items: PantryRow[], today = new Date()) {
  const need = items.filter((p) => p.quantity <= 0 || p.quantity < p.min_qty || expiry(p, today) === "caducado");
  const estimate = need.reduce((s, p) => s + (p.price ?? 0), 0);
  return { need, estimate };
}

/**
 * Convierte texto pegado a productos. Una línea por producto:
 * nombre | cantidad | unidad | caducidad (AAAA-MM-DD o DD/MM/AAAA) | precio | fijo (si/no) | mínimo
 */
export function parseLines(text: string): Omit<PantryRow, "id" | "photo_path">[] {
  const out: Omit<PantryRow, "id" | "photo_path">[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const c = line.split("|").map((x) => x.trim());
    const name = c[0];
    if (!name) continue;
    const num = (v?: string) => (v && v !== "" ? Number(v.replace(",", ".")) : null);
    const date = (v?: string) => {
      if (!v) return null;
      const m1 = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (m1) return v;
      const m2 = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
      if (m2) return `${m2[3].length === 2 ? "20" + m2[3] : m2[3]}-${m2[2].padStart(2, "0")}-${m2[1].padStart(2, "0")}`;
      return null;
    };
    const qty = num(c[1]);
    out.push({
      name: name.slice(0, 120),
      quantity: qty ?? 1,
      unit: c[2] || "ud",
      expires_on: date(c[3]),
      price: num(c[4]),
      is_fixed: /^(si|sí|s|fijo|true)$/i.test(c[5] ?? ""),
      min_qty: num(c[6]) ?? 1,
    });
  }
  return out;
}
