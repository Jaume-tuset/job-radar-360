import { ComingSoon } from "@/components/ComingSoon";
export default function Page() {
  return (
    <ComingSoon
      title="Correo"
      desc="Tu Gmail: qué te han contestado y qué tienes que responder."
      does={["Lista de correos sin contestar, con el remitente, el asunto y los días de espera.", "Respuestas que te han llegado a tus candidaturas y entrevistas.", "Borradores de respuesta que tú revisas y envías."]}
      needs={["Revisión diaria del correo (tarea programada) con la cuenta tusetjaume7@gmail.com.", "Decidir qué correos cuentan: solo empresas y candidaturas, o también alquileres.", "Ningún envío automático: cada respuesta la confirmas tú."]}
    />
  );
}
