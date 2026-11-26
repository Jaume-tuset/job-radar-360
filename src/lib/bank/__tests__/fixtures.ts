/**
 * DATOS SINTÉTICOS PARA PRUEBAS. No son extractos reales ni contienen datos de ninguna persona.
 * Sirven para comprobar cabeceras, formatos de importe y fecha, filas inválidas y duplicados.
 * Los nombres de comercio y las cifras son inventados.
 */

/** Formato imagin simulado: punto y coma, decimales con coma, líneas de cabecera antes de la tabla. */
export const IMAGIN_CSV = [
  "Titular: CUENTA DE PRUEBA",
  "Periodo: 01/01/2026 - 31/01/2026",
  "",
  "Fecha;Fecha valor;Concepto;Importe;Saldo",
  "05/01/2026;05/01/2026;NOMINA EMPRESA EJEMPLO SL;1.850,00;3.120,40",
  "06/01/2026;06/01/2026;RECIBO LUZ COMPANIA DEMO;-64,25;3.056,15",
  "07/01/2026;07/01/2026;MERCADONA TIENDA 123;-42,10;3.014,05",
  "07/01/2026;07/01/2026;MERCADONA TIENDA 123;-42,10;2.971,95",
  "09/01/2026;09/01/2026;TRASPASO A N26 PROPIA;-300,00;2.671,95",
  "31/13/2026;31/01/2026;FECHA MALA;-1,00;2.670,95",
  "10/01/2026;10/01/2026;;abc;2.670,95",
].join("\n");

/** Formato N26 simulado: coma, cabeceras en inglés, punto como decimal. */
export const N26_CSV = [
  "Date,Payee,Account number,Transaction type,Payment reference,Amount (EUR),Amount (Foreign Currency),Type Foreign Currency,Exchange Rate",
  "2026-01-03,Spotify AB,DE00 0000 0000,Direct Debit,SPOT-JAN,-10.99,,,",
  "2026-01-04,,DE00 0000 0000,Transfer from imagin,Traspaso desde imagin,300.00,,,",
  "2026-01-05,Restaurante Demo,DE00 0000 0000,MasterCard Payment,,-18.5,,,",
  "2026-01-05,Restaurante Demo,DE00 0000 0000,MasterCard Payment,,-18.5,,,",
].join("\n");

/** Mismo contenido que IMAGIN_CSV pero en un libro Excel con fechas como número de serie. */
export const IMAGIN_ROWS_XLSX: (string | number | null)[][] = [
  ["Fecha", "Fecha valor", "Concepto", "Importe", "Saldo"],
  [46027, 46027, "NOMINA EMPRESA EJEMPLO SL", 1850, 3120.4],
  [46028, 46028, "RECIBO LUZ COMPANIA DEMO", -64.25, 3056.15],
];
