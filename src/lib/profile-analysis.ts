/**
 * Análisis profesional derivado del CV (oct-2026) + contexto aportado por el usuario.
 * Se marca la confianza: CONFIRMADO (está en el CV), PROBABLE (deducción razonable), SUPOSICIÓN.
 * Sin datos de contacto.
 */
export const PROFILE_ANALYSIS = {
  headline: "Desarrollador web full stack junior-intermedio (~2 años efectivos) con perfil híbrido web + e-commerce + ERP Odoo.",
  experience: [
    { company: "Metálicas Julio García, S.L. (jgsenalizacion.com)", role: "Desarrollador web", period: "jul 2025 – actualidad", points: ["Migración de datos Sofys → Odoo v18", "Webs corporativas WordPress 6.8", "App Android (Kotlin) de lectura de DNI/tarjetas y QR", "Herramientas internas con IA para automatizar procesos"] },
    { company: "Cartonajes Bernabeu", role: "Operario de litografía", period: "may – jun 2025", points: ["Experiencia no técnica (no computa como desarrollo)"] },
    { company: "Sanganxa – La Caja de Pensar", role: "Desarrollador web", period: "abr 2024 – feb 2025", points: ["WordPress (Elementor) y PrestaShop", "Hosting Plesk/Hostinger, MySQL, soporte remoto AnyDesk", "Catálogo Facebook Business ↔ tienda WordPress", "Rendimiento y SEO on-page"] },
  ],
  education: "CFGS Desarrollo de Aplicaciones Web (DAW) — IES Lluís Simarro, Xàtiva, 2024. Inglés B2. Carnet B y vehículo propio.",
  employability: {
    level: "Media-buena para puestos junior/intermedios; baja para mid-senior.",
    notes: [
      "CONFIRMADO: ~2 años de experiencia real en desarrollo (11 meses + desde jul-2025), con un hueco de 3 meses en 2025 fuera del sector.",
      "PROBABLE: el mercado de Valencia/Alicante tiene mucha demanda de WordPress/PrestaShop/PHP en agencias y e-commerce, pero con salarios contenidos (18-26 k€).",
      "PROBABLE: la combinación Odoo + migración de datos + web es poco común en perfiles junior y abre puertas en integradores ERP, que suelen pagar mejor que las agencias.",
    ],
  },
  strengths: ["WordPress / WooCommerce / Elementor (2 empresas)", "PrestaShop", "PHP + MySQL", "Odoo v18 (migración real desde Sofys)", "Hosting y despliegue (Plesk, Hostinger)", "SEO técnico on-page", "Android/Kotlin con lectura de DNI/QR (proyecto diferencial)", "Automatización con IA"],
  weaknesses: [
    "TypeScript: el CV lo declara solo como exposición formativa (el contexto adicional lo menciona; se puntúa como exposición hasta que haya un proyecto que lo demuestre).",
    "React, Node.js y Laravel: uso real pero sin años de especialización → nivel medio.",
    "Sin testing automatizado, CI/CD, Docker ni cloud en producción (solo exposición).",
    "Experiencia total corta y en empresas pequeñas; falta trabajo en equipo de desarrollo con revisión de código.",
    "Odoo: migración de datos, no consta desarrollo de módulos Python/OWL.",
  ],
  readyFor: ["Desarrollador WordPress / WooCommerce", "Desarrollador PrestaShop / técnico e-commerce", "Programador PHP junior", "Desarrollador web full stack junior", "Técnico de soporte de aplicaciones / soporte web", "Técnico Odoo junior / soporte ERP / migración de datos", "Técnico SEO técnico junior", "Administrador web / webmaster"],
  in3to6Months: [
    { role: "Desarrollador Laravel / PHP intermedio", gap: "Proyecto Laravel completo con tests (Pest/PHPUnit) en GitHub." },
    { role: "Desarrollador React/Next.js + TypeScript junior", gap: "Este proyecto (Job Radar 360, Next.js + TS + Supabase) ya cuenta como evidencia si se publica en GitHub." },
    { role: "Consultor / desarrollador Odoo junior", gap: "Python + desarrollo de un módulo Odoo propio; certificación funcional Odoo." },
    { role: "QA tester manual → automatización", gap: "Playwright/Cypress básico." },
  ],
  salaryPotential: [
    "Odoo (desarrollo/consultoría): mejor potencial salarial y demanda creciente en pymes (SUPOSICIÓN basada en mercado; se validará con los salarios reales que vaya recogiendo el radar).",
    "Full stack JS/TS (React/Node) en remoto para empresas de fuera de la Comunitat: mayor techo salarial pero más competencia.",
    "WordPress/PrestaShop: mucha oferta, techo salarial bajo como asalariado; mejor como ingreso complementario freelance (mantenimiento recurrente).",
  ],
  international: "Inglés B2 permite remotos en empresas europeas con equipos en inglés y horario CET. Limitaciones: ofertas que exigen alemán/francés/neerlandés y remotos solo-EE. UU. (filtrados automáticamente).",
  progression: "Ruta recomendada: junior web → full stack (TS) o ERP Odoo → mid en 2-3 años. Mantener un repositorio público con 2-3 proyectos (este incluido) es lo que más acelera el salto.",
  restrictions: [
    "Objetivo B solo en tardes laborables (jueves desde 18:30); fines de semana ocupados.",
    "Excluir competidores de Metálicas Julio García (fabricantes de señalización) y puestos con carnet de carretillero.",
    "Antes de aceptar trabajo complementario, revisar la cláusula de exclusividad/no competencia del contrato actual y la compatibilidad con descansos legales (12 h entre jornadas).",
  ],
};
