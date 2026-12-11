type CheckoutDraft = {
  quantities?: Record<string, number>;
  promoterCode?: string;
  promoterLinkCode?: string;
  whatsappToken?: string;
  expiresAt: number;
};

const draftLifetime = 15 * 60_000;
const draftKey = (eventId: string) => `checkout-draft:${eventId}`;

export function readCheckoutDraft(eventId: string): CheckoutDraft | undefined {
  try {
    const value = sessionStorage.getItem(draftKey(eventId));
    if (!value) return undefined;
    const draft = JSON.parse(value) as CheckoutDraft | null;
    if (draft && Number.isFinite(draft.expiresAt) && draft.expiresAt > Date.now()) return draft;
    sessionStorage.removeItem(draftKey(eventId));
  } catch {
    // El checkout también funciona cuando el navegador no permite guardar el borrador.
  }
  return undefined;
}

export function updateCheckoutDraft(eventId: string, changes: Omit<Partial<CheckoutDraft>, "expiresAt">) {
  try {
    const previous = readCheckoutDraft(eventId);
    const draft: CheckoutDraft = { ...previous, ...changes, expiresAt: Date.now() + draftLifetime };
    sessionStorage.setItem(draftKey(eventId), JSON.stringify(draft));
  } catch {
    // El borrador sigue disponible en memoria durante la visita.
  }
}
