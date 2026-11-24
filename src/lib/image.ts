import "server-only";
import sharp from "sharp";

/** Copia reducida para enviar a la IA (no sustituye a la original). */
export async function prepareForAi(buf: Buffer): Promise<{ data: Buffer; width: number; height: number }> {
  const { data, info } = await sharp(buf).rotate().resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** Valida el rectángulo de la IA ([ymin,xmin,ymax,xmax] 0–1000). Devuelve null si no es fiable. */
export function validBox(box: number[] | null): [number, number, number, number] | null {
  if (!box || box.length !== 4 || box.some((v) => typeof v !== "number" || !isFinite(v) || v < 0 || v > 1000)) return null;
  const [ymin, xmin, ymax, xmax] = box;
  if (ymax - ymin < 20 || xmax - xmin < 20) return null; // demasiado pequeño para ser un producto fiable
  if ((ymax - ymin) * (xmax - xmin) < 20000) return null; // menos del 2 % de la imagen
  return [ymin, xmin, ymax, xmax];
}

/** Recorta un producto de la foto original, con margen de seguridad del 3 %. Devuelve null si el recorte no es válido. */
export async function cropProduct(original: Buffer, box: number[] | null): Promise<{ data: Buffer; width: number; height: number } | null> {
  const b = validBox(box);
  if (!b) return null;
  const img = sharp(original).rotate();
  const meta = await img.metadata();
  if (!meta.width || !meta.height) return null;
  const margin = 30; // 3 % sobre 1000
  const [ymin, xmin, ymax, xmax] = [Math.max(0, b[0] - margin), Math.max(0, b[1] - margin), Math.min(1000, b[2] + margin), Math.min(1000, b[3] + margin)];
  const left = Math.round((xmin / 1000) * meta.width);
  const top = Math.round((ymin / 1000) * meta.height);
  const width = Math.round(((xmax - xmin) / 1000) * meta.width);
  const height = Math.round(((ymax - ymin) / 1000) * meta.height);
  if (width < 16 || height < 16) return null;
  const { data, info } = await img.extract({ left, top, width, height }).webp({ quality: 85 }).toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
