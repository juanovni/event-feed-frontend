"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Copy, Percent, Receipt, Search, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";
import { PayphoneReconciliation } from "./PayphoneReconciliation";
import { EventSettlementDelays } from "./EventSettlementDelays";
import { DashboardFilterBar, initialDashboardFilters, filterParams, matchesEvent, type DashboardEvent, type DashboardFilters } from "./dashboard-filters";

type Sale = {
  id: string;
  eventTitle: string;
  organizer: string;
  buyer?: {
    name: string;
    documentType: "cedula" | "ruc" | "passport" | null;
    documentNumber: string | null;
  };
  buyerTotalCents: number;
  commissionCents: number;
  commissionTaxCents: number;
  estimatedProcessingCents: number;
  actualProcessingCents: number | null;
  processingDifferencePending?: boolean;
  paymentAttemptId?: string | null;
  payphoneTransactionId?: string | null;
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
  commissionTaxCents: number;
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

const salesPageSize = 10;
const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const documentLabels = { cedula: "Cédula", ruc: "RUC", passport: "Pasaporte" };

function SaleReconciliation({ sale }: { sale: Sale }) {
  const reconciled = sale.actualProcessingCents !== null && !sale.processingDifferencePending;
  const label = sale.processingDifferencePending ? "Diferencia pendiente" : reconciled ? "Conciliado" : "Pendiente";

  return (
    <div className="space-y-1">
      <Badge variant="outline" className={reconciled
        ? "!border-emerald-500/50 bg-emerald-950/30 !text-emerald-300"
        : "!border-amber-500/50 bg-amber-950/30 !text-amber-300"}>
        {label}
      </Badge>
      {sale.actualProcessingCents !== null && (
        <p className="text-xs tabular-nums text-muted-foreground">
          {sale.processingDifferencePending && "Costo registrado · "}{money(sale.actualProcessingCents, sale.currency)}
        </p>
      )}
      {(sale.processingReportReference || sale.processingAdjustmentReason) && (
        <details className="max-w-64 text-xs text-muted-foreground">
          <summary className="cursor-pointer focus-visible:outline-2 focus-visible:outline-primary">Ver detalle de conciliación</summary>
          {sale.processingReportReference && <p className="mt-1 break-words">Reporte · {sale.processingReportReference}</p>}
          {sale.processingAdjustmentReason && <p className="mt-1 break-words">Ajuste · {sale.processingAdjustmentReason}</p>}
        </details>
      )}
    </div>
  );
}

async function copyPayphoneId(transactionId: string) {
  try {
    await navigator.clipboard.writeText(transactionId);
    toast.success("ID de PayPhone copiado");
  } catch {
    toast.error("No se pudo copiar el ID. Puedes seleccionar el texto y copiarlo manualmente.");
  }
}

function RecentPaidSales({ sales, loaded }: { sales: Sale[]; loaded: boolean }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const term = normalizeSearch(query.trim());
  const filtered = term ? sales.filter(sale =>
    [sale.eventTitle, sale.organizer, sale.buyer?.name ?? "", sale.buyer?.documentNumber ?? "", sale.paymentAttemptId ?? "", sale.payphoneTransactionId ?? ""].some(value => normalizeSearch(value).includes(term)),
  ) : sales;
  const pageCount = Math.max(1, Math.ceil(filtered.length / salesPageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * salesPageSize;
  const visible = filtered.slice(start, start + salesPageSize);

  return (
    <section aria-labelledby="recent-paid-sales-heading" className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="recent-paid-sales-heading" className="text-lg font-semibold">Ventas pagadas recientes</h2>
          <p className="text-sm text-muted-foreground">Se muestran hasta 100 ventas recientes con registro de comisión.</p>
        </div>
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Buscar evento, organizador, comprador, documento o identificador de pago</span>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} placeholder="Buscar evento, comprador o ID" className="pl-9" data-clarity-mask="true"
            onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>
      </div>
      {loaded && visible.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {term ? "No hay ventas que coincidan con la búsqueda." : "No hay ventas registradas."}
        </p>
      )}
      {visible.length > 0 && (
        <>
          <div tabIndex={0} role="region" aria-label="Tabla de ventas pagadas recientes"
            className="brand-scrollbar overflow-x-auto rounded-xl border focus-visible:outline-2 focus-visible:outline-primary">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3">Evento</th>
                  <th scope="col" className="px-4 py-3">Comprador</th>
                  <th scope="col" className="px-4 py-3 text-right">Total</th>
                  <th scope="col" className="px-4 py-3 text-right">Comisión / IVA</th>
                  <th scope="col" className="px-4 py-3 text-right">PayPhone calc.</th>
                  <th scope="col" className="px-4 py-3">Conciliación</th>
                  <th scope="col" className="px-4 py-3">Intento de pago / PayPhone</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(sale => {
                  const { payphoneTransactionId } = sale;
                  return (
                    <tr key={sale.id} className="border-t align-top">
                      <th scope="row" className="px-4 py-3 font-medium">
                        {sale.eventTitle}
                        <span className="block text-xs font-normal text-muted-foreground [overflow-wrap:anywhere]">@{sale.organizer}</span>
                      </th>
                      <td className="px-4 py-3" data-clarity-mask="true">
                        <p className="font-medium [overflow-wrap:anywhere]">{sale.buyer?.name || "Sin registrar"}</p>
                        <p className="mt-1 text-xs text-muted-foreground tabular-nums [overflow-wrap:anywhere]">
                          {sale.buyer?.documentType && sale.buyer.documentNumber
                            ? `${documentLabels[sale.buyer.documentType]} de facturación · ${sale.buyer.documentNumber}`
                            : "Identificación sin registrar"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{money(sale.buyerTotalCents, sale.currency)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{money(sale.commissionCents, sale.currency)} / {money(sale.commissionTaxCents, sale.currency)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{money(sale.estimatedProcessingCents, sale.currency)}</td>
                      <td className="px-4 py-3"><SaleReconciliation sale={sale} /></td>
                      <td className="space-y-1 px-4 py-3 text-xs">
                        <p className="text-muted-foreground">
                          <span>Intento · </span>
                          {sale.paymentAttemptId ? <code className="select-all break-all">{sale.paymentAttemptId}</code> : "—"}
                        </p>
                        {payphoneTransactionId && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span>PayPhone · <code className="select-all break-all">{payphoneTransactionId}</code></span>
                            <Button type="button" variant="outline" size="sm"
                              aria-label={`Copiar ID de PayPhone ${payphoneTransactionId}`}
                              onClick={() => void copyPayphoneId(payphoneTransactionId)}>
                              <Copy aria-hidden="true" /> Copiar ID
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <nav aria-label="Paginación de ventas" className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-muted-foreground">{start + 1}–{start + visible.length} de {filtered.length}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</Button>
              <span className="text-sm tabular-nums">Página {currentPage} de {pageCount}</span>
              <Button type="button" variant="outline" size="sm" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Siguiente</Button>
            </div>
          </nav>
        </>
      )}
    </section>
  );
}

export default function SettlementAdminPage() {
  const user = useAuthStore(state => state.user);
  const [reconciliationRevision, setReconciliationRevision] = useState(0);
  const [reconciliationEvent, setReconciliationEvent] = useState<{ id: string; revision: number }>();
  const [filters, setFilters] = useState<DashboardFilters>(initialDashboardFilters);
  const queryClient = useQueryClient();
  const admin = user?.role === "admin";
  const validRange = !filters.from || !filters.to || filters.from <= filters.to;
  const params = filterParams(filters);
  const { data: allEvents = [], isError: eventsError } = useQuery({
    queryKey: ["admin-settlement-event-options"],
    enabled: admin,
    queryFn: async () => (await eventApi.get<DashboardEvent[]>("/settlements/admin/events")).data,
  });
  const scopeEvents = allEvents.filter(event => matchesEvent(event, filters));
  const totals = useQuery({
    queryKey: ["admin-settlement-dashboard", user?.id, params],
    enabled: admin && validRange,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const [salesResponse, summaryResponse] = await Promise.all([
        eventApi.get<Sale[]>("/settlements/admin/sales", { params, signal }),
        eventApi.get<{ organizers: OrganizerSummary[]; legacyCount: number; metrics?: CurrencyMetrics[] }>("/settlements/admin/summary", { params, signal }),
      ]);
      return { sales: salesResponse.data, ...summaryResponse.data };
    },
  });
  const sales = validRange ? totals.data?.sales ?? [] : [];
  const summary = validRange ? totals.data?.organizers ?? [] : [];
  const metrics = validRange ? totals.data?.metrics ?? [] : [];
  const legacyCount = validRange ? totals.data?.legacyCount ?? 0 : 0;
  const loaded = validRange && totals.isSuccess;

  function changeFilters(next: DashboardFilters) {
    if (next.organizerId !== filters.organizerId || next.eventId !== filters.eventId) setReconciliationEvent(undefined);
    setFilters(next);
  }

  async function refreshDashboard() {
    setReconciliationRevision(previous => previous + 1);
    await queryClient.invalidateQueries({ queryKey: ["admin-settlement-dashboard"] });
  }

  if (user?.role !== "admin") return <main className="p-8">Acceso reservado para administradores.</main>;

  return (
    <main className="w-full space-y-8 px-4 py-8 sm:px-8">
      <header>
        <h1 className="text-2xl font-semibold">Administración de liquidaciones</h1>
        <p className="mt-2 text-sm text-muted-foreground">Revisa los costos de las ventas pagadas, la conciliación y los desembolsos.</p>
      </header>
      <DashboardFilterBar filters={filters} events={allEvents} onChange={changeFilters} />
      {(totals.isError || eventsError) && <p role="alert" className="text-sm text-destructive">No se pudo cargar la información de liquidaciones.</p>}
      {validRange && totals.isPending && <p role="status" className="text-sm text-muted-foreground">Cargando liquidaciones…</p>}
      {metrics.map(totals => <SettlementMetrics key={totals.currency} totals={totals} />)}
      {loaded && metrics.length === 0 && <p className="text-sm text-muted-foreground">No hay indicadores de liquidación disponibles.</p>}
      <EventSettlementDelays filters={filters} onUpdated={refreshDashboard} reconciliationRevision={reconciliationRevision} onReconcile={id => {
        setReconciliationEvent(previous => ({ id, revision: (previous?.revision ?? 0) + 1 }));
        requestAnimationFrame(() => document.getElementById("payphone-batch-heading")?.focus());
      }} />
      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <PayphoneReconciliation key={`${filters.organizerId}:${filters.eventId}:${reconciliationEvent?.revision ?? 0}:${scopeEvents.length === 1 ? scopeEvents[0].id : ""}`}
          events={scopeEvents} initialEventId={(reconciliationEvent?.id ?? filters.eventId) || (filters.organizerId && scopeEvents.length === 1 ? scopeEvents[0].id : "")} onUpdated={refreshDashboard} />
        <section className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h2 className="min-w-0 text-lg font-semibold">Resumen por organizador</h2>
              {summary.length === 1 && <Badge variant="outline" className="mt-0.5 max-w-[45%] shrink-0 whitespace-normal break-words">{summary[0].organizerName}</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">Incluye ventas pagadas con registro de comisión.</p>
          </div>
          {legacyCount > 0 && <p className="rounded-lg bg-muted p-3 text-sm">{legacyCount} compras pagadas anteriores no tienen registro de comisión y requieren conciliación.</p>}
          {loaded && summary.length === 0 && <p className="text-sm text-muted-foreground">No hay ventas registradas para resumir.</p>}
          <div className="grid gap-4">
            {summary.map(item => (
              <div key={`${item.organizerId}-${item.currency}`} className="min-w-0 space-y-2">
                {summary.length > 1 && <h3 className="flex justify-end"><Badge variant="outline" className="max-w-full whitespace-normal break-words">{item.organizerName}</Badge></h3>}
                <div className="space-y-3 rounded-xl border p-4">
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Total recaudado bruto</dt><dd>{money(item.salesCents, item.currency)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Recibido directamente por SmartPay</dt><dd className="shrink-0 text-red-400">-{money(item.directTransferCents, item.currency)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Comisión de TheNextTicket sin IVA</dt><dd className="shrink-0 text-red-400">-{money(item.commissionCents, item.currency)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted-foreground">IVA de comisión de TheNextTicket</dt><dd className="shrink-0 text-red-400">-{money(item.commissionTaxCents, item.currency)}</dd></div>
                    {item.payphoneCostCents !== undefined && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Costo de PayPhone</dt><dd className="shrink-0 text-red-400">-{money(item.payphoneCostCents, item.currency)}</dd></div>}
                    <div className="flex items-baseline justify-between gap-3 border-t pt-3 font-semibold">
                      <dt className="text-base text-white sm:text-lg">Liquidación calculada</dt>
                      <dd className="shrink-0 text-xl font-bold tabular-nums text-primary sm:text-2xl">{money(item.estimatedPayoutCents, item.currency)}</dd>
                    </div>
                  </dl>
                  <p className="text-xs text-muted-foreground">
                    {item.pendingFees > 0 ? `${item.pendingFees} venta(s) con costo de PayPhone pendiente de conciliar.` : "Costos de PayPhone conciliados."}
                    {" "}La liquidación se calcula antes de desembolsos y devoluciones. La comisión mostrada es ingreso bruto.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <RecentPaidSales key={JSON.stringify(params)} sales={sales} loaded={loaded} />
    </main>
  );
}
