import { Badge } from "@/components/ui/badge";
import { type EventReview, eventReviewStatusLabels } from "@/interfaces/event-review.interface";

const currency = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
export const reviewMoney = (cents: number) => currency.format(cents / 100);

export type TicketEstimate = {
  id: string;
  name: string;
  buyerTotal: number;
  platformFee: number;
  processingFee: number;
  organizerNet: number;
};

export function EventReviewSummary({ event }: { event: EventReview }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <h2 className="break-words text-lg font-semibold">{event.title}</h2>
        <p className="text-sm text-muted-foreground">{new Date(event.eventDate).toLocaleString("es-EC")} · {event.location}</p>
      </div>
      <Badge variant="outline">{eventReviewStatusLabels[event.publicationStatus]}</Badge>
    </div>
  );
}

export function EventReviewEstimates({ estimates }: { estimates: TicketEstimate[] }) {
  if (!estimates.length) return <p className="text-sm text-muted-foreground">Este evento no tiene tipos de entrada configurados.</p>;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-neutral-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {["Entrada", "Precio final", "Payphone", "TheNextTicket", "Liquidación estimada"].map(label =>
                <th scope="col" className="px-3 py-2 font-semibold" key={label}>{label}</th>,
              )}
            </tr>
          </thead>
          <tbody>
            {estimates.map(ticket => (
              <tr key={ticket.id} className="border-t border-neutral-800">
                <th scope="row" className="px-3 py-2 font-medium">{ticket.name}</th>
                <td className="px-3 py-2">{reviewMoney(ticket.buyerTotal)}</td>
                <td className="px-3 py-2">{reviewMoney(ticket.processingFee)}</td>
                <td className="px-3 py-2">{reviewMoney(ticket.platformFee)}</td>
                <td className="px-3 py-2 font-semibold">{reviewMoney(ticket.organizerNet)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Importes estimados por una entrada. Las comisiones mostradas incluyen su IVA.</p>
    </div>
  );
}
