import { LocalFinance } from "@/components/bank/LocalFinance";
import { PageHeader } from "@/components/ui";

export default function ExtractosPage() {
  return (
    <>
      <PageHeader title="Extractos y dashboard privado" desc="Importa los extractos de imagin y N26 (CSV o Excel). Todo se procesa en tu navegador." />
      <LocalFinance />
    </>
  );
}
