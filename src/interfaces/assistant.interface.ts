export interface AssistantEvent {
  slug: string;
  title: string;
  mediaUrl: string;
  mediaType: string;
  eventDate: string;
  city: string | null;
  venue: string | null;
  location: string;
  priceCents: number | null;
  hasPaidOption: boolean;
  options: {
    name: string;
    quantity: number;
    priceCents: number | null;
    capacity: number | null;
    location: string | null;
    isTable: boolean;
  }[];
}

export interface AssistantAction {
  kind: "explore" | "login" | "tickets" | "event" | "ticket" | "purchase";
  slug?: string;
  accessId?: string;
  attemptId?: string;
  method?: "PAYPHONE" | "SMARTPAY";
  label: string;
}

export type AssistantAccessStatus = "available" | "redeemed" | "refunded" | "expired" | "too_early" | "window_closed" | "not_issued";

export type AssistantPrivateCard = {
  kind: "purchase";
  title: string;
  date: string;
  status: "approved" | "pending" | "awaiting_payment" | "review_required" | "expired" | "canceled" | "rejected";
  amountCents: number;
  currency: string;
  method: "PAYPHONE" | "SMARTPAY" | null;
  action: AssistantAction;
} | {
  kind: "access";
  title: string;
  date: string;
  quantity: number;
  counts: Record<AssistantAccessStatus, number>;
  expiresAt: string | null;
  opensAt: string | null;
  closesAt: string | null;
  timeZone: string | null;
  sessionName: string | null;
  action: AssistantAction;
};

export interface AssistantReply {
  contextId: string | null;
  faqVersion: string;
  text: string;
  suggestions: string[];
  cards: AssistantEvent[];
  privateCards?: AssistantPrivateCard[];
  actions: AssistantAction[];
}
