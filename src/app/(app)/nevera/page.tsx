import { ComingSoon } from "@/components/ComingSoon";
export default function Page() {
  return (
    <ComingSoon
      title="Nevera y compra"
      desc="Lo que tienes en casa, cuánto queda y cuándo caduca."
      does={["Registro de productos con foto, cantidad y fecha de caducidad.", "Aviso 3 días antes de que caduque algo, y el mismo día si ya ha caducado.", "Lista de la compra con lo que está por debajo del mínimo que tú fijes."]}
      needs={["Tú introduces la cantidad y la caducidad; la foto solo sirve de referencia.", "Decidir los mínimos de cada producto (por ejemplo, 2 yogures).", "Ninguna API de pago: todo se guarda en tu base privada."]}
    />
  );
}
