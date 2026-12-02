"use client";

import { useEffect, useState } from "react";
import { eventApi } from "@/api/event.api";

type Status = { currency: string; review: { amountCents: number; createdAt: string } | null; payment: { amountCents: number; paidAt: string; reference: string; recordedBy: { name: string | null; username: string } } | null; changed: boolean; differenceCents: number | null };
const money = (value: number, currency: string) => new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(value / 100);
export function OrganizerSettlementStatus({ eventId, currency }: { eventId: string; currency: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    eventApi.get<Status[]>(`/settlements/events/${encodeURIComponent(eventId)}/status`).then(response => { if (active) setStatus(response.data.find(item => item.currency === currency) ?? null); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [eventId, currency]);
  if (error) return <p role="alert" className="text-sm text-destructive">No se pudo consultar el estado de la liquidación.</p>;
  if (!status) return null;
  return <div className="space-y-1 text-sm">
    <p className="text-muted-foreground">El importe revisado no incluye devoluciones ni contracargos.</p>
    {status.payment ? <p>Pago registrado: {money(status.payment.amountCents, currency)} · {new Date(status.payment.paidAt).toLocaleDateString("es-EC")} · {status.payment.reference} · Registrado por {status.payment.recordedBy.name || status.payment.recordedBy.username}</p> : status.review && <p>Revisada el {new Date(status.review.createdAt).toLocaleDateString("es-EC")}: {money(status.review.amountCents, currency)}. Pago aún no registrado.</p>}
    {status.changed && <p role="alert" className="text-destructive">Los datos cambiaron desde {status.payment ? "el pago registrado" : "la revisión"}. {status.differenceCents === null ? "La diferencia está pendiente de conciliación." : `Diferencia: ${money(status.differenceCents, currency)}.`} Pendiente de revisión.</p>}
  </div>;
}
