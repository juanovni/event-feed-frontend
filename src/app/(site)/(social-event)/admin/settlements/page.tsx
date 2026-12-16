"use client";

import { useEffect, useState } from "react";
import { Banknote, Percent, Receipt, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";
import { PayphoneReconciliation } from "./PayphoneReconciliation";
import { EventSettlementDelays } from "./EventSettlementDelays";

type Sale = {
  id: string;
  eventTitle: string;
  organizer: string;
  buyerTotalCents: number;
  commissionCents: number;
  commissionTaxCents: number;
  estimatedProcessingCents: number;
  actualProcessingCents: number | null;
  processingDifferencePending?: boolean;
  paymentAttemptId?: string | null;
  processingReportReference?: string | null;
  processingAdjustmentReason?: string | null;
  currency: string;
};

type OrganizerSummary = {
  organizerId: string;
  organizerName: string;
  currency: string;
  ticketsSold: number;
  salesCents: number;
  directTransferCents: number;
  commissionCents: number;
  estimatedPayoutCents: number;
  reconciledPayoutCents: number | null;
  pendingFees: number;
  payphoneCostCents?: number;
};

type CurrencyMetrics = {
  currency: string;
  ticketsSold: number;
  salesCents: number;
  estimatedPayoutCents: number;
  commissionCents: number;
  payphoneCostCents: number;
  pendingPayphoneSales: number;
};

const number = new Intl.NumberFormat("es-EC");
const percent = new Intl.NumberFormat("es-EC", { style: "percent", minimumFractionDigits: 1 });

function SettlementMetrics({ totals }: { totals: CurrencyMetrics }) {
  const payoutShare = totals.salesCents > 0 ? percent.format(totals.estimatedPayoutCents / totals.salesCents) : null;
  const pending = totals.pendingPayphoneSales;
  const metrics = [
    { label: "Total recaudado bruto", amount: totals.salesCents, icon: Banknote,
      detail: `${number.format(totals.ticketsSold)} ${totals.ticketsSold === 1 ? "entrada vendida" : "entradas vendidas"}` },
    { label: "Liquidación neta calculada", amount: totals.estimatedPayoutCents, icon: Wallet,
      detail: payoutShare ? `${payoutShare} del total bruto` : "Sin recaudación" },
    { label: "Comisión TheNextTicket", amount: totals.commissionCents, icon: Percent,
      detail: "Sin IVA · incluye cortes SmartPay" },
    { label: "PayPhone", amount: totals.payphoneCostCents, icon: Receipt,
      detail: pending ? `${number.format(pending)} ${pending === 1 ? "venta pendiente" : "ventas pendientes"} de conciliar` : "Sin ventas pendientes de conciliar",
      pending: pending > 0 },
  ];

  return (
    <section aria-label={`Indicadores de liquidación en ${totals.currency}`} className="space-y-2">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, amount, icon: Icon, detail, pending }) => (
          <div key={label} className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
            <dt className="flex flex-wrap items-start gap-2 text-sm text-muted-foreground">
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              {label}
              {pending && <Badge variant="outline" className="border-amber-500/50 text-amber-400">Por conciliar</Badge>}
            </dt>
            <dd className="mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl">
              {money(amount, totals.currency)}
              <span className="mt-1 block text-xs font-normal text-muted-foreground">{detail}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        Acumulado en {totals.currency}. La liquidación se calcula antes de desembolsos y devoluciones. SmartPay se incluye en el bruto y se deposita directamente al organizador.
      </p>
    </section>
  );
}

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(cents / 100);
}

