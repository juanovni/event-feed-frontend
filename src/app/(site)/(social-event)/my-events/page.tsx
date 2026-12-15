"use client";

import { UnifiedEventPrice } from "./UnifiedEventPrice";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { useSmartPayAccess } from "@/hooks/useSmartPayAccess";
import { EventPaymentRow, type Connection } from "../sales/SmartPayAccounts";
import { eventApi } from "@/api/event.api";
import { CreateEventDialog } from "@/components/events/add-event-step/CreateEventDialog";
import { EventReviewEstimates, EventReviewSummary, type TicketEstimate } from "@/components/events/event-review-summary";
import { Button } from "@/components/ui/button";
import { formatReviewCommission, type EventReview } from "@/interfaces/event-review.interface";
import { useAuthStore, useEventDialogStore } from "@/store";

function ProposedCommission({ event }: { event: EventReview }) {
  const queryClient = useQueryClient();
  const { data, isPending, isError } = useQuery({
    queryKey: ["event-reviews", "estimate", event.id, event.updatedAt],
    queryFn: async () => (await eventApi.get<TicketEstimate[]>(`/event-reviews/mine/${event.id}/estimate`)).data,
  });
  const accept = useMutation({
    mutationFn: () => eventApi.post(`/event-reviews/mine/${event.id}/accept`, { updatedAt: event.updatedAt }),
    onSuccess: () => {
      toast.success("Condiciones aceptadas. Tu evento ya está publicado.");
      void queryClient.invalidateQueries({ queryKey: ["event-reviews"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["nearby-events"] });
      void queryClient.invalidateQueries({ queryKey: ["event-by-slug"] });
    },
    onError: error => toast.error(isAxiosError(error) ? error.response?.data?.message ?? "No se pudo aceptar la propuesta." : "No se pudo aceptar la propuesta."),
  });

  if (!event.platformCommissionType || event.platformCommissionValue === null) return null;
  return (
    <div className="space-y-3 border-t border-neutral-800 pt-4">
      <p className="text-sm">
        Comisión propuesta de TheNextTicket · <strong>{formatReviewCommission(event.platformCommissionType, event.platformCommissionValue)}</strong>
      </p>
      {isPending && <p role="status" className="text-sm text-muted-foreground">Calculando la liquidación estimada…</p>}
      {isError && <p role="alert" className="text-sm text-muted-foreground">No se pudo calcular la liquidación de la propuesta.</p>}
      {data && <EventReviewEstimates estimates={data} />}
      <Button type="button" className="brand-button" disabled={!data || accept.isPending} onClick={() => accept.mutate()}>
        Aceptar condiciones y publicar
      </Button>
    </div>
  );
}

export default function MyEventsPage() {
  const user = useAuthStore(state => state.user);
  const { data: smartPayAllowed } = useSmartPayAccess();
  const openCreate = useEventDialogStore(state => state.openDialog);
  const { data: accounts, isError: accountsError } = useQuery({
    queryKey: ["smartpay-accounts", user?.id],
    queryFn: async () => (await eventApi.get<Connection[]>("/smartpay/connections")).data,
    enabled: !!smartPayAllowed,
  });
  const activeAccounts = accounts?.filter(account => account.status === "ACTIVE");
  const [revision, setRevision] = useState<EventReview | null>(null);
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["event-reviews", "mine", user?.id],
    queryFn: async () => (await eventApi.get<EventReview[]>("/event-reviews/mine")).data,
    enabled: !!user?.id,
  });

  return (
    <div className="space-y-5 px-2 pt-12 md:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Mis eventos</h1>
        {user?.role === "publisher" && <Button type="button" className="brand-button" onClick={openCreate}>Crear evento</Button>}
      </div>
      {isPending ? <p role="status">Cargando eventos…</p> : isError ? <p role="alert">No se pudieron cargar tus eventos.</p> : !data.length ? (
        <p className="text-muted-foreground">Aún no has enviado eventos a revisión.</p>
      ) : data.map(event => (
        <article key={event.id} className="space-y-4 rounded-2xl border border-neutral-800 bg-card p-5">
          <EventReviewSummary event={event} />
          {event.publicationStatus === "in_review" && <p className="text-sm text-muted-foreground">El evento se publicará después de la revisión y, si cambia la comisión, de tu aceptación.</p>}
          {event.publicationStatus === "changes_requested" && (
            <>
              {event.reviewNote && <p className="whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm">{event.reviewNote}</p>}
              <Button type="button" variant="outline" onClick={() => setRevision(event)}>Corregir evento</Button>
            </>
          )}
          {smartPayAllowed && user?.id && (event.smartPayConnectionId || event.eventTicketTypes.some(ticket => ticket.price > 0)) && (
            <section className="space-y-2 border-t border-border pt-4">
              <h2 className="text-sm font-semibold">Métodos de pago</h2>
              <p className="text-sm text-muted-foreground">
                PayPhone · {event.smartPayPaused && event.smartPayConnectionId ? "SmartPay desactivado" : activeAccounts?.some(account => account.id === event.smartPayConnectionId) ? "SmartPay disponible" : "SmartPay requiere una cuenta activa vinculada"}
              </p>
              {accountsError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar tus cuentas SmartPay.</p>}
              {(activeAccounts || event.smartPayConnectionId) && (
                <EventPaymentRow
                  key={event.smartPayConnectionId ?? "off"}
                  event={{ ...event, smartPayConnectionId: event.smartPayConnectionId ?? null }}
                  label="Cuenta para transferencias SmartPay"
                  accounts={activeAccounts ?? []}
                  userId={user.id}
                />
              )}
              <Link href="/smartpay" className="text-sm font-semibold text-primary underline underline-offset-4">
                Configurar SmartPay
              </Link>
            </section>
          )}
          {event.publicationStatus === "awaiting_organizer" && <ProposedCommission event={event} />}
          {event.publicationStatus === "published" && event.eventTicketTypes.some(ticket => ticket.price > 0) && <UnifiedEventPrice eventId={event.id} />}
          {event.publicationStatus === "published" && (
            <>
              {event.platformCommissionType && event.platformCommissionValue !== null && (
                <p className="text-sm">Comisión aprobada · {formatReviewCommission(event.platformCommissionType, event.platformCommissionValue)}</p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <Link href={`/p/${encodeURIComponent(event.slug)}`} className="text-sm font-semibold text-primary underline underline-offset-4">Ver evento</Link>
              </div>
            </>
          )}
        </article>
      ))}
      {revision && <CreateEventDialog key={revision.id} revision={revision} open onOpenChange={open => { if (!open) setRevision(null); }} />}
    </div>
  );
}
