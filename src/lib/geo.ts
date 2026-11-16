import { HOME } from "./profile";

type Place = [name: string, lat: number, lon: number, province: string];

/** Coordenadas aproximadas de municipios con empleo frecuente. Distancia = línea recta × 1,25 (estimación de carretera). */
const PLACES: Place[] = [
  ["xativa", 38.9904, -0.5186, "Valencia"],
  ["valencia", 39.4699, -0.3763, "Valencia"],
  ["paterna", 39.5027, -0.4406, "Valencia"],
  ["burjassot", 39.5097, -0.4134, "Valencia"],
  ["manises", 39.493, -0.4627, "Valencia"],
  ["quart de poblet", 39.481, -0.44, "Valencia"],
  ["mislata", 39.4757, -0.4155, "Valencia"],
  ["torrent", 39.4371, -0.4655, "Valencia"],
  ["alzira", 39.1514, -0.435, "Valencia"],
  ["carcaixent", 39.1219, -0.4485, "Valencia"],
  ["gandia", 38.968, -0.1811, "Valencia"],
  ["ontinyent", 38.822, -0.6066, "Valencia"],
  ["canals", 38.962, -0.585, "Valencia"],
  ["l'alcudia de crespins", 38.9719, -0.593, "Valencia"],
  ["genoves", 38.989, -0.4697, "Valencia"],
  ["beniganim", 38.9433, -0.4433, "Valencia"],
  ["albaida", 38.8389, -0.5174, "Valencia"],
  ["aielo de malferit", 38.8786, -0.5872, "Valencia"],
  ["l'olleria", 38.916, -0.5528, "Valencia"],
  ["sueca", 39.2027, -0.3109, "Valencia"],
  ["cullera", 39.1659, -0.2541, "Valencia"],
  ["algemesi", 39.1897, -0.4359, "Valencia"],
  ["alberic", 39.1167, -0.5167, "Valencia"],
  ["lliria", 39.6255, -0.5961, "Valencia"],
  ["sagunto", 39.6797, -0.2735, "Valencia"],
  ["sagunt", 39.6797, -0.2735, "Valencia"],
  ["pucol", 39.6167, -0.3, "Valencia"],
  ["alboraya", 39.4999, -0.351, "Valencia"],
  ["alboraia", 39.4999, -0.351, "Valencia"],
  ["riba-roja de turia", 39.5466, -0.5684, "Valencia"],
  ["l'eliana", 39.5658, -0.5297, "Valencia"],
  ["betera", 39.5913, -0.4618, "Valencia"],
  ["picassent", 39.363, -0.459, "Valencia"],
  ["silla", 39.3622, -0.4116, "Valencia"],
  ["catarroja", 39.4031, -0.404, "Valencia"],
  ["aldaia", 39.4646, -0.4623, "Valencia"],
  ["alaquas", 39.4572, -0.4613, "Valencia"],
  ["xirivella", 39.4669, -0.4277, "Valencia"],
  ["paiporta", 39.4282, -0.418, "Valencia"],
  ["requena", 39.4883, -1.1004, "Valencia"],
  ["oliva", 38.9197, -0.1196, "Valencia"],
  ["tavernes de la valldigna", 39.0717, -0.2667, "Valencia"],
  ["moixent", 38.8722, -0.7522, "Valencia"],
  ["bocairent", 38.7667, -0.6167, "Valencia"],
  ["enguera", 38.9786, -0.6858, "Valencia"],
  ["chiva", 39.4686, -0.7175, "Valencia"],
  ["bunol", 39.4206, -0.7906, "Valencia"],
  ["alicante", 38.3452, -0.481, "Alicante"],
  ["alacant", 38.3452, -0.481, "Alicante"],
  ["elche", 38.2669, -0.6983, "Alicante"],
  ["elx", 38.2669, -0.6983, "Alicante"],
  ["benidorm", 38.5411, -0.1225, "Alicante"],
  ["denia", 38.8408, 0.1057, "Alicante"],
  ["javea", 38.7895, 0.1663, "Alicante"],
  ["xabia", 38.7895, 0.1663, "Alicante"],
  ["villena", 38.6373, -0.8657, "Alicante"],
  ["elda", 38.4776, -0.7917, "Alicante"],
  ["petrer", 38.4833, -0.7667, "Alicante"],
  ["novelda", 38.3847, -0.7672, "Alicante"],
  ["ibi", 38.625, -0.5722, "Alicante"],
  ["alcoy", 38.6983, -0.4736, "Alicante"],
  ["alcoi", 38.6983, -0.4736, "Alicante"],
  ["cocentaina", 38.7447, -0.4394, "Alicante"],
  ["muro de alcoy", 38.7797, -0.4369, "Alicante"],
  ["castalla", 38.5967, -0.6714, "Alicante"],
  ["san vicente del raspeig", 38.3964, -0.5255, "Alicante"],
  ["sant joan d'alacant", 38.4014, -0.4364, "Alicante"],
  ["el campello", 38.4286, -0.3972, "Alicante"],
  ["torrevieja", 37.9787, -0.6822, "Alicante"],
  ["orihuela", 38.0849, -0.944, "Alicante"],
  ["calpe", 38.6447, 0.0445, "Alicante"],
  ["calp", 38.6447, 0.0445, "Alicante"],
  ["altea", 38.5988, -0.0512, "Alicante"],
  ["villajoyosa", 38.5075, -0.2333, "Alicante"],
  ["pedreguer", 38.7931, 0.0342, "Alicante"],
  ["ondara", 38.8256, 0.0175, "Alicante"],
  ["castellon de la plana", 39.9864, -0.0513, "Castellón"],
  ["castellon", 39.9864, -0.0513, "Castellón"],
  ["murcia", 37.9922, -1.1307, "Murcia"],
  ["albacete", 38.9943, -1.8585, "Albacete"],
  ["madrid", 40.4168, -3.7038, "Madrid"],
  ["barcelona", 41.3874, 2.1686, "Barcelona"],
  // Resto de España (para castings y ofertas fuera de la zona)
  ["castellon de la plana", 39.9864, -0.0513, "Castellón"],
  ["castellon", 39.9864, -0.0513, "Castellón"],
  ["peniscola", 40.3594, 0.4069, "Castellón"],
  ["albacete", 38.9943, -1.8585, "Albacete"],
  ["cuenca", 40.0704, -2.1374, "Cuenca"],
  ["teruel", 40.3456, -1.1065, "Teruel"],
  ["zaragoza", 41.6488, -0.8891, "Zaragoza"],
  ["toledo", 39.8628, -4.0273, "Toledo"],
  ["talavera", 39.9635, -4.8308, "Toledo"],
  ["sevilla", 37.3891, -5.9845, "Sevilla"],
  ["malaga", 36.7213, -4.4214, "Málaga"],
  ["granada", 37.1773, -3.5986, "Granada"],
  ["almeria", 36.834, -2.4637, "Almería"],
  ["cordoba", 37.8882, -4.7794, "Córdoba"],
  ["cadiz", 36.5271, -6.2886, "Cádiz"],
  ["algeciras", 36.1408, -5.4562, "Cádiz"],
  ["bilbao", 43.263, -2.935, "Bizkaia"],
  ["pamplona", 42.8125, -1.6458, "Navarra"],
  ["santiago de compostela", 42.8782, -8.5448, "A Coruña"],
  ["a coruna", 43.3623, -8.4115, "A Coruña"],
  ["vigo", 42.2406, -8.7207, "Pontevedra"],
  ["oviedo", 43.3619, -5.8494, "Asturias"],
  ["valladolid", 41.6523, -4.7245, "Valladolid"],
  ["salamanca", 40.9701, -5.6635, "Salamanca"],
  ["palma", 39.5696, 2.6502, "Illes Balears"],
  ["las palmas", 28.1235, -15.4363, "Las Palmas"],
  ["santa cruz de tenerife", 28.4636, -16.2518, "Santa Cruz de Tenerife"],
  ["tarragona", 41.1189, 1.2445, "Tarragona"],
  ["girona", 41.9794, 2.8214, "Girona"],
  ["lleida", 41.6176, 0.62, "Lleida"],
];

export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Busca el municipio en un texto libre de ubicación ("Valencia, Comunidad Valenciana"). */
export function locatePlace(text: string | null | undefined): { city: string; province: string; lat: number; lon: number } | null {
  if (!text) return null;
  const t = norm(text);
  // primero los nombres más largos para evitar que "valencia" gane a "l'alcudia..."
  const sorted = [...PLACES].sort((a, b) => b[0].length - a[0].length);
  for (const [name, lat, lon, province] of sorted) {
    const re = new RegExp(`(^|[^a-z])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`);
    if (re.test(t)) return { city: name, province, lat, lon };
  }
  return null;
}

/** Distancia estimada por carretera desde Xàtiva (km, redondeada). */
export function roadDistanceFromHome(lat: number, lon: number): number {
  return Math.round(haversineKm(HOME.lat, HOME.lon, lat, lon) * 1.25);
}