export default function SettlementAdminPage() {
  const user = useAuthStore(state => state.user);
  const [reconciliationRevision, setReconciliationRevision] = useState(0);
  const [reconciliationEvent, setReconciliationEvent] = useState<{ id: string; revision: number }>();
  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<OrganizerSummary[]>([]);
  const [metrics, setMetrics] = useState<CurrencyMetrics[]>([]);
  const [legacyCount, setLegacyCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [salesResponse, summaryResponse] = await Promise.all([
        eventApi.get<Sale[]>("/settlements/admin/sales"),
        eventApi.get<{ organizers: OrganizerSummary[]; legacyCount: number; metrics?: CurrencyMetrics[] }>("/settlements/admin/summary"),
      ]);
      setSales(salesResponse.data);
      setSummary(summaryResponse.data.organizers);
      setMetrics(summaryResponse.data.metrics ?? []);
      setLegacyCount(summaryResponse.data.legacyCount);
      setLoaded(true);
      setError("");
    } catch {
      setError("No se pudo cargar la información de liquidaciones.");
    }
  };

  useEffect(() => {
    if (user?.role === "admin") void load();
  }, [user?.role]);

  if (user?.role !== "admin") return <main className="p-8">Acceso reservado para administradores.</main>;

  return (
    <main className="w-full space-y-8 px-4 py-8 sm:px-8">
      <header>
        <h1 className="text-2xl font-semibold">Administración de liquidaciones</h1>
        <p className="mt-2 text-sm text-muted-foreground">Revisa los costos de las ventas pagadas, la conciliación y los desembolsos.</p>
      </header>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {metrics.map(totals => <SettlementMetrics key={totals.currency} totals={totals} />)}
      {loaded && metrics.length === 0 && <p className="text-sm text-muted-foreground">No hay indicadores de liquidación disponibles.</p>}
      <EventSettlementDelays reconciliationRevision={reconciliationRevision} onReconcile={id => {
        setReconciliationEvent(previous => ({ id, revision: (previous?.revision ?? 0) + 1 }));
        requestAnimationFrame(() => document.getElementById("payphone-batch-heading")?.focus());
      }} />
      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <PayphoneReconciliation key={reconciliationEvent?.revision ?? 0} initialEventId={reconciliationEvent?.id} onUpdated={async () => { setReconciliationRevision(previous => previous + 1); await load(); }} />
        <section className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Resumen por organizador</h2>
            <p className="text-sm text-muted-foreground">Incluye ventas pagadas con registro de comisión.</p>
          </div>
          {legacyCount > 0 && <p className="rounded-lg bg-muted p-3 text-sm">{legacyCount} compras pagadas anteriores no tienen registro de comisión y requieren conciliación.</p>}
          {loaded && summary.length === 0 && <p className="text-sm text-muted-foreground">No hay ventas registradas para resumir.</p>}
          <div className="grid gap-4">
            {summary.map(item => (
              <div key={`${item.organizerId}-${item.currency}`} className="rounded-xl border p-4 space-y-3">
                <h3 className="flex justify-end"><Badge variant="outline" className="max-w-full whitespace-normal break-all">{item.organizerName}</Badge></h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-3"><dt>Entradas vendidas</dt><dd>{item.ticketsSold}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Total pagado por compradores</dt><dd>{money(item.salesCents, item.currency)}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Recibido directamente por SmartPay</dt><dd className="shrink-0">{money(item.directTransferCents, item.currency)}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Comisión de TheNextTicket sin IVA</dt><dd>{money(item.commissionCents, item.currency)}</dd></div>
                  {item.payphoneCostCents !== undefined && <div className="flex justify-between gap-3"><dt>Costo de PayPhone</dt><dd className="shrink-0">{money(item.payphoneCostCents, item.currency)}</dd></div>}
                  <div className="flex items-baseline justify-between gap-3 border-t pt-3 font-semibold">
                    <dt className="text-white">Liquidación calculada</dt>
                    <dd className="shrink-0 text-xl font-bold tabular-nums text-primary sm:text-2xl">{money(item.estimatedPayoutCents, item.currency)}</dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                  {item.pendingFees > 0 ? `${item.pendingFees} venta(s) con costo de PayPhone pendiente de conciliar.` : "Costos de PayPhone conciliados."}
                  {" "}La liquidación se calcula antes de desembolsos y devoluciones. La comisión mostrada es ingreso bruto.
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="rounded-2xl border bg-card p-6 space-y-4">
        <div><h2 className="text-lg font-semibold">Ventas pagadas</h2><p className="text-sm text-muted-foreground">Se muestran hasta 100 ventas recientes con registro de comisión.</p></div>
        {loaded && !sales.length && !error && <p className="text-sm text-muted-foreground">No hay ventas registradas.</p>}
        <div className="space-y-3">
          {sales.map(sale => (
            <div key={sale.id} className="rounded-xl border p-4 space-y-3">
              <div className="flex flex-wrap justify-between gap-2">
                <div><p className="font-medium">{sale.eventTitle}</p><p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">@{sale.organizer}</p></div>
                <p className="font-semibold">{money(sale.buyerTotalCents, sale.currency)}</p>
              </div>
              <div className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                <p>Comisión: {money(sale.commissionCents, sale.currency)}</p>
                <p>IVA de comisión: {money(sale.commissionTaxCents, sale.currency)}</p>
                <p>PayPhone calculado: {money(sale.estimatedProcessingCents, sale.currency)}</p>
                <p>PayPhone conciliado: {sale.processingDifferencePending ? "Diferencia pendiente" : sale.actualProcessingCents === null ? "Pendiente" : money(sale.actualProcessingCents, sale.currency)}</p>
              </div>
              {sale.paymentAttemptId && <p className="break-all text-sm text-muted-foreground">Intento de pago: {sale.paymentAttemptId}</p>}
              {sale.processingReportReference && <p className="break-words text-sm text-muted-foreground">Reporte: {sale.processingReportReference}</p>}
              {sale.processingAdjustmentReason && <p className="break-words text-sm text-muted-foreground">Ajuste: {sale.processingAdjustmentReason}</p>}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
