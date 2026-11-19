export const AREAS = [
  { id: "ahorro", label: "Dinero y ahorro" },
  { id: "trabajo", label: "Trabajo" },
  { id: "salud", label: "Salud y forma física" },
  { id: "formacion", label: "Formación" },
  { id: "hogar", label: "Casa y organización" },
  { id: "otro", label: "Otro" },
] as const;

export type Step = { title: string; explanation: string };

/** Ruta base por área. Son pasos generales: después puedes editarlos o añadir los tuyos. */
export const ROUTES: Record<string, Step[]> = {
  ahorro: [
    { title: "Mide tus gastos reales", explanation: "Sube tus extractos en Finanzas durante un mes entero. Sin medir, no sabes cuánto puedes apartar." },
    { title: "Elige una cantidad fija al mes", explanation: "Decide un importe que puedas apartar sin pasar apuros, aunque sea pequeño. Lo importante es que sea constante." },
    { title: "Ten un colchón de emergencia", explanation: "Antes de cualquier otra cosa, ahorra 3 a 6 meses de gasto en una cuenta que puedas usar sin penalización." },
    { title: "Recorta un gasto variable", explanation: "Elige una categoría que no sea fija (comida fuera, compras, suscripciones) y reduce una parte concreta cada mes." },
    { title: "Automatiza el ahorro", explanation: "Programa una transferencia el día que cobras, para que el dinero se aparte antes de que lo gastes." },
    { title: "Revisa cada mes", explanation: "Una vez al mes mira cuánto has apartado y ajusta. Si fallas un mes, no lo dejes: vuelve al siguiente." },
  ],
  trabajo: [
    { title: "Define qué quieres exactamente", explanation: "Escribe el puesto, el salario mínimo y la modalidad que buscas. Un objetivo concreto se puede medir." },
    { title: "Prepara tu CV", explanation: "Ten una versión actualizada en Mi CV, adaptada al tipo de puesto que buscas." },
    { title: "Busca a diario", explanation: "Revisa las ofertas en Trabajo cada día y guarda las que encajan. Así no dependes de la suerte." },
    { title: "Haz candidaturas con seguimiento", explanation: "Por cada oferta que envíes, márcala como candidatura y anota la fecha. Así sabes a qué has respondido." },
    { title: "Prepara las entrevistas", explanation: "Practica respuestas a las preguntas típicas y prepara dos o tres ejemplos de tu trabajo." },
    { title: "Evalúa y celebra", explanation: "Cuando llegue la oferta, compárala con tu objetivo y márcalo como completado." },
  ],
  salud: [
    { title: "Haz una revisión médica básica", explanation: "Un chequeo sencillo te dice por dónde empezar y evita riesgos al entrenar." },
    { title: "Fija un objetivo medible", explanation: "Por ejemplo, perder un porcentaje de grasa o correr 5 km. Un número concreto se sigue mejor que una idea." },
    { title: "Crea una rutina de 3 días a la semana", explanation: "Empieza con tres sesiones: fuerza en cuerpo completo y un poco de cardio. Es más fácil de mantener." },
    { title: "Cuida la alimentación", explanation: "Come proteína en cada comida, verduras y carbohidratos al principio del día. Y bebe agua durante el día." },
    { title: "Duerme y descansa", explanation: "Intenta dormir 7 a 8 horas. Sin descanso, la grasa se pierde peor y el cansancio aumenta." },
    { title: "Mide y ajusta cada 2 semanas", explanation: "Pésate o mide la cintura en las mismas condiciones y ajusta la dieta o el entrenamiento si no avanzas." },
  ],
  formacion: [
    { title: "Elige un curso o tema concreto", explanation: "Decide qué quieres aprender y por qué. Evita empezar tres cosas a la vez." },
    { title: "Fija horas semanales", explanation: "Reserva un bloque fijo, por ejemplo tres tardes de una hora, y tenlo en el calendario." },
    { title: "Practica con un proyecto", explanation: "Aprender haciendo algo real (una web, un ejercicio, un proyecto) se retiene mucho mejor." },
    { title: "Documenta lo que haces", explanation: "Guarda tus avances en un sitio, para poder enseñarlos después en tu CV o en una entrevista." },
    { title: "Evalúate", explanation: "Haz una prueba o un mini examen cada cierto tiempo para saber si de verdad lo dominas." },
  ],
  hogar: [
    { title: "Haz un inventario", explanation: "Mira qué tienes y qué falta. En Nevera y compra puedes registrar lo que hay en casa." },
    { title: "Define una rutina semanal", explanation: "Asigna tareas a días concretos, por ejemplo lavar el lunes y limpiar el baño el jueves." },
    { title: "Elimina lo que sobra", explanation: "Quita o dona lo que no usas. Menos cosas, menos tiempo de limpieza y más espacio." },
    { title: "Mantén el hábito", explanation: "Dedica 10 minutos al día a un orden básico. Es más fácil que un día entero cada semana." },
  ],
  otro: [
    { title: "Escribe qué quieres conseguir", explanation: "Describe el objetivo con tus palabras y por qué te importa. Cuanto más claro, más fácil de conseguir." },
    { title: "Divídelo en pasos pequeños", explanation: "Piensa en 3 a 6 pasos. Si un paso es demasiado grande, divídelo otra vez." },
    { title: "Pon una fecha", explanation: "Un plazo real hace que empieces. Sin fecha, los objetivos se quedan en intenciones." },
    { title: "Revisa cada semana", explanation: "Una vez a la semana mira qué has avanzado y qué te frena. Ajusta el plan si hace falta." },
  ],
};
