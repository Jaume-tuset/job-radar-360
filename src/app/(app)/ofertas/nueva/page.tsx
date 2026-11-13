import { ManualOfferForm } from "@/components/ManualOfferForm";
import { PageHeader } from "@/components/ui";

export default function NewOffer() {
  return (
    <>
      <PageHeader
        title="Añadir oferta manual"
        desc="Para portales sin API autorizada (LinkedIn, Indeed, Tecnoempleo…). No se hace scraping: pega los datos de la vacante y se puntúa con el mismo motor. El enlace se revisa en cada ejecución diaria."
      />
      <ManualOfferForm />
    </>
  );
}
