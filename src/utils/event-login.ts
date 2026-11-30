import { getSafeRedirectPath } from "./getSafeRedirectPath";

type EventIntent = "JOIN" | "INTEREST" | "SAVE";
type PendingIntent = { eventId: string; intent: EventIntent; expiresAt: number };
const storageKey = "pending-event-intent";

export const getLoginHref = (redirectTo: string) =>
  `/auth/login?redirect=${encodeURIComponent(getSafeRedirectPath(redirectTo))}`;

export function getEventLoginHref(event: { id: string; slug: string }, intent: EventIntent, redirectTo?: string) {
  try {
    const pending: PendingIntent = { eventId: event.id, intent, expiresAt: Date.now() + 15 * 60_000 };
    sessionStorage.setItem(storageKey, JSON.stringify(pending));
  } catch {
    // El destino del login sigue disponible si el navegador bloquea el almacenamiento.
  }
  return getLoginHref(redirectTo ?? `/p/${encodeURIComponent(event.slug)}`);
}

export function takeEventIntent(eventId: string): EventIntent | undefined {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return;
    const pending = JSON.parse(raw) as PendingIntent;
    if (pending.expiresAt <= Date.now()) {
      sessionStorage.removeItem(storageKey);
      return;
    }
    if (pending.eventId !== eventId) return;
    sessionStorage.removeItem(storageKey);
    return pending.intent;
  } catch {
    return;
  }
}
