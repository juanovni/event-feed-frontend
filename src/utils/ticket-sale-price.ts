const configuredRate = Number(process.env.NEXT_PUBLIC_TICKET_TAX_RATE ?? "0.15");
export const ticketTaxRate = Number.isFinite(configuredRate) && configuredRate >= 0 && configuredRate <= 1
  ? configuredRate
  : 0.15;

export function getTicketPriceWithTax(base: number) {
  const baseCents = Math.round(base * 100);
  return (baseCents + Math.round(baseCents * ticketTaxRate)) / 100;
}

export function getTicketSalePrice(price: number) {
  const totalCents = Math.round(price * 100);
  if (!Number.isSafeInteger(totalCents) || price < 0 || Math.abs(price - totalCents / 100) > 1e-9) {
    return null;
  }

  const baseCents = Math.round(totalCents / (1 + ticketTaxRate));
  const taxCents = Math.round(baseCents * ticketTaxRate);
  const checkoutCents = baseCents + taxCents;

  return {
    base: baseCents / 100,
    tax: taxCents / 100,
    total: checkoutCents / 100,
    matchesTotal: checkoutCents === totalCents,
  };
}

export function getPublicTicketPrice(ticket: { price: number; publicPriceCents?: number | null; salePriceCents?: number | null }) {
  const cents = ticket.salePriceCents ?? ticket.publicPriceCents;
  return cents == null ? getTicketPriceWithTax(ticket.price) : cents / 100;
}

export function isTicketOnSale(ticket: { price: number; quantity: number; validUntil: string | null }, now = Date.now()) {
  return Number.isFinite(ticket.price) && ticket.price >= 0
    && ticket.quantity > 0 && (!ticket.validUntil || new Date(ticket.validUntil).getTime() > now);
}
