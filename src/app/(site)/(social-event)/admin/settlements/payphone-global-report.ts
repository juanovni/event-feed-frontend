export type PayphoneReportEntry = { transactionId: string; actualProcessingCents: number };

const columns = {
  id: "id de transaccion",
  fee: "tarifa total",
  currency: "moneda",
  operation: "tipo de operacion",
  type: "tipo de transaccion",
  status: "estado",
};

const normalize = (value: unknown) => typeof value === "string"
  ? value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/[\s-]+/g, " ")
  : "";

export async function readPayphoneGlobalReport(file: File, currency: string) {
  if (!/\.xlsx$/i.test(file.name) || !file.size || file.size > 2 * 1024 * 1024) {
    throw new Error("Selecciona un reporte .xlsx de hasta 2 MB.");
  }

  let rows: Awaited<ReturnType<typeof readSheet>>;
  try {
    rows = await readSheet(file);
  } catch {
    throw new Error("No se pudo leer el Excel. Descarga de nuevo el Reporte global de PayPhone.");
  }
  const normalizedHeader = rows[0]?.map(normalize) ?? [];
  const requiredHeaders = Object.values(columns);
  if (requiredHeaders.some(name => normalizedHeader.indexOf(name) === -1 ||
    normalizedHeader.indexOf(name) !== normalizedHeader.lastIndexOf(name))) {
    throw new Error("El Excel debe ser un Reporte global de PayPhone con ID, Tarifa Total, Moneda, Estado y tipos de operación y transacción.");
  }
  const col = Object.fromEntries(Object.entries(columns).map(([key, name]) =>
    [key, normalizedHeader.indexOf(name)])) as Record<keyof typeof columns, number>;

  const entries: PayphoneReportEntry[] = [];
  const ids = new Set<string>();
  let ignored = 0;
  for (const [index, row] of rows.slice(1).entries()) {
    if (row.every(value => value == null || value === "")) continue;
    if (!["ingreso", "ingresos"].includes(normalize(row[col.operation])) ||
      !["cobros e commerce", "cobros ecommerce"].includes(normalize(row[col.type])) ||
      !["aprobado", "aprobada"].includes(normalize(row[col.status])) || normalize(row[col.currency]) !== currency.toLowerCase()) {
      ignored++;
      continue;
    }

    const rawId = row[col.id];
    const id = typeof rawId === "number" && Number.isSafeInteger(rawId) ? String(rawId) :
      typeof rawId === "string" ? rawId.trim() : "";
    const fee = row[col.fee];
    const signed = typeof fee === "number" ? fee :
      typeof fee === "string" && /^-?\d+(?:[.,]\d{1,2})?$/.test(fee.trim()) ? Number(fee.trim().replace(",", ".")) : NaN;
    const cents = Math.round(Math.abs(signed) * 100);
    if (!/^\d{1,120}$/.test(id) || !Number.isFinite(signed) ||
      Math.abs(Math.abs(signed) * 100 - cents) > 0.000001 || cents > 2147483647) {
      throw new Error(`Revisa el ID y la Tarifa Total de la fila ${index + 2} del Excel.`);
    }
    if (ids.has(id)) throw new Error(`El ID de transacción de la fila ${index + 2} está repetido.`);
    ids.add(id);
    entries.push({ transactionId: id, actualProcessingCents: cents });
    if (entries.length > 500) throw new Error("El Excel tiene más de 500 ventas elegibles. Descarga un rango de fechas menor.");
  }
  if (!entries.length) throw new Error(`El Excel no contiene ingresos e-commerce aprobados en ${currency}.`);
  return { entries, ignored };
}

// Defer loading the reader until an administrator selects an Excel report.
async function readSheet(file: File) {
  const { readSheet: readExcelSheet } = await import("read-excel-file/browser");
  return readExcelSheet(file);
}
