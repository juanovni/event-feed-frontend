import type { EventTicketType } from "@/interfaces/event.interface";
import { isTableTicket } from "@/utils/table-ticket";

export function TableTicketDetails({ ticket }: { ticket: EventTicketType }) {
  if (!isTableTicket(ticket)) return null;

  // Los eventos anteriores podían indicar la capacidad únicamente en el nombre.
  const legacyCapacity = Number(ticket.name.match(/\bmesas?\s+para\s+([1-9]\d*)(?:\s+personas?\b|\s*$)/i)?.[1]);
  const capacity = ticket.tableDetails?.capacity ?? (Number.isSafeInteger(legacyCapacity) ? legacyCapacity : null);
  const location = ticket.tableDetails?.location;

  return (
    <div className="space-y-1 break-words text-xs text-muted-foreground">
      <p>{capacity === null ? "Capacidad por confirmar con el organizador" : `Incluye ${capacity} ${capacity === 1 ? "persona" : "personas"} por mesa`}</p>
      <p>{location === undefined ? "Ubicación de referencia por confirmar con el organizador" : location === null ? "Sin ubicación de referencia" : `Ubicación de referencia: ${location}`}</p>
      <p>Compras por tipo y cantidad. La compra no reserva una mesa específica.</p>
      <p>Recibes 1 acceso QR por mesa.</p>
    </div>
  );
}
