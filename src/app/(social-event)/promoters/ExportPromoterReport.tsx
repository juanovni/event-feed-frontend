"use client";

import { Button } from "@/components/ui/button";
import type { ReportGroup } from "./PromoterReport";

function cell(value: string | number | null) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function ExportPromoterReport({ groups }: { groups: ReportGroup[] }) {
  function download() {
    const rows: (string | number | null)[][] = [["Evento", "Promotor", "Tipo", "Fecha", "Comprador", "Entradas", "Moneda", "Importe", "Referencia", "Responsable", "Estado", "Motivo de reversión"]];
    for (const group of groups) {
      for (const purchase of group.purchases) {
        rows.push([group.eventTitle, group.promoterName, "Comisión de compra", purchase.paidAt, purchase.buyerName, purchase.quantity, group.currency, (purchase.commissionCents / 100).toFixed(2), "", "", "Confirmada", ""]);
        for (const adjustment of purchase.adjustments) rows.push([group.eventTitle, group.promoterName, adjustment.type === "refund" ? "Devolución: ajuste de comisión" : "Contracargo: ajuste de comisión", adjustment.createdAt, purchase.buyerName, "", group.currency, (adjustment.amountCents / 100).toFixed(2), adjustment.reference, adjustment.recordedBy.name || adjustment.recordedBy.username, adjustment.reversedAt ? "Revertido" : "Activo", adjustment.reversalReason]);
        for (const adjustment of purchase.adjustments.filter(item => item.reversedAt)) rows.push([group.eventTitle, group.promoterName, "Reversión", adjustment.reversedAt, purchase.buyerName, "", group.currency, (adjustment.amountCents / 100).toFixed(2), adjustment.reference, adjustment.reversedBy?.name || adjustment.reversedBy?.username || "", "Revertido", adjustment.reversalReason]);
      }
      for (const payment of group.payments) rows.push([group.eventTitle, group.promoterName, "Pago registrado", payment.paidAt, "", "", group.currency, (payment.amountCents / 100).toFixed(2), payment.reference, payment.recordedBy.name || payment.recordedBy.username, "Registrado", ""]);
    }
    const csv = "\ufeff" + rows.map(row => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "reporte-promotores.csv"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <Button type="button" variant="outline" onClick={download}>Descargar detalle CSV</Button>;
}
