"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { ReportGroup } from "./PromoterReport";

const money = (amount: number, currency: string) => new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(amount / 100);

export function PromoterPayments({ group, organizer }: { group: ReportGroup; organizer: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const request = useRef<{ id: string; signature: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !date || !reference.trim()) {
      toast.error("Ingresa un importe válido, la fecha y la referencia.");
      return;
    }
    const cents = Math.round(Number(amount) * 100);
    const paidAt = new Date(date + "T00:00:00");
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents > group.balanceCents || Number.isNaN(paidAt.getTime()) || paidAt > new Date()) {
      toast.error("Revisa el importe pendiente y la fecha del pago.");
      return;
    }
    const payload = { promoterId: group.promoterId, currency: group.currency, amountCents: cents, paidAt: paidAt.toISOString(), reference: reference.trim() };
    const signature = JSON.stringify(payload);
    if (!request.current) request.current = { id: crypto.randomUUID(), signature };
    if (request.current.signature !== signature) {
      toast.error("Debes reintentar el pago anterior para verificar si se registró.");
      return;
    }
    setPending(true);
    try {
      await eventApi.post(`/promoters/events/${encodeURIComponent(group.eventId)}/payments`, { ...payload, id: request.current.id });
      request.current = null;
      setUncertain(false);
      setOpen(false);
      setAmount("");
      setDate("");
      setReference("");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["promoter-event-report"] }), queryClient.invalidateQueries({ queryKey: ["promoter-report-mine"] })]);
      toast.success("Pago registrado.");
    } catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      if (response) { request.current = null; setUncertain(false); }
      else setUncertain(true);
      toast.error(response?.data?.message ?? "No se pudo confirmar el registro. Reintenta con los mismos datos.");
    } finally { setPending(false); }
  }

  return <div className="space-y-3 border-t pt-3">
    <dl className="grid gap-3 sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Ajustes de comisión</dt><dd className="font-semibold">−{money(group.adjustmentCents, group.currency)}</dd></div><div><dt className="text-xs text-muted-foreground">Comisión ajustada</dt><dd className="font-semibold">{money(group.netCommissionCents, group.currency)}</dd></div><div><dt className="text-xs text-muted-foreground">Pagos registrados</dt><dd className="font-semibold">{money(group.paidCents, group.currency)}</dd></div><div><dt className="text-xs text-muted-foreground">Pendiente estimado</dt><dd className="font-semibold">{money(group.balanceCents, group.currency)}</dd></div>{group.overpaidCents > 0 && <div><dt className="text-xs text-destructive">Exceso pagado pendiente de resolver</dt><dd className="font-semibold text-destructive">{money(group.overpaidCents, group.currency)}</dd></div>}</dl>
    {group.payments.length > 0 && <details><summary className="cursor-pointer text-sm font-medium">Ver pagos registrados</summary><ul className="mt-2 space-y-2">{group.payments.map(payment => <li key={payment.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-gray-50 p-3 text-sm"><span>{new Date(payment.paidAt).toLocaleDateString("es-EC")} · {payment.reference} · Registrado por {payment.recordedBy.name || payment.recordedBy.username}</span><span className="font-medium">{money(payment.amountCents, group.currency)}</span></li>)}</ul></details>}
    {organizer && (group.balanceCents > 0 || open) && <div className="space-y-3">
      {!open && <Button type="button" variant="outline" onClick={() => setOpen(true)}>Registrar pago</Button>}
      {open && <form onSubmit={submit} className="space-y-3 rounded-lg bg-gray-50 p-3">
        <p className="text-sm text-muted-foreground">Registra un pago realizado fuera de la plataforma. Esta acción no transfiere dinero.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs">Importe ({group.currency})<Input className="mt-1" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} disabled={pending || uncertain} required /></label>
          <label className="text-xs">Fecha del pago<Input className="mt-1" type="date" value={date} onChange={e => setDate(e.target.value)} disabled={pending || uncertain} required /></label>
          <label className="text-xs">Referencia<Input className="mt-1" value={reference} maxLength={120} onChange={e => setReference(e.target.value)} disabled={pending || uncertain} required /></label>
        </div>
        {uncertain && <p className="text-sm text-muted-foreground">No se confirmó la respuesta. Reintenta con estos mismos datos para evitar duplicados.</p>}
        <div className="flex gap-2"><Button type="submit" disabled={pending}>{pending ? "Guardando…" : uncertain ? "Reintentar" : "Guardar pago"}</Button><Button type="button" variant="outline" disabled={pending || uncertain} onClick={() => { setOpen(false); request.current = null; }}>Cancelar</Button></div>
      </form>}
    </div>}
  </div>;
}
