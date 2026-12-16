"use client";

import { useEffect, useRef, useState } from "react";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type User = { name: string | null; username: string };
type Review = { id: string; amountCents: number; createdAt: string; reviewer: User };
type Status = { currency: string; currentAmountCents: number | null; pendingFees: number; adjustmentCents?: number; exposureCents?: number; deficitCents?: number; afterPaymentAdjustmentCents?: number; afterPaymentExposureCents?: number; availability: { status: string }; reviews: Review[]; payment: { id: string; amountCents: number; paidAt: string; reference: string; recordedBy: User } | null; changed: boolean; differenceCents: number | null };
const money = (value: number, currency: string) => new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(value / 100);

export function OrganizerSettlementReview({ eventId, reconciliationRevision = 0, onUpdated }: { eventId: string; reconciliationRevision?: number; onUpdated?: () => Promise<void> }) {
  const [rows, setRows] = useState<Status[]>([]);
  const [error, setError] = useState(false);
  async function load() {
    try { const response = await eventApi.get<Status[]>(`/settlements/admin/events/${encodeURIComponent(eventId)}/settlements`); setRows(response.data); setError(false); }
    catch { setError(true); }
  }
  useEffect(() => { void load(); }, [eventId, reconciliationRevision]);
  return <div className="space-y-3 border-t pt-3">
    {error && <p role="alert" className="text-sm text-destructive">No se pudo cargar la revisión.</p>}
    {!error && rows.length === 0 && <p className="text-sm text-muted-foreground">No hay ventas pagadas con liquidación.</p>}
    {rows.map(row => <SettlementCurrency key={row.currency} eventId={eventId} row={row} reload={async () => { await load(); await onUpdated?.(); }} />)}
  </div>;
}

function SettlementCurrency({ eventId, row, reload }: { eventId: string; row: Status; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const request = useRef<string | null>(null);
  const base = `/settlements/admin/events/${encodeURIComponent(eventId)}/settlements/${encodeURIComponent(row.currency)}`;
  async function review() {
    setBusy(true);
    try { await eventApi.post(base + "/review"); await reload(); toast.success("Revisión registrada."); }
    catch (error: unknown) { toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message ?? "No se pudo registrar la revisión."); }
    finally { setBusy(false); }
  }
  async function pay(event: React.FormEvent) {
    event.preventDefault();
    const paidAt = new Date(date + "T00:00:00");
    if (!date || Number.isNaN(paidAt.getTime()) || paidAt > new Date() || !reference.trim() || !row.reviews[0]) { toast.error("Revisa la fecha y la referencia."); return; }
    if (!request.current) request.current = crypto.randomUUID();
    setBusy(true);
    try {
      await eventApi.post(base + "/payment", { id: request.current, reviewId: row.reviews[0].id, paidAt: paidAt.toISOString(), reference: reference.trim() });
      request.current = null; setUncertain(false); setOpen(false); await reload(); toast.success("Pago registrado.");
    } catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      if (response) { request.current = null; setUncertain(false); } else setUncertain(true);
      toast.error(response?.data?.message ?? "No se pudo confirmar. Reintenta con los mismos datos.");
    } finally { setBusy(false); }
  }
  return <div className="space-y-3 rounded-lg bg-muted/40 p-3 text-sm">
    <p className="font-medium">Liquidación en {row.currency}</p>
    {Boolean(row.adjustmentCents) && <p>Ajustes del corte: {money(row.adjustmentCents ?? 0, row.currency)}</p>}
    {Boolean(row.exposureCents) && <p>Principal reservado en el corte: {money(row.exposureCents ?? 0, row.currency)}</p>}
    {Boolean(row.deficitCents) && <p>Saldo que excede el desembolso disponible: {money(row.deficitCents ?? 0, row.currency)}</p>}
    {Boolean(row.afterPaymentExposureCents) && <p>Principal en revisión después del pago: {money(row.afterPaymentExposureCents ?? 0, row.currency)}</p>}
    {Boolean(row.afterPaymentAdjustmentCents) && <p>Ajustes posteriores al pago: {money(row.afterPaymentAdjustmentCents ?? 0, row.currency)}</p>}
    <p>{row.currentAmountCents === null ? `Costos pendientes de conciliar: ${row.pendingFees}` : `Importe actual conciliado: ${money(row.currentAmountCents, row.currency)}`}</p>
    {row.changed && <p role="alert" className="text-destructive">Los datos cambiaron desde la {row.payment ? "liquidación pagada" : "última revisión"}. {row.differenceCents === null ? "Concilia los costos para calcular la diferencia." : `Diferencia actual: ${money(row.differenceCents, row.currency)}.`} Requiere revisión manual.</p>}
    {row.payment ? <p>Pago registrado: {money(row.payment.amountCents, row.currency)} · {new Date(row.payment.paidAt).toLocaleDateString("es-EC")} · {row.payment.reference} · {row.payment.recordedBy.name || row.payment.recordedBy.username}</p> : <>
      <Button type="button" size="sm" variant="outline" disabled={busy || row.availability.status !== "available" || row.pendingFees > 0} onClick={review}>{row.reviews.length ? "Registrar nueva revisión" : "Revisar liquidación"}</Button>
      {row.reviews.length > 0 && !row.changed && row.pendingFees === 0 && <>{!open ? <Button type="button" size="sm" className="ml-2" disabled={busy || row.reviews[0].amountCents <= 0 || row.availability.status !== "available"} onClick={() => setOpen(true)}>Registrar pago</Button> : <form onSubmit={pay} className="space-y-2">
        <p>Registra la transferencia realizada fuera de la plataforma por {money(row.reviews[0].amountCents, row.currency)}. Esta acción no envía dinero.</p>
        <div className="flex flex-wrap gap-2"><label>Fecha<Input type="date" value={date} onChange={e => setDate(e.target.value)} disabled={busy || uncertain} required /></label><label>Referencia<Input value={reference} maxLength={120} onChange={e => setReference(e.target.value)} disabled={busy || uncertain} required /></label></div>
        {uncertain && <p>No se confirmó la respuesta. Reintenta con los mismos datos.</p>}
        <div className="flex gap-2"><Button size="sm" type="submit" disabled={busy}>{uncertain ? "Reintentar" : "Guardar pago"}</Button><Button size="sm" type="button" variant="outline" disabled={busy || uncertain} onClick={() => setOpen(false)}>Cancelar</Button></div>
      </form>}</>}
    </>}
    {row.reviews.length > 0 && <details><summary className="cursor-pointer">Historial de revisiones</summary><ul className="mt-2 space-y-1">{row.reviews.map(item => <li key={item.id}>{new Date(item.createdAt).toLocaleString("es-EC")} · {money(item.amountCents, row.currency)} · {item.reviewer.name || item.reviewer.username}</li>)}</ul></details>}
  </div>;
}
