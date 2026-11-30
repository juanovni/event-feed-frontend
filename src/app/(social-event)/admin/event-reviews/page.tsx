"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { eventApi } from "@/api/event.api";
import { EventReviewEstimates, EventReviewSummary, reviewMoney, type TicketEstimate } from "@/components/events/event-review-summary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatReviewCommission, type CommissionMode, type EventReview } from "@/interfaces/event-review.interface";
import { useAuthStore } from "@/store";
import { getTicketPriceWithTax } from "@/utils/ticket-sale-price";

type ReviewAction =
  | { action: "preview" | "approve"; type: CommissionMode; value: number }
  | { action: "return"; note: string };

function ReviewCard({ event }: { event: EventReview }) {
  const [type, setType] = useState<CommissionMode>("percent");
  const [value, setValue] = useState(String((event.submittedCommissionValue ?? 0) / 10_000));
  const [note, setNote] = useState("");
  const [estimate, setEstimate] = useState<{ key: string; tickets: TicketEstimate[] }>();
  const queryClient = useQueryClient();
  const commission = Math.round(Number(value) * (type === "percent" ? 10_000 : 100));
  const validCommission = value !== "" && Number.isSafeInteger(commission) && commission >= 0
    && commission <= (type === "percent" ? 1_000_000 : 2147483647);
  const estimateKey = `${type}:${commission}`;

  const mutation = useMutation({
    mutationFn: async ({ action, ...body }: ReviewAction) => {
      return (await eventApi.post<TicketEstimate[] | { publicationStatus: string }>(
        `/event-reviews/admin/${event.id}/${action}`, { ...body, updatedAt: event.updatedAt },
      )).data;
    },
    onSuccess: (data, request) => {
      if (request.action === "preview" && Array.isArray(data)) {
        setEstimate({ key: `${request.type}:${request.value}`, tickets: data });
        return;
      }
      if (!Array.isArray(data)) {
        toast.success(data.publicationStatus === "published"
          ? "Evento publicado"
          : data.publicationStatus === "awaiting_organizer" ? "Propuesta enviada al organizador" : "Evento devuelto");
      }
      void queryClient.invalidateQueries({ queryKey: ["event-reviews"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["nearby-events"] });
      void queryClient.invalidateQueries({ queryKey: ["event-by-slug"] });
    },
    onError: error => toast.error(isAxiosError(error) ? error.response?.data?.message ?? "No se pudo actualizar el evento." : "No se pudo actualizar el evento."),
  });

  return (
    <article className="space-y-4 rounded-2xl border border-neutral-800 bg-card p-5">
      <EventReviewSummary event={event} />
      <p className="text-sm text-muted-foreground">Organizador · {event.user.name || event.user.username}</p>
      {event.description && <p className="whitespace-pre-wrap text-sm">{event.description}</p>}
      <a href={event.mediaUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary underline underline-offset-4">Ver afiche o video</a>

      {event.eventTicketTypes.length > 0 && (
        <ul className="space-y-1 text-sm">
          {event.eventTicketTypes.map(ticket => (
            <li key={ticket.id}>{ticket.name} · {reviewMoney(Math.round(getTicketPriceWithTax(ticket.price) * 100))} · {ticket.quantity} disponibles</li>
          ))}
        </ul>
      )}
      {event.reviewNote && <p className="whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm">{event.reviewNote}</p>}

      {event.publicationStatus === "in_review" && (
        <>
          <p className="text-sm text-muted-foreground">
            {event.submittedCommissionValue === null ? "El organizador debe confirmar la comisión." : `Referencia al enviar · ${formatReviewCommission("percent", event.submittedCommissionValue)}`}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`commission-type-${event.id}`}>Modalidad de comisión</Label>
              <select id={`commission-type-${event.id}`} value={type} onChange={e => { setType(e.target.value as CommissionMode); setValue(""); }} className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                <option value="percent">Porcentaje sobre la base de la entrada</option>
                <option value="fixed">Monto fijo por entrada pagada</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`commission-value-${event.id}`}>{type === "percent" ? "Porcentaje (%)" : "Monto fijo (USD)"}</Label>
              <Input id={`commission-value-${event.id}`} type="number" min="0" max={type === "percent" ? 100 : undefined} step={type === "percent" ? "0.0001" : "0.01"} value={value} onChange={e => setValue(e.target.value)} />
            </div>
          </div>
          {estimate?.key === estimateKey && <EventReviewEstimates estimates={estimate.tickets} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" type="button" disabled={!validCommission || mutation.isPending} onClick={() => mutation.mutate({ action: "preview", type, value: commission })}>Calcular estimación</Button>
            <Button type="button" disabled={!validCommission || estimate?.key !== estimateKey || mutation.isPending} onClick={() => mutation.mutate({ action: "approve", type, value: commission })}>
              {type === "percent" && commission === event.submittedCommissionValue ? "Aprobar y publicar" : "Enviar propuesta"}
            </Button>
          </div>
        </>
      )}
      {event.publicationStatus === "awaiting_organizer" && event.platformCommissionType && event.platformCommissionValue !== null && (
        <p className="text-sm">Comisión propuesta · {formatReviewCommission(event.platformCommissionType, event.platformCommissionValue)}</p>
      )}
      {event.publicationStatus !== "changes_requested" && (
        <div className="space-y-2 border-t border-neutral-800 pt-4">
          <Label htmlFor={`review-note-${event.id}`}>Motivo para solicitar cambios</Label>
          <Textarea id={`review-note-${event.id}`} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} />
          <Button type="button" variant="outline" disabled={!note.trim() || mutation.isPending} onClick={() => mutation.mutate({ action: "return", note })}>Devolver al organizador</Button>
        </div>
      )}
    </article>
  );
}

export default function EventReviewsAdminPage() {
  const user = useAuthStore(state => state.user);
  const { data = [], isPending, isError } = useQuery({
    queryKey: ["event-reviews", "admin", user?.id],
    queryFn: async () => (await eventApi.get<EventReview[]>("/event-reviews/admin")).data,
    enabled: user?.role === "admin",
  });

  if (user?.role !== "admin") return <p>Esta sección requiere acceso de administrador.</p>;

  return (
    <div className="space-y-5 px-2 pt-12 md:pt-0">
      <h1 className="text-2xl font-bold">Eventos por aprobar</h1>
      {isPending ? <p role="status">Cargando eventos…</p> : isError ? <p role="alert">No se pudo cargar la bandeja de revisión.</p> : !data.length ? (
        <p className="text-muted-foreground">No hay eventos pendientes.</p>
      ) : data.map(event => <ReviewCard key={`${event.id}:${event.updatedAt}`} event={event} />)}
    </div>
  );
}
