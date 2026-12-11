export type PurchaseStatus = "approved" | "rejected" | "canceled" | "expired" | "review_required" | "awaiting_payment" | "pending";

export interface RecoverablePurchase {
  id: string;
  method: "PAYPHONE" | "SMARTPAY";
  status: PurchaseStatus;
  paymentUrl: string | null;
  event: { slug: string; title: string } | null;
  ticketId: string | null;
}

export const purchasesHref = "/tickets#compras-pendientes";

export function purchaseHref(purchase: RecoverablePurchase) {
  if (purchase.method === "SMARTPAY" && purchase.event) {
    return `/p/${encodeURIComponent(purchase.event.slug)}?transferencia=${encodeURIComponent(purchase.id)}`;
  }
  return `/payments/response?checkoutAttempt=${encodeURIComponent(purchase.id)}`;
}

export function safePayphoneUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.origin === "https://pay.payphonetodoesposible.com" && !url.username && !url.password) return url.href;
  } catch {
    return null;
  }
  return null;
}
