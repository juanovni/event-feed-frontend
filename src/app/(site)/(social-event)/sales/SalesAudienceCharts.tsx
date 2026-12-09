import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type SalesAudience = {
  gender: { women: number; men: number; other: number };
  age: { under18: number; "18to24": number; "25to34": number; "35to44": number; "45plus": number; unknown: number };
};

const number = new Intl.NumberFormat("es-EC");
const percent = new Intl.NumberFormat("es-EC", { style: "percent", maximumFractionDigits: 1 });
const tooltip = {
  contentStyle: { backgroundColor: "var(--secondary)", borderColor: "var(--border)", borderRadius: 8 },
  labelStyle: { color: "var(--foreground)" },
};

export function SalesAudienceCharts({ audience }: { audience?: SalesAudience }) {
  if (!audience) return null;

  const genders = [
    { name: "Mujeres", tickets: audience.gender.women, color: "var(--chart-2)" },
    { name: "Hombres", tickets: audience.gender.men, color: "var(--chart-3)" },
    { name: "Otro / N.D.", tickets: audience.gender.other, color: "var(--chart-4)" },
  ];
  const total = genders.reduce((sum, group) => sum + group.tickets, 0);
  const slices = genders.filter(group => group.tickets > 0);
  const ages = [
    { name: "<18", tickets: audience.age.under18 },
    { name: "18–24", tickets: audience.age["18to24"] },
    { name: "25–34", tickets: audience.age["25to34"] },
    { name: "35–44", tickets: audience.age["35to44"] },
    { name: "45+", tickets: audience.age["45plus"] },
  ].filter(group => group.name !== "<18" || group.tickets > 0);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <header>
          <h2 className="font-semibold">Género</h2>
          <p className="text-xs text-muted-foreground">Entradas vendidas según el género declarado por el comprador</p>
        </header>
        <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,160px)_minmax(0,1fr)]">
          {slices.length > 0 && (
            <div aria-hidden="true">
              <ResponsiveContainer width="100%" height={150} minWidth={0}>
                <PieChart accessibilityLayer={false}>
                  <Pie data={slices} dataKey="tickets" innerRadius={43} outerRadius={70}
                    stroke="var(--card)" strokeWidth={2} isAnimationActive={false}>
                    {slices.map(({ name, color }) => <Cell key={name} fill={color} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <dl className="space-y-2 text-sm">
            {genders.map(({ name, tickets, color }) => (
              <div key={name} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <dt className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: color }} />{name}
                </dt>
                <dd className="font-semibold tabular-nums">{number.format(tickets)} · {percent.format(total ? tickets / total : 0)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <header>
          <h2 className="font-semibold">Edad</h2>
          <p className="text-xs text-muted-foreground">Entradas vendidas por rango de edad del comprador</p>
        </header>
        {ages.some(group => group.tickets > 0) ? (
          <ResponsiveContainer width="100%" height={168} minWidth={0}>
            <BarChart data={ages}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} interval={0} />
              <YAxis allowDecimals={false} width={36} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
              <Tooltip {...tooltip} itemStyle={{ color: "var(--foreground)" }} />
              <Bar name="Entradas" dataKey="tickets" fill="var(--chart-2)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="text-sm text-muted-foreground">No hay edades disponibles para estas compras.</p>}
        {audience.age.unknown > 0 && (
          <p className="text-xs text-muted-foreground">Entradas sin edad disponible: {number.format(audience.age.unknown)}.</p>
        )}
      </section>
    </div>
  );
}
