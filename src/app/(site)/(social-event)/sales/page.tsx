"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, ChevronDown, DollarSign, Hourglass, Receipt, Ticket, Wallet } from "lucide-react";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SalesChannelCharts, type ChannelSale } from "./SalesChannelCharts";
import { SalesAudienceCharts, type SalesAudience } from "./SalesAudienceCharts";
import { SalesBreakdown, type SaleBreakdown } from "./SalesBreakdown";
import { SalesGoalProgress } from "./SalesGoalProgress";
import { OrganizerSettlementStatus } from "./OrganizerSettlementStatus";
import { useSmartPayAccess } from "@/hooks/useSmartPayAccess";
import { SmartPayReviews } from "./SmartPayReviews";
import { SmartPayFeeCuts } from "./SmartPayFeeCuts";
import { SmartPayAccounts } from "./SmartPayAccounts";

type Sale = SaleBreakdown & ChannelSale & {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate?: string | null;
  audience?: SalesAudience;
  currency: string;
  buyerTotalCents: number;
  paymentMethod?: "PAYPHONE" | "SMARTPAY";
  directTransferCents?: number;
  subtotalCents: number;
  taxCents: number;
  commissionCents: number;
  commissionTaxCents: number;
  estimatedProcessingCents: number;
  actualProcessingCents: number | null;
  organizerMinimumCents?: number | null;
  smartPayCommissionCents?: number;
  minimumCoverageCents?: number;
  processingDifferencePending?: boolean;
  processingRate?: number;
  processingTaxRate?: number;
  processingAdjustmentReason?: string | null;
  estimatedOrganizerCents: number;
  reconciledOrganizerCents: number | null;
  availability: { status: "unconfigured" | "waiting" | "available"; availableAt: string | null };
  promoters: { commissionCents: number; paidCents: number; pendingCents: number; overpaidCents: number };
};

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("es-EC", { style: "currency", currency }).format(cents / 100);
}

const formatRate = new Intl.NumberFormat("es-EC", { style: "percent", maximumFractionDigits: 4 });

const availabilityLabel = {
  unconfigured: "Fecha sin configurar",
  waiting: "En espera",
  available: "Disponible para revisión",
};

function SalesStatistics({ group, eventTicketsSold }: {
  group: { title: string; tickets: number; total: number; currency: string; sales: Sale[] };
  eventTicketsSold: number;
}) {
  const { localities, eventDate } = group.sales[0];
  const available = localities?.reduce((sum, locality) => sum + locality.quantity, 0);
  const reserved = localities?.reduce((sum, locality) => sum + locality.reserved, 0) ?? 0;
  const capacity = available === undefined ? 0 : eventTicketsSold + available + reserved;
  const number = new Intl.NumberFormat("es-EC");
  const metrics = [
    {
      label: "Entradas vendidas",
      value: number.format(eventTicketsSold),
      detail: capacity ? `${Math.round(eventTicketsSold / capacity * 100)} % del cupo (${number.format(capacity)})` : null,
      icon: Ticket,
    },
    {
      label: "Entradas disponibles",
      value: available === undefined ? "—" : number.format(available),
      detail: reserved ? `${number.format(reserved)} en reserva` : null,
      icon: Hourglass,
    },
    { label: "Compras pagadas", value: number.format(group.sales.length), detail: null, icon: Receipt },
    {
      label: "Total pagado por compradores",
      value: money(group.total, group.currency),
      detail: group.tickets ? `Promedio por entrada: ${money(group.total / group.tickets, group.currency)}` : null,
      icon: DollarSign,
    },
  ];

  return (
    <section aria-label={`Estadísticas de ${group.title}`} className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, value, detail, icon: Icon }) => (
          <div key={label} className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
            <dt className="flex items-start gap-2 text-sm text-muted-foreground">
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />{label}
            </dt>
            <dd className="mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl">{value}{detail && <span className="mt-1 block text-xs font-normal text-muted-foreground">{detail}</span>}</dd>
          </div>
        ))}
      </dl>
      <SalesGoalProgress sold={eventTicketsSold} goal={capacity} eventDate={eventDate} />
      <SalesChannelCharts sales={group.sales} />
      <SalesBreakdown sales={group.sales} currency={group.currency} />
      <SalesAudienceCharts audience={group.sales[0].audience} />
    </section>
  );
}

