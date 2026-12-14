"use client";

import { useEffect, useState } from "react";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { admissionStatusLabels } from "@/utils/admission-time";

type Statistics = {
  updatedAt: string;
  paidUnits: number;
  registrations: number;
  eligibleUnits: number | null;
  activeUnits: number;
  requiresEligibilityDecision: boolean;
  attendanceRate: number | null;
  historicalAdmissions: number;
  reversals: number;
  outcomes: { status: string; count: number }[];
  tables: number;
  tableCapacity: number | null;
};

const labels: Record<string, string> = {
  redeemed: "Canje exitoso",
  already_redeemed: "Pase ya canjeado",
  invalid: "Código inválido",
  ...admissionStatusLabels,
};

const percent = new Intl.NumberFormat("es-EC", { style: "percent", maximumFractionDigits: 1 });

export function AdmissionStatistics({ eventPath, revision }: { eventPath: string; revision: number }) {
  const [data, setData] = useState<Statistics>();
  const [request, setRequest] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    eventApi.get<Statistics>(`${eventPath}/attendance-statistics`, { signal: controller.signal, timeout: 8000 })
      .then(response => { if (!controller.signal.aborted) setData(response.data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [eventPath, request, revision]);

  return <section aria-labelledby="attendance-heading" className="space-y-4 rounded-2xl border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <h2 id="attendance-heading" className="font-semibold">Estadísticas de asistencia</h2>
      <Button type="button" variant="outline" className="min-h-11" aria-disabled={loading}
        onClick={() => { if (!loading) setRequest(current => current + 1); }}>Actualizar estadísticas</Button>
    </div>
    <div role="status" aria-atomic="true" className="space-y-1 text-sm text-muted-foreground">
      {data && <p>Última actualización: <time dateTime={data.updatedAt}>{new Date(data.updatedAt).toLocaleString("es-EC")}</time></p>}
      {loading && <p>{data ? "Actualizando estadísticas…" : "Cargando estadísticas…"}</p>}
    </div>
    {failed && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {data ? "No se pudieron actualizar las estadísticas. Se muestra la última consulta correcta." : "No se pudieron cargar las estadísticas. Vuelve a intentar."}
    </p>}
    {data && <>
      <dl aria-label="Resumen de asistencia" className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          ["Unidades habilitadas", data.eligibleUnits ?? "Pendiente de política"],
          ["Ingresos vigentes", data.activeUnits],
          ["Tasa de ingreso", data.attendanceRate === null ? "—" : percent.format(data.attendanceRate)],
          ["Canjes históricos", data.historicalAdmissions],
          ["Reversiones", data.reversals],
        ].map(([label, value]) => <div className="space-y-1 rounded-lg border p-3" key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-semibold">{value}</dd>
        </div>)}
      </dl>
      {data.eligibleUnits === 0 && <p className="text-sm text-muted-foreground">Sin unidades habilitadas.</p>}
      {data.requiresEligibilityDecision && <p className="text-sm text-muted-foreground">
        El evento combina entradas gratuitas y pagadas. Se observaron {data.paidUnits} unidades pagadas y {data.registrations} inscripciones. La tasa depende de la política de acumulación.
      </p>}
      {data.tables > 0 && <div className="space-y-1 border-t pt-3 text-sm">
        <p>{data.tables} {data.tables === 1 ? "mesa con ingreso vigente" : "mesas con ingreso vigente"}</p>
        {data.tableCapacity !== null && <p className="text-muted-foreground">Capacidad asociada: {data.tableCapacity}</p>}
      </div>}
      <div className="border-t pt-3">
        <h3 className="text-sm font-semibold">Intentos por resultado</h3>
        {data.outcomes.length ? <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          {data.outcomes.map(outcome => <div className="flex justify-between gap-3" key={outcome.status}>
            <dt>{labels[outcome.status] ?? outcome.status}</dt><dd>{outcome.count}</dd>
          </div>)}
        </dl> : <p className="mt-2 text-sm text-muted-foreground">Sin intentos registrados.</p>}
      </div>
    </>}
  </section>;
}
