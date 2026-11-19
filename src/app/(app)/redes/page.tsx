import { ComingSoon } from "@/components/ComingSoon";
export default function Page() {
  return (
    <ComingSoon
      title="Redes sociales"
      desc="Tu Instagram como tarjeta de presentación: comentarios, mensajes y publicaciones."
      does={["Ver comentarios y mensajes directos nuevos de tu cuenta, y responder desde la app.", "Preparar publicaciones y programarlas, con tu aprobación antes de que salgan.", "Ver cómo evoluciona tu perfil."]}
      needs={["Cuenta de Instagram profesional (creador o empresa) y su autorización en Meta.", "Tu usuario de Instagram para enlazar la cuenta.", "Ninguna publicación automática: todo lo confirmas tú."]}
    />
  );
}
