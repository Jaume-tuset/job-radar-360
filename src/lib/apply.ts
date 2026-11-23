import { SKILLS } from "./profile";

/** Lenguajes de programación que se muestran como etiquetas en cada oferta. */
export const PROG_LANGS = ["php", "javascript", "typescript", "python", "java", "c#", "c++", "go", "ruby", "rust", "kotlin", "swift", "dart", "sql", "html", "css", "bash", "node.js"];

export function progLangs(technologies: string[]): string[] {
  return technologies.filter((t) => PROG_LANGS.includes(t.toLowerCase()));
}

/** Carta de presentación con plantilla: solo usa tus datos y tecnologías que sí dominas (según tu CV). */
export function buildLetter(p: { name: string; title: string; company: string | null; technologies: string[]; english: boolean }): string {
  const mine = p.technologies.filter((t) => SKILLS[t] === "profesional" || SKILLS[t] === "medio");
  const list = mine.length ? mine.slice(0, 5).join(", ") : "WordPress, PHP y PrestaShop";
  const who = p.name || "[tu nombre]";
  const co = p.company ?? "vuestro equipo";
  if (p.english) {
    return `Hello, my name is ${who}. I am interested in the ${p.title} position at ${co}.\n\nI am a junior-to-mid full stack web developer with real project experience in ${list}, including corporate websites, e-commerce and data migration projects. My English level is B2, and I am available to work remotely from Spain.\n\nI would welcome the chance to talk. Thank you for your time.\n\nBest regards,\n${who}`;
  }
  return `Hola, me llamo ${who}. Me interesa la posición de ${p.title} en ${co}.\n\nSoy desarrollador web full stack junior-intermedio con experiencia real en ${list}, incluyendo webs corporativas, e-commerce y migración de datos. Mi nivel de inglés es B2 y estoy disponible para trabajar en remoto desde España.\n\nQuedo a vuestra disposición para hablar. Gracias por vuestro tiempo.\n\nUn saludo,\n${who}`;
}
