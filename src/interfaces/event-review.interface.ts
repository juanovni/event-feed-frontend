import type { EventTicketType } from "./event.interface";

export type PublicationStatus = "in_review" | "changes_requested" | "awaiting_organizer" | "published";
export type CommissionMode = "percent" | "fixed";

export interface EventReview {
  id: string;
  slug: string;
  title: string;
  description: string;
  location: string;
  city: string | null;
  venue: string | null;
  address: string | null;
  lat: number | null;
  log: number | null;
  mediaType: "image" | "video";
  mediaUrl: string;
  eventDate: string;
  endDate: string | null;
  categoryId: string;
  smartPayConnectionId?: string | null;
  smartPayPaused?: boolean;
  publicationStatus: PublicationStatus;
  submittedCommissionValue: number | null;
  platformCommissionType: CommissionMode | null;
  platformCommissionValue: number | null;
  reviewNote: string | null;
  updatedAt: string;
  user: { name: string; username: string };
  eventTicketTypes: Pick<EventTicketType, "id" | "name" | "price" | "quantity" | "tableDetails">[];
}

export const eventReviewStatusLabels: Record<PublicationStatus, string> = {
  in_review: "En revisión",
  changes_requested: "Cambios solicitados",
  awaiting_organizer: "Pendiente de aceptación",
  published: "Publicado",
};

export function formatReviewCommission(type: CommissionMode, value: number) {
  return type === "percent"
    ? `${(value / 10_000).toLocaleString("es-EC")}%`
    : `${new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(value / 100)} por entrada pagada`;
}
