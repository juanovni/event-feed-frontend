import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Locality = { id: string; name: string; price: number; quantity: number; reserved: number };
type TicketItem = { eventTicketTypeId: string | null; quantity: number; price: number };
type Promoter = { userId: string; user: { name: string | null; username: string } };

export type SaleBreakdown = {
  ticketsSold: number;
  localities?: Locality[];
  ticketItems?: TicketItem[];
  promoter?: Promoter | null;
};

export function SalesBreakdown({ sales, currency }: { sales: SaleBreakdown[]; currency: string }) {
  const localities = sales[0]?.localities;
  if (!localities || sales.some(sale => !sale.ticketItems || sale.promoter === undefined)) {
    return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">El desglose por localidad y promotor estará disponible cuando se actualice el servicio de ventas.</p>;
  }

  const formatMoney = new Intl.NumberFormat("es-EC", { style: "currency", currency });
  const byLocality = new Map(localities.map(locality => [locality.id, { sold: 0, revenueCents: 0 }]));
  const byPromoter = new Map<string | null, { name: string; sold: number }>();
  let unassignedTickets = 0;

  for (const sale of sales) {
    const promoter = sale.promoter;
    const promoterId = promoter?.userId ?? null;
    const group = byPromoter.get(promoterId) ?? {
      name: promoter ? promoter.user.name || promoter.user.username : "Sin promotor",
      sold: 0,
    };
    group.sold += sale.ticketsSold;
    byPromoter.set(promoterId, group);

    let assignedTickets = 0;
    for (const item of sale.ticketItems ?? []) {
      const locality = item.eventTicketTypeId ? byLocality.get(item.eventTicketTypeId) : undefined;
      if (!locality) continue;
      assignedTickets += item.quantity;
      locality.sold += item.quantity;
      locality.revenueCents += Math.round(item.price * 100) * item.quantity;
    }
    unassignedTickets += Math.max(0, sale.ticketsSold - assignedTickets);
  }

  const promoters = [...byPromoter.values()].sort((a, b) => b.sold - a.sold || a.name.localeCompare(b.name, "es"));
  const accent = "var(--brand-accent)";

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Ventas por localidad</h2>
          <p className="text-xs text-muted-foreground">Entradas vendidas y disponibles. Importe generado antes de IVA.</p>
        </div>
        {localities.length === 0 && <p className="text-sm text-muted-foreground">No hay localidades configuradas.</p>}
        <ul className="space-y-4">
          {localities.map(({ id, name, price, quantity, reserved }) => {
            const { sold, revenueCents } = byLocality.get(id) ?? { sold: 0, revenueCents: 0 };
            const capacity = sold + quantity + reserved;
            const percent = capacity ? Math.round(sold / capacity * 100) : 0;
            return (
              <li key={id}>
                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                  <span><strong>{name}</strong><span className="text-muted-foreground"> · {formatMoney.format(price)}</span></span>
                  <span className="text-right tabular-nums text-muted-foreground">{sold}/{capacity} · {formatMoney.format(revenueCents / 100)}</span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-muted">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={[{ percent }]} layout="vertical" barCategoryGap={0} margin={{ top: 0, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
                      <XAxis type="number" domain={[0, 100]} hide />
                      <YAxis type="category" hide />
                      <Bar dataKey="percent" fill={accent} radius={6} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Quedan {quantity} · {percent}% vendido{reserved > 0 && ` · ${reserved} en reserva`}</p>
              </li>
            );
          })}
        </ul>
        {unassignedTickets > 0 && <p className="text-xs text-muted-foreground">Entradas sin localidad identificable: {unassignedTickets}.</p>}
      </section>

      <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Ventas por promotor</h2>
          <p className="text-xs text-muted-foreground">Entradas vendidas por cada promotor</p>
        </div>
        <ul className="sr-only">
          {promoters.map(({ name, sold }, index) => <li key={index}>{name}: {sold} entradas</li>)}
        </ul>
        {promoters.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay ventas para mostrar.</p>
        ) : (
          <div aria-hidden="true" className={promoters.length > 8 ? "max-h-96 overflow-y-auto brand-scrollbar" : undefined}>
            <ResponsiveContainer width="100%" height={Math.max(promoters.length * 44 + 24, 156)} minWidth={0}>
              <BarChart data={promoters} layout="vertical" margin={{ top: 12, right: 36, bottom: 12 }} accessibilityLayer={false}>
                <XAxis type="number" allowDecimals={false} hide />
                <YAxis type="category" dataKey="name" width={112} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickFormatter={name => name.length > 17 ? `${name.slice(0, 16)}…` : name} />
                <Tooltip cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ backgroundColor: "var(--secondary)", borderColor: "var(--border)", borderRadius: 8 }}
                  labelStyle={{ color: "var(--foreground)" }} itemStyle={{ color: accent }} />
                <Bar name="Entradas" dataKey="sold" fill={accent} radius={[0, 6, 6, 0]} maxBarSize={32} isAnimationActive={false}>
                  <LabelList dataKey="sold" position="right" fill="var(--foreground)" fontSize={12} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
