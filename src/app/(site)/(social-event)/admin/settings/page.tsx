"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store";

const labels = {
  commissionRate: "Comisión de TheNextTicket",
  commissionTaxRate: "IVA de la comisión",
  processingRate: "Tarifa de PayPhone",
  processingTaxRate: "IVA de la tarifa de PayPhone",
};

type RateKey = keyof typeof labels;
type Rates = Record<RateKey, number>;
const rateKeys = Object.keys(labels) as RateKey[];
const ratesPath = "/settlements/admin/config";

export default function AdminSettingsPage() {
  const isAdmin = useAuthStore(state => state.user?.role === "admin");
  const [values, setValues] = useState<Partial<Record<RateKey, string>>>();
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    eventApi.get<Rates>(ratesPath, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setValues(Object.fromEntries(rateKeys.map(key => [key, String(Number((data[key] * 100).toFixed(4)))])));
        setError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [isAdmin]);

  async function saveRates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values || saving) return;
    const data = Object.fromEntries(rateKeys.map(key => [key, Number(values[key]) / 100]));
    if (rateKeys.some(key => !values[key]?.trim() || !Number.isFinite(data[key]) || data[key] < 0 || data[key] > 1)) {
      toast.error("Ingresa porcentajes entre 0 y 100.");
      return;
    }
    setSaving(true);
    try {
      await eventApi.put(ratesPath, data);
      toast.success("Configuración actualizada.");
    } catch {
      toast.error("No se pudo actualizar la configuración.");
    } finally {
      setSaving(false);
    }
  }

  if (!isAdmin) return <main className="p-8">Acceso reservado para administradores.</main>;

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8">
      <h1 className="text-2xl font-semibold">Configuración</h1>
      <section aria-labelledby="general-rates-title" className="space-y-5 rounded-2xl border bg-card p-6">
        <div>
          <h2 id="general-rates-title" className="text-lg font-semibold">Tasas generales</h2>
          <p className="text-sm text-muted-foreground">Los cambios se aplican a compras nuevas. Las ventas anteriores conservan sus tasas.</p>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las tasas generales.</p>}
        {!values && !error && <p role="status" className="text-sm text-muted-foreground">Cargando tasas…</p>}
        {values && (
          <form onSubmit={saveRates} className="space-y-5">
            <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
              {rateKeys.map(key => (
                <label key={key} className="space-y-2 text-sm font-medium">
                  <span>{labels[key]} (%)</span>
                  <Input type="number" min="0" max="100" step="0.0001" value={values[key] ?? ""} onChange={event => setValues({ ...values, [key]: event.target.value })} required />
                </label>
              ))}
            </fieldset>
            <Button type="submit" className="brand-button brand-button-motion" disabled={saving}>{saving ? "Guardando…" : "Guardar tasas"}</Button>
          </form>
        )}
      </section>
    </main>
  );
}
