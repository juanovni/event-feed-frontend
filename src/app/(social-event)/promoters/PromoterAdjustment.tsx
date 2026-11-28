"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { ReportGroup } from "./PromoterReport";

type Purchase = ReportGroup["purchases"][number];
const money = (amount: number, currency: string) => new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(amount / 100);

export function PromoterAdjustment({ group, purchase, organizer }: { group: ReportGroup; purchase: Purchase; organizer: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"refund" | "chargeback">("refund");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const request = useRef<{ id: string; signature: string } | null>(null);
  const remaining = purchase.commissionCents - purchase.adjustments.reduce((sum, item) => sum + (item.reversedAt ? 0 : item.amountCents), 0);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const cents = Math.round(Number(amount) * 100);
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(cents) || cents <= 0 || cents > remaining || !reference.trim()) {
      toast.error("Ingresa una reducción válida y una referencia.");
      return;
    }
    const payload = { ticketId: purchase.id, type, amountCents: cents, reference: reference.trim() };
    const signature = JSON.stringify(payload);
    if (!request.current) request.current = { id: crypto.randomUUID(), signature };
    if (request.current.signature !== signature) { toast.error("Reintenta el ajuste anterior con los mismos datos."); return; }
    setPending(true);
    try {
      await eventApi.post(`/promoters/events/${encodeURIComponent(group.eventId)}/adjustments`, { ...payload, id: request.current.id });
      request.current = null;
      setUncertain(false); setOpen(false); setAmount(""); setReference("");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["promoter-event-report"] }), queryClient.invalidateQueries({ queryKey: ["promoter-report-mine"] })]);
      toast.success("Ajuste registrado.");
    } catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      if (response) { request.current = null; setUncertain(false); } else setUncertain(true);
      toast.error(response?.data?.message ?? "No se pudo confirmar el registro. Reintenta con los mismos datos.");
    } finally { setPending(false); }
  }

  return <div className="w-full space-y-2 border-t pt-2">
    {purchase.adjustments.map(item => <AdjustmentEntry key={item.id} item={item} eventId={group.eventId} currency={group.currency} organizer={organizer} />)}
    {organizer && (remaining > 0 || open) && <>{!open ? <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>Registrar ajuste</Button> : <form onSubmit={submit} className="space-y-2">
      <p className="text-xs text-muted-foreground">Registra la reducción de comisión correspondiente a una devolución o contracargo ya identificado. No mueve dinero. Comisión disponible: {money(remaining, group.currency)}.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-xs">Motivo<select className="mt-1 block h-9 w-full rounded-md border bg-white px-2" value={type} onChange={e => setType(e.target.value as "refund" | "chargeback")} disabled={pending || uncertain}><option value="refund">Devolución</option><option value="chargeback">Contracargo</option></select></label>
        <label className="text-xs">Reducción de comisión ({group.currency})<Input className="mt-1" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} disabled={pending || uncertain} required /></label>
        <label className="text-xs">Referencia<Input className="mt-1" value={reference} maxLength={120} onChange={e => setReference(e.target.value)} disabled={pending || uncertain} required /></label>
      </div>
      {uncertain && <p className="text-xs">No se confirmó la respuesta. Reintenta con los mismos datos.</p>}
      <div className="flex gap-2"><Button size="sm" type="submit" disabled={pending}>{pending ? "Guardando…" : uncertain ? "Reintentar" : "Guardar ajuste"}</Button><Button size="sm" type="button" variant="outline" disabled={pending || uncertain} onClick={() => setOpen(false)}>Cancelar</Button></div>
    </form>}</>}
  </div>;
}

function AdjustmentEntry({ item, eventId, currency, organizer }: { item: Purchase["adjustments"][number]; eventId: string; currency: string; organizer: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  async function reverse(event: React.FormEvent) {
    event.preventDefault();
    if (!reason.trim()) { toast.error("Indica el motivo de la reversión."); return; }
    setPending(true);
    try {
      await eventApi.post(`/promoters/events/${encodeURIComponent(eventId)}/adjustments/${encodeURIComponent(item.id)}/reverse`, { reason: reason.trim() });
      setUncertain(false);
      setOpen(false);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["promoter-event-report"] }), queryClient.invalidateQueries({ queryKey: ["promoter-report-mine"] })]);
      toast.success("Ajuste revertido.");
    } catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      setUncertain(!response);
      toast.error(response?.data?.message ?? "No se pudo confirmar la reversión. Reintenta con el mismo motivo.");
    } finally { setPending(false); }
  }
  return <div className="space-y-2 text-xs text-muted-foreground">
    <p>{item.type === "refund" ? "Devolución" : "Contracargo"} · −{money(item.amountCents, currency)} · {item.reference} · {new Date(item.createdAt).toLocaleDateString("es-EC")} · Registrado por {item.recordedBy.name || item.recordedBy.username}</p>
    {item.reversedAt ? <p>Revertido el {new Date(item.reversedAt).toLocaleDateString("es-EC")} por {item.reversedBy?.name || item.reversedBy?.username}: {item.reversalReason}</p> : organizer && (!open ? <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>Revertir ajuste</Button> : <form onSubmit={reverse} className="space-y-2">
      <p>La comisión se restablecerá. El ajuste original permanecerá en el historial.</p>
      <label>Motivo de la reversión<Input className="mt-1" value={reason} maxLength={300} onChange={e => setReason(e.target.value)} disabled={pending || uncertain} required /></label>
      {uncertain && <p>No se confirmó la respuesta. Reintenta con el mismo motivo.</p>}
      <div className="flex gap-2"><Button type="submit" size="sm" disabled={pending}>{pending ? "Guardando…" : uncertain ? "Reintentar" : "Confirmar reversión"}</Button><Button type="button" size="sm" variant="outline" disabled={pending || uncertain} onClick={() => setOpen(false)}>Cancelar</Button></div>
    </form>)}
  </div>;
}
