/** Nombre de mes en español con mayúscula inicial, p. ej. "Noviembre 2026". */
export function monthTitle(year: number, month: number): string {
  const name = new Date(year, month - 1, 1).toLocaleDateString("es-ES", { month: "long" });
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

/** Etiqueta corta para gráficos mensuales, p. ej. "nov 26". */
export function monthShort(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const name = new Date(y, m - 1, 1).toLocaleDateString("es-ES", { month: "short" }).replace(".", "");
  return `${name} ${String(y).slice(2)}`;
}
