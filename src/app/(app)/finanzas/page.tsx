import { ComingSoon } from "@/components/ComingSoon";
export default function Page() {
  return (
    <ComingSoon
      title="Finanzas"
      desc="Tus dos cuentas bancarias a partir de los extractos que subes a mano."
      does={["Subida de extractos en Excel de cada cuenta, sin conectar tu banco.", "Ingresos, gastos y ahorro del mes, por categoría y por cuenta.", "Evolución mes a mes hacia tu objetivo de ahorro."]}
      needs={["Un extracto de cada banco (sin números de cuenta) para adaptar el formato.", "Decidir las categorías que quieres ver.", "Asesoramiento de inversión: no lo doy. Puedo explicarte criterios generales de fondos, ETF y acciones."]}
    />
  );
}
