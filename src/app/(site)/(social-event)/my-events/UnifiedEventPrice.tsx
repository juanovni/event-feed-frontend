"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useState } from "react";
import { eventApi } from "@/api/event.api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Preview = {
  active: boolean;
  pricing: {
    version: string;
    units: { id: string; name: string; minimum: number; tax: number; commission: number; commissionTax: number; processing: number; total: number }[];
  };
};
const usd = (cents: number) => new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(cents / 100);

export function UnifiedEventPrice({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [confirmedMinimums, setConfirmedMinimums] = useState<Record<string, number>>({});
  const client = useQueryClient();
  const key = ["unified-event-pricing", eventId];
  const path = `/settlements/events/${encodeURIComponent(eventId)}/unified-pricing`;
  const preview = useQuery({ queryKey: key, enabled: open, retry: false,
    queryFn: async () => (await eventApi.get<Preview>(path)).data });
  const recalculate = useMutation({
    mutationFn: async (minimums: Record<string, number>) =>
      (await eventApi.post<Preview>(path + "/preview", { minimums })).data,
    onSuccess: (data, minimums) => {
      client.setQueryData(key, data);
      setConfirmedMinimums(minimums);
      setDraft({});
      activate.reset();
    },
  });
  const activate = useMutation({
    mutationFn: async (version: string) => (await eventApi.post<Preview>(path, { version, minimums: confirmedMinimums })).data,
    onSuccess: async data => {
      client.setQueryData(key, data);
      await Promise.all(["events", "event-by-slug", "nearby-events"].map(query => client.invalidateQueries({ queryKey: [query] })));
    },
  });
  const error = recalculate.error ?? activate.error ?? preview.error;
  const pending = preview.isFetching || recalculate.isPending || activate.isPending;
  const changes = Object.entries(draft);
  const validDraft = changes.every(([, value]) => /^\d{1,8}(?:\.\d{1,2})?$/.test(value) && Number(value) >= 0.01);
  return <section className="space-y-2 border-t pt-4">
    <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(value => !value)}>Precio único y neto mínimo</Button>
    {open && <>
      {preview.isFetching && <p role="status">Calculando precio público…</p>}
      {error && <p role="alert">{isAxiosError<{ message?: string }>(error) ? error.response?.data?.message ?? "No se pudo consultar el precio." : "No se pudo consultar el precio."}</p>}
      {preview.data && <>
        <p className="text-sm text-muted-foreground">{preview.data.active ? "Precio único activo." : "Usa el precio base como neto mínimo o ajusta cada entrada. La activación fija el precio público para las siguientes compras. El neto mínimo excluye obligaciones con promotores y gastos del evento."}</p>
        <div className="space-y-2">
          {preview.data.pricing.units.map(unit => <dl key={unit.id} className="space-y-1 rounded-lg border p-3 text-sm">
            <div className="flex justify-between gap-2 font-semibold"><dt>{unit.name}</dt><dd>{usd(unit.total)} al comprador</dd></div>
            <div className="flex items-center justify-between gap-2"><dt>Neto mínimo</dt><dd>
              {!preview.data.active && unit.minimum > 0 ? <Input aria-label={`Neto mínimo de ${unit.name}`} type="number" min="0.01" step="0.01"
                className="w-28" disabled={pending} value={draft[unit.id] ?? (unit.minimum / 100).toFixed(2)}
                onChange={event => setDraft(previous => ({ ...previous, [unit.id]: event.target.value }))} /> : usd(unit.minimum)}
            </dd></div>
            <div className="flex justify-between gap-2"><dt>IVA de la entrada</dt><dd>{usd(unit.tax)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Comisión de TheNextTicket con IVA</dt><dd>{usd(unit.commission + unit.commissionTax)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Costo previsto PayPhone con IVA</dt><dd>{usd(unit.processing)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Neto estimado con SmartPay</dt><dd>{usd(unit.total - unit.tax - unit.commission - unit.commissionTax)}</dd></div>
          </dl>)}
        </div>
        {changes.length > 0 && <Button type="button" variant="outline" disabled={pending || !validDraft}
          onClick={() => recalculate.mutate({ ...confirmedMinimums, ...Object.fromEntries(changes.map(([id, value]) => [id, Math.round(Number(value) * 100)])) })}>Actualizar estimación</Button>}
        {!preview.data.active && <Button type="button" className="brand-button" disabled={pending || changes.length > 0}
          onClick={() => activate.mutate(preview.data.pricing.version)}>Confirmar y activar precio único</Button>}
        {activate.isError && <Button type="button" variant="outline" onClick={() => { activate.reset(); recalculate.mutate(confirmedMinimums); }}>Actualizar estimación</Button>}
      </>}
    </>}
  </section>;
}
