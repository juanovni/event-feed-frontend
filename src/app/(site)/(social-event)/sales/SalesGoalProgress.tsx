import { useState } from "react";
import { TrendingUp } from "lucide-react";

const count = new Intl.NumberFormat("es-EC");

export function SalesGoalProgress({ sold, goal, eventDate }: {
  sold: number;
  goal: number;
  eventDate?: string | null;
}) {
  const [now] = useState(Date.now);
  if (!goal) return null;

  const remaining = goal - sold;
  const percent = Math.round(sold / goal * 100);
  const daysLeft = eventDate ? Math.ceil((Date.parse(eventDate) - now) / 86_400_000) : Number.NaN;
  const perDay = Math.ceil(remaining / daysLeft);
  let message = "La meta de ventas ya se alcanzó.";
  if (remaining > 0) {
    if (!Number.isFinite(daysLeft)) {
      message = "La fecha del evento es necesaria para calcular el ritmo diario.";
    } else if (daysLeft <= 0) {
      message = `El evento ya comenzó. Quedaron ${count.format(remaining)} entradas por vender para llegar a la meta.`;
    } else {
      message = perDay === 1
        ? "Necesitas vender 1 entrada por día para llegar a la meta."
        : `Necesitas vender unas ${count.format(perDay)} entradas por día para llegar a la meta.`;
    }
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="font-semibold">Progreso hacia la meta</h2>
      <div className="flex items-center justify-between gap-3 text-sm font-semibold tabular-nums">
        <span>{count.format(sold)} / {count.format(goal)}</span>
        <span className="text-primary">{percent} %</span>
      </div>
      <progress aria-label="Progreso hacia la meta de entradas vendidas" value={sold} max={goal}
        className="block h-3 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary" />
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <TrendingUp aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />{message}
      </p>
    </section>
  );
}
