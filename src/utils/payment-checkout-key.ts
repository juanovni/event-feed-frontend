export type CheckoutKey = { storageKey: string; value: string };

export function getCheckoutKey(userId: string, eventId: string): CheckoutKey {
  const storageKey = `checkout-key:${userId}:${eventId}`;
  const value = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
  sessionStorage.setItem(storageKey, value);
  return { storageKey, value };
}

export function clearCheckoutKey(key: CheckoutKey) {
  if (sessionStorage.getItem(key.storageKey) === key.value) sessionStorage.removeItem(key.storageKey);
}

export function rememberCheckoutAttempt(attemptId: string, key: CheckoutKey) {
  sessionStorage.setItem(`checkout-attempt:${attemptId}`, JSON.stringify(key));
}

export function clearCheckoutAttempt(attemptId: string) {
  const storageKey = `checkout-attempt:${attemptId}`;
  try {
    const value = sessionStorage.getItem(storageKey);
    if (!value) return;
    const key = JSON.parse(value) as CheckoutKey;
    clearCheckoutKey(key);
    sessionStorage.removeItem(storageKey);
  } catch {
    // The payment result remains available when browser storage is unavailable.
  }
}
