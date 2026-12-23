type Consent = "granted" | "denied";
type CatalogEvent = "catalog_event_selected" | "catalog_event_opened" | "assistant_opened" | "assistant_reply_received" | "assistant_event_opened";
type ClaritySDK = typeof import("@microsoft/clarity").default;

export const clarityProjectId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim();
export const consentKey = "thenextticket.analytics-consent.v1";
let activeClarity: ClaritySDK | undefined;

export function readConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(consentKey);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

export function writeConsent(consent: Consent): boolean {
  try {
    window.localStorage.setItem(consentKey, consent);
    return true;
  } catch {
    return false;
  }
}

export function startCatalogAnalytics(clarity: ClaritySDK, projectId: string) {
  if (activeClarity || readConsent() !== "granted") return;
  clarity.init(projectId);
  activeClarity = clarity;
  clarity.consentV2({ analytics_Storage: "granted", ad_Storage: "denied" });
}

export function stopCatalogAnalytics() {
  if (!activeClarity) return;
  try {
    activeClarity.consentV2({ analytics_Storage: "denied", ad_Storage: "denied" });
  } finally {
    activeClarity = undefined;
    window.location.reload();
  }
}

export function trackCatalogEvent(event: CatalogEvent) {
  if (readConsent() !== "granted") return;
  try {
    activeClarity?.event(event);
  } catch {
    // An unavailable analytics script must not interrupt navigation.
  }
}
