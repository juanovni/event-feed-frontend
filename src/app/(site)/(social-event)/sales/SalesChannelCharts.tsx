import { Globe, MessageCircle } from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";

export type ChannelSale = {
  purchaseChannel?: "WEB" | "WHATSAPP";
  ticketsSold: number;
  paidAt: string | null;
};

const channels = [
  { id: "WEB", label: "Web", color: "var(--brand-accent)", icon: Globe },
  { id: "WHATSAPP", label: "WhatsApp", color: "var(--chart-2)", icon: MessageCircle },
] as const;

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Guayaquil", year: "numeric", month: "2-digit", day: "2-digit",
});
const dayLabel = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", month: "short", day: "numeric" });
const fullDayLabel = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", dateStyle: "medium" });
const tooltip = {
  contentStyle: { backgroundColor: "var(--secondary)", borderColor: "var(--border)", borderRadius: 8 },
  labelStyle: { color: "var(--foreground)" },
};

export function SalesChannelCharts({ sales }: { sales: ChannelSale[] }) {
  const totals = { WEB: 0, WHATSAPP: 0 };
  const daily = new Map<number, { WEB: number; WHATSAPP: number }>();
  let unknown = 0;
  let undated = 0;

  for (const sale of sales) {
    const channel = sale.purchaseChannel;
    if (channel !== "WEB" && channel !== "WHATSAPP") {
      unknown++;
      continue;
    }
    totals[channel] += sale.ticketsSold;
    if (!sale.paidAt) {
      undated += sale.ticketsSold;
      continue;
    }
    const timestamp = Date.parse(dayKey.format(new Date(sale.paidAt)));
    const counts = daily.get(timestamp) ?? { WEB: 0, WHATSAPP: 0 };
    counts[channel] += sale.ticketsSold;
    daily.set(timestamp, counts);
  }

  const days = [...daily.keys()].sort((a, b) => a - b);
  const timeline = [];
  for (let day = days[0]; day <= days[days.length - 1]; day += 86_400_000) {
    timeline.push({ day, ...(daily.get(day) ?? { WEB: 0, WHATSAPP: 0 }) });
  }
  const total = totals.WEB + totals.WHATSAPP;
  const pieData = channels.map(channel => ({ name: channel.label, color: channel.color, value: totals[channel.id] }))
    .filter(channel => channel.value > 0);
  const formatCount = new Intl.NumberFormat("es-EC");
  const formatEntries = (count: number) => `${formatCount.format(count)} ${count === 1 ? "entrada" : "entradas"}`;
  const formatPercent = new Intl.NumberFormat("es-EC", { style: "percent", maximumFractionDigits: 1 });

  if (unknown === sales.length) {
    return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">El desglose por canal estará disponible cuando se actualice el servicio de ventas.</p>;
  }

  return (
    <div className="space-y-3">
      {unknown > 0 && <p className="text-xs text-muted-foreground">Compras con canal sin identificar, excluidas de los gráficos: {unknown}.</p>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <div>
            <h2 className="font-semibold">Ventas por día</h2>
            <p className="text-xs text-muted-foreground">Entradas vendidas por Web y WhatsApp</p>
          </div>
          {timeline.length ? (
            <>
              <ResponsiveContainer width="100%" height={230} minWidth={0}>
                <AreaChart data={timeline}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tickFormatter={day => dayLabel.format(day)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} minTickGap={18} />
                  <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <Tooltip {...tooltip} labelFormatter={day => fullDayLabel.format(Number(day))} />
                  <Legend />
                  {channels.map(channel => (
                    <Area key={channel.id} dataKey={channel.id} name={channel.label} stackId="sales"
                      stroke={channel.color} fill={channel.color} fillOpacity={0.3}
                      dot={timeline.length === 1 ? { r: 4 } : false} isAnimationActive={false} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
              <details className="text-sm text-muted-foreground">
                <summary className="cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-primary">Ver datos diarios</summary>
                <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto brand-scrollbar">
                  {days.map(day => (
                    <li key={day}>{fullDayLabel.format(day)} · Web: {daily.get(day)?.WEB} · WhatsApp: {daily.get(day)?.WHATSAPP}</li>
                  ))}
                </ul>
              </details>
            </>
          ) : <p className="text-sm text-muted-foreground">No hay compras con fecha de pago disponible.</p>}
          {undated > 0 && <p className="text-xs text-muted-foreground">Entradas sin fecha de pago: {undated}.</p>}
        </section>

        <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-5">
          <div>
            <h2 className="font-semibold">Canal de venta</h2>
            <p className="text-xs text-muted-foreground">Entradas vendidas y porcentaje del total</p>
          </div>
          {total > 0 && (
            <ResponsiveContainer width="100%" height={172} minWidth={0}>
              <PieChart>
                <Pie data={pieData} dataKey="value" innerRadius={47} outerRadius={71}
                  stroke="var(--card)" strokeWidth={2} isAnimationActive={false}>
                  {pieData.map(channel => <Cell key={channel.name} fill={channel.color} />)}
                </Pie>
                <Tooltip {...tooltip} formatter={value => formatEntries(Number(value))} />
              </PieChart>
            </ResponsiveContainer>
          )}
          <dl className="grid grid-cols-2 gap-2">
            {channels.map(({ id, label, icon: Icon, color }) => (
              <div key={id} className="min-w-0 rounded-lg bg-muted p-2 text-sm">
                <dt className="flex flex-wrap items-center gap-1.5"><Icon className="size-4" style={{ color }} aria-hidden="true" />{label}</dt>
                <dd className="mt-1 break-words font-semibold tabular-nums">
                  {formatEntries(totals[id])} · {formatPercent.format(total ? totals[id] / total : 0)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
