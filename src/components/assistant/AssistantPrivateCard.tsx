"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AssistantPrivateCard as PrivateCard, AssistantAccessStatus } from "@/interfaces/assistant.interface";
import { purchaseHref } from "@/utils/purchase-recovery";
import { currencyFormat } from "@/utils";

const purchaseStatus = {
  approved: "Confirmado", pending: "Pendiente", awaiting_payment: "Pendiente de pago",
  review_required: "En revisión", expired: "Vencido", canceled: "Cancelado", rejected: "Rechazado",
} as const;
const accessStatus: Record<AssistantAccessStatus, string> = {
  available: "Disponible", redeemed: "Canjeado", refunded: "Reembolsado",
  expired: "Vencido", too_early: "Ingreso aún no habilitado", window_closed: "Ingreso cerrado",
  not_issued: "Por visualizar en Mis entradas",
};

function dateLabel(value: string, zone?: string | null) {
  const format = (timeZone: string) => new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
  try { return format(zone || "America/Guayaquil"); }
  catch { return format("America/Guayaquil"); }
}

function cardHref(card: PrivateCard) {
  const action = card.action;
  if (action.kind === "ticket" && action.accessId) return `/ticket/${encodeURIComponent(action.accessId)}`;
  if (action.kind === "purchase" && action.attemptId && action.method) {
    return purchaseHref({
      id: action.attemptId, method: action.method, event: action.slug ? { slug: action.slug, title: card.title } : null,
      status: card.kind === "purchase" ? card.status : "pending", ticketId: null, paymentUrl: null,
    });
  }
  return "/tickets";
}

export function AssistantPrivateCard({ card, onNavigate }: { card: PrivateCard; onNavigate?: () => void }) {
  return (
    <Card className="min-w-0 gap-2 rounded-xl border-neutral-800 bg-neutral-950 p-3 shadow-none" data-clarity-mask="true">
      <p className="break-words text-sm font-semibold text-white">{card.title}</p>
      <p className="flex items-start gap-1 text-xs text-muted-foreground">
        <CalendarDays className="mt-px size-3.5 shrink-0" aria-hidden="true" />
        {card.kind === "purchase" ? "Orden: " : "Evento: "}{dateLabel(card.date)}
      </p>
      {card.kind === "purchase" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="outline">{purchaseStatus[card.status]}</Badge>
            <span className="font-semibold text-primary">${currencyFormat(card.amountCents / 100)} {card.currency}</span>
          </div>
          <p className="text-xs text-muted-foreground">{card.method === "PAYPHONE" ? "PayPhone" : card.method === "SMARTPAY" ? "SmartPay" : "Compra registrada"}</p>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">{card.quantity} {card.quantity === 1 ? "entrada" : "entradas"}{card.sessionName && ` · ${card.sessionName}`}</p>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(card.counts).filter(([, count]) => count > 0).map(([status, count]) => (
              <Badge key={status} variant="outline" className="max-w-full whitespace-normal">{count} · {accessStatus[status as AssistantAccessStatus]}</Badge>
            ))}
          </div>
          {(card.opensAt || card.closesAt || card.expiresAt) && <dl className="space-y-1 text-xs text-muted-foreground">
            {card.opensAt && <div><dt className="inline">Ingreso desde </dt><dd className="inline text-white">{dateLabel(card.opensAt, card.timeZone)}</dd></div>}
            {card.closesAt && <div><dt className="inline">Cierre de ingreso </dt><dd className="inline text-white">{dateLabel(card.closesAt, card.timeZone)}</dd></div>}
            {card.expiresAt && <div><dt className="inline">Vigencia hasta </dt><dd className="inline text-white">{dateLabel(card.expiresAt, card.timeZone)}</dd></div>}
          </dl>}
        </>
      )}
      <Button asChild className="brand-button brand-button-motion w-full rounded-lg" onClick={onNavigate}>
        <Link href={cardHref(card)}>{card.action.label}<ArrowUpRight aria-hidden="true" /></Link>
      </Button>
    </Card>
  );
}