export default function SalesPage() {
  const user = useAuthStore(state => state.user);
  const { data: smartPayAllowed } = useSmartPayAccess();
  const [selection, setSelection] = useState("");
  const [smartPayView, setSmartPayView] = useState<"transfers" | "accounts">("transfers");
  const [selectedView, setView] = useState<"stats" | "settlement" | "smartpay">("stats");
  const view = selectedView === "smartpay" && !smartPayAllowed ? "stats" : selectedView;
  const [requestedEventId, setRequestedEventId] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("smartpayEvent");
    if (eventId || params.get("smartpay") === "integrations") {
      setRequestedEventId(eventId === "setup" ? null : eventId);
      setView("smartpay");
      setSmartPayView("accounts");
    }
  }, []);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["organizer-sales", user?.id],
    queryFn: async () => (await eventApi.get<Sale[]>("/settlements/mine")).data,
    enabled: user?.role === "publisher",
  });

  const groups = useMemo(() => {
    const result = new Map<string, { eventId: string; title: string; currency: string; tickets: number; total: number; commission: number; commissionTax: number; processing: number; amount: number; pending: number; direct: number; sales: Sale[] }>();
    for (const sale of data ?? []) {
      const key = JSON.stringify([sale.eventId, sale.currency]);
      let group = result.get(key);
      if (!group) {
        group = { eventId: sale.eventId, title: sale.eventTitle, currency: sale.currency, tickets: 0, total: 0, commission: 0, commissionTax: 0, processing: 0, amount: 0, pending: 0, direct: 0, sales: [] };
        result.set(key, group);
      }
      group.tickets += sale.ticketsSold;
      group.total += sale.buyerTotalCents;
      group.direct += sale.directTransferCents ?? 0;
      if (sale.paymentMethod === "SMARTPAY") {
        group.sales.push(sale);
        continue;
      }
      group.commission += sale.commissionCents;
      group.commissionTax += sale.commissionTaxCents;
      group.processing += sale.actualProcessingCents ?? sale.estimatedProcessingCents;
      group.amount += sale.reconciledOrganizerCents ?? sale.estimatedOrganizerCents;
      if (sale.actualProcessingCents === null || sale.processingDifferencePending) group.pending++;
      group.sales.push(sale);
    }
    return [...result.entries()];
  }, [data]);
  const selected = groups.find(([key]) => key === selection) ?? groups[0];

  const group = selected?.[1];
  const eventTicketsSold = groups.reduce((total, [, entry]) => entry.eventId === group?.eventId ? total + entry.tickets : total, 0);

  if (user?.role !== "publisher") {
    return <main className="p-8">Esta pantalla está disponible para organizadores.</main>;
  }

  return (
    <main className="min-w-0 space-y-6 py-4">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mis ventas</h1>
          <p className="mt-1 text-sm text-muted-foreground">Consulta las ventas y la liquidación de tus eventos.</p>
        </div>
        {selected && view !== "smartpay" && (
          <label className="flex w-full min-w-0 flex-col gap-1 text-sm text-muted-foreground sm:w-64">
            Evento
            <select value={selected[0]} onChange={event => setSelection(event.target.value)}
              className="min-h-10 w-full rounded-lg border border-input bg-card px-3 text-foreground focus-visible:outline-2 focus-visible:outline-primary">
              {groups.map(([key, group]) => <option key={key} value={key}>{group.title} · {group.currency}</option>)}
            </select>
          </label>
        )}
      </header>

      {view !== "smartpay" && isPending && <p role="status" className="text-sm text-muted-foreground">Cargando ventas...</p>}
      {view !== "smartpay" && isError && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
          <p role="alert" className="text-sm text-destructive">No se pudieron cargar tus ventas.</p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>Reintentar</Button>
        </div>
      )}
      {view !== "smartpay" && !isPending && !isError && !selected && (
        <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Todavía no hay ventas pagadas con registro de liquidación.</div>
      )}

      <div role="group" aria-label="Vista de ventas" className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border bg-card p-1">
          {([{ id: "stats", label: "Estadísticas", icon: BarChart3 }, { id: "settlement", label: "Liquidación", icon: Wallet }, { id: "smartpay", label: "SmartPay", icon: Receipt }] as const)
            .filter(({ id }) => id !== "smartpay" || smartPayAllowed)
            .map(({ id, label, icon: Icon }) => (
              <Button key={id} type="button" variant={view === id ? "default" : "ghost"}
                aria-pressed={view === id} onClick={() => setView(id)}
                className={view === id ? "brand-button" : "text-muted-foreground"}>
                <Icon aria-hidden="true" />{label}
              </Button>
            ))}
      </div>

      {view === "smartpay" && (
        <div className="space-y-4">
          <div role="group" aria-label="Configuración y revisión de SmartPay" className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" aria-pressed={smartPayView === "transfers"}
              className={smartPayView === "transfers" ? "border-primary text-primary" : undefined}
              onClick={() => setSmartPayView("transfers")}>Transferencias</Button>
            <Button type="button" variant="outline" aria-pressed={smartPayView === "accounts"}
              className={smartPayView === "accounts" ? "border-primary text-primary" : undefined}
              onClick={() => setSmartPayView("accounts")}>Integraciones bancarias</Button>
          </div>
          {smartPayView === "transfers" ? <SmartPayReviews key={user.id} userId={user.id} /> : <SmartPayAccounts key={user.id} userId={user.id} requestedEventId={requestedEventId} />}
        </div>
      )}
      {group && view === "stats" && <SalesStatistics key={group.eventId} group={group} eventTicketsSold={eventTicketsSold} />}
      {group && view === "settlement" && (
        <section key={`${group.eventId}-${group.currency}`} aria-label={`Liquidación de ${group.title}`} className="space-y-4">
          <div className="rounded-xl border bg-card p-4 sm:p-5">
            <h2 className="font-semibold">Resumen de liquidación</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt>Total pagado por compradores</dt>
                <dd className="shrink-0 font-semibold tabular-nums">{money(group.total, group.currency)}</dd>
              </div>
              {group.direct > 0 && (
                <div className="flex justify-between gap-3">
                  <dt>Recibido directamente por SmartPay</dt>
                  <dd className="shrink-0 font-semibold tabular-nums">{money(group.direct, group.currency)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt>
                  Comisión de TheNextTicket e IVA
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {money(group.commission, group.currency)} de comisión + {money(group.commissionTax, group.currency)} de IVA
                  </span>
                </dt>
                <dd className="shrink-0 font-semibold tabular-nums">{money(0 - (group.commission + group.commissionTax), group.currency)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>
                  Costo de PayPhone
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {!group.sales.some(sale => sale.paymentMethod !== "SMARTPAY") ? "Sin cobros PayPhone" : group.pending === 0 ? "Costos conciliados" : group.pending === 1 ? "1 compra pendiente de conciliar" : `${group.pending} compras pendientes de conciliar`}
                  </span>
                </dt>
                <dd className="shrink-0 font-semibold tabular-nums">{money(0 - group.processing, group.currency)}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-t pt-3">
                <dt className="font-semibold">{group.pending > 0 ? "Liquidación estimada para el organizador" : group.sales.some(sale => sale.paymentMethod !== "SMARTPAY") ? "Liquidación conciliada para el organizador" : "Importe a desembolsar"}</dt>
                <dd className="text-xl font-bold tabular-nums text-primary">{money(group.amount, group.currency)}</dd>
              </div>
            </dl>
            {group.sales.some(sale => sale.organizerMinimumCents != null) && (
              <dl aria-label="Neto mínimo y cargos" className="mt-3 space-y-1 border-t pt-3 text-sm">
                <div className="flex justify-between gap-2"><dt>Neto mínimo pactado</dt><dd>{money(group.sales.reduce((sum, sale) => sum + (sale.organizerMinimumCents ?? 0), 0), group.currency)}</dd></div>
                <div className="flex justify-between gap-2"><dt>IVA de entradas a reservar</dt><dd>{money(group.sales.reduce((sum, sale) => sum + (sale.organizerMinimumCents == null ? 0 : sale.taxCents ?? 0), 0), group.currency)}</dd></div>
                {group.sales.some(sale => sale.smartPayCommissionCents) && <div className="flex justify-between gap-2"><dt>Comisión SmartPay registrada con IVA</dt><dd>{money(group.sales.reduce((sum, sale) => sum + (sale.smartPayCommissionCents ?? 0), 0), group.currency)}</dd></div>}
                {group.sales.some(sale => sale.minimumCoverageCents) && <div className="flex justify-between gap-2"><dt>Diferencia cubierta por TheNextTicket</dt><dd>{money(group.sales.reduce((sum, sale) => sum + (sale.minimumCoverageCents ?? 0), 0), group.currency)}</dd></div>}
              </dl>
            )}
            <p className="mt-2 text-sm tabular-nums text-muted-foreground">
              {money(group.total - group.direct, group.currency)} − {money(group.commission + group.commissionTax, group.currency)} − {money(group.processing, group.currency)}{group.sales.some(sale => sale.minimumCoverageCents) && <> + {money(group.sales.reduce((sum, sale) => sum + (sale.minimumCoverageCents ?? 0), 0), group.currency)}</>} = {money(group.amount, group.currency)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">La liquidación corresponde al importe a desembolsar. Las transferencias SmartPay ya llegaron a tu cuenta.</p>
          </div>
          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">Revisión de la liquidación</h2>
              <Badge variant="outline">{availabilityLabel[group.sales[0].availability.status]}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{group.sales[0].availability.status === "unconfigured" ? "Fecha de revisión pendiente de configurar por el administrador o falta la fecha de finalización del evento." : `${group.sales[0].availability.status === "available" ? "Disponible para revisión desde" : "Pendiente de revisión hasta"} ${new Date(group.sales[0].availability.availableAt!).toLocaleString("es-EC")}.`} La disponibilidad no indica que se haya realizado una transferencia.</p>
            <OrganizerSettlementStatus eventId={group.eventId} currency={group.currency} />
            {group.sales.some(sale => sale.organizerMinimumCents != null) && <SmartPayFeeCuts key={group.eventId} eventId={group.eventId} />}
          </div>
          <div className="space-y-3 rounded-xl border bg-card p-4">
            <h2 className="font-semibold">Obligación con promotores</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-muted-foreground">Comisión ajustada</dt><dd className="font-semibold">{money(group.sales[0].promoters.commissionCents, group.currency)}</dd></div>
              <div><dt className="text-muted-foreground">Pagos registrados</dt><dd className="font-semibold">{money(group.sales[0].promoters.paidCents, group.currency)}</dd></div>
              <div><dt className="text-muted-foreground">Pendiente con promotores</dt><dd className="font-semibold">{money(group.sales[0].promoters.pendingCents, group.currency)}</dd></div>
            </dl>
            {group.sales[0].promoters.overpaidCents > 0 && <p className="text-sm text-destructive">Exceso pagado pendiente de resolver: {money(group.sales[0].promoters.overpaidCents, group.currency)}</p>}
            <p className="text-sm text-muted-foreground">El organizador paga directamente a los promotores. Estos importes no se descuentan de la liquidación calculada.</p>
          </div>
          <details className="group rounded-xl border bg-card p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
              Detalle de compras ({group.sales.length})
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-3 space-y-2">
              {group.sales.map(sale => (
                <div key={sale.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                  <div><p>{sale.ticketsSold} {sale.ticketsSold === 1 ? "entrada" : "entradas"}</p><p className="text-muted-foreground">{sale.paidAt ? new Date(sale.paidAt).toLocaleDateString("es-EC") : "Fecha no disponible"}</p></div>
                  <div className="text-right">
                    <p>{money(sale.buyerTotalCents, sale.currency)}</p>
                    {sale.organizerMinimumCents != null && <p className="text-muted-foreground">Neto mínimo: {money(sale.organizerMinimumCents, sale.currency)} · IVA de entradas: {money(sale.taxCents ?? 0, sale.currency)}</p>}
                    {sale.paymentMethod === "SMARTPAY" ? <>
                      <p className="text-muted-foreground">Transferencia directa SmartPay</p>
                      {sale.organizerMinimumCents != null && <>
                        <p>Comisión registrada: {money(sale.commissionCents, sale.currency)} + {money(sale.commissionTaxCents, sale.currency)} de IVA</p>
                        <p>Neto después de comisión e IVA de entradas: {money(sale.buyerTotalCents - (sale.smartPayCommissionCents ?? 0) - (sale.taxCents ?? 0), sale.currency)}</p>
                      </>}
                    </> : <>
                      <p className="text-muted-foreground">
                        {sale.actualProcessingCents === null ? "Costo PayPhone estimado" : sale.processingDifferencePending ? "Costo PayPhone registrado" : "Costo PayPhone confirmado"} · {money(sale.actualProcessingCents ?? sale.estimatedProcessingCents, sale.currency)}
                      </p>
                      {sale.processingDifferencePending ? (
                        <p className="text-muted-foreground">Diferencia pendiente de conciliar</p>
                      ) : sale.actualProcessingCents === null && (
                        <p className="text-muted-foreground">Pendiente de conciliar</p>
                      )}
                      {sale.processingRate !== undefined && sale.processingTaxRate !== undefined &&
                        <p className="text-muted-foreground">Tarifa aplicada · {formatRate.format(sale.processingRate)} del monto cobrado + {formatRate.format(sale.processingTaxRate)} de IVA sobre esa comisión</p>}
                      {sale.organizerMinimumCents != null && <p>Neto después de IVA de entradas: {money((sale.reconciledOrganizerCents ?? sale.estimatedOrganizerCents) - (sale.taxCents ?? 0), sale.currency)}</p>}
                      {sale.processingAdjustmentReason && <p className="break-words text-muted-foreground">Ajuste frente a {money(sale.estimatedProcessingCents, sale.currency)} calculados: {sale.processingAdjustmentReason}</p>}
                    </>}
                  </div>
                </div>
              ))}
            </div>
          </details>
        </section>
      )}
      {view !== "smartpay" && !isPending && !isError && <p className="text-xs text-muted-foreground">Se muestran compras pagadas con registro de liquidación. Las compras anteriores a esta función requieren conciliación.</p>}
    </main>
  );
}
