import type { EventTicketType } from "@/interfaces/event.interface";

export function isTableTicket(ticket: Pick<EventTicketType, "name" | "tableDetails">) {
  return Boolean(ticket.tableDetails) || /\bmesas?\b/i.test(ticket.name);
}
