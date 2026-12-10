"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const reasonLabels = {
  POSSIBLE_STATEMENT_DUPLICATE: "Posible duplicado de un abono del extracto",
  MATCHED: "Coincidencia encontrada",
  ORIGIN_UNVERIFIED: "Origen del aviso sin verificar",
  RESERVATION_CLOSED: "Reserva cerrada o vencida",
  REFERENCE_MISSING: "Sin comprobante",
  NOTICE_MISSING: "Sin aviso bancario",
  ACCOUNT_MISMATCH: "La cuenta no coincide",
  AMOUNT_MISMATCH: "El importe no coincide",
  CURRENCY_MISMATCH: "La moneda no coincide",
  OUTSIDE_RESERVATION: "Transferencia fuera de la reserva",
  ACTIVATION_TRANSFER: "Comprobante usado para activar SmartPay",
  CONFLICTING_NOTICE: "Avisos bancarios contradictorios",
  MULTIPLE_CHECKOUTS: "El comprobante coincide con varias compras",
  MOVEMENT_ALREADY_USED: "Abono aplicado a otra compra",
  EVIDENCE_MISMATCH: "Los datos del abono no coinciden",
  CREDIT_NOT_CONFIRMED: "Falta confirmar el abono",
  EVIDENCE_CHANGED: "La evidencia cambió. Revisa el caso.",
  ALREADY_REVIEWED: "Ya existe una decisión registrada",
  NOT_REVIEWABLE: "La compra ya no admite revisión",
} as const;

type Reason = keyof typeof reasonLabels;
type ReviewRow = {
  attemptId: string;
  eventTitle?: string;
  reference: string | null;
  amountCents: number;
  currency: string;
  beneficiaryLastFour: string;
  expiresAt: string | null;
  bankOperationAt: string | null;
  paid: boolean;
  statementCredit?: { document: string; bankDate: string } | null;
  reason: Reason;
  review: { decision: "CREDIT_CONFIRMED" | "REJECTED"; createdAt: string; evidence: { reason?: string } } | null;
};

type ReviewResponse = { items: ReviewRow[]; hasNextPage: boolean };
const date = (value: string) => new Date(value).toLocaleString("es-EC", { timeZone: "America/Guayaquil" });

const importLabels: Record<string, string> = {
  APPROVED: "Entradas habilitadas",
  ALREADY_PAID: "Compra ya pagada",
  RECONCILED_NO_STOCK: "Abono conciliado. Sin cupo disponible.",
  RECONCILED_EVENT_UNAVAILABLE: "Abono conciliado. Evento no disponible.",
  ORDER_NOT_FOUND: "Código sin compra en esta cuenta",
  MULTIPLE_CREDITS: "Varios abonos con el mismo código",
  MOVEMENT_ALREADY_USED: "Abono aplicado a otra compra",
  AMOUNT_MISMATCH: "El importe no coincide",
  DATE_MISMATCH: "La fecha del abono no corresponde",
  ORDER_CLOSED: "Compra cerrada o rechazada",
  POSSIBLE_EMAIL_DUPLICATE: "Posible duplicado de un aviso bancario",
};

type StatementResult = { orderCode: string; status: string };

function StatementImport({ userId }: { userId: string }) {
  const [connectionId, setConnectionId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const client = useQueryClient();
  const connections = useQuery({
    queryKey: ["smartpay-statement-connections", userId],
    queryFn: async () => (await eventApi.get<{ id: string; bankAccount: string; status: string }[]>("/smartpay/connections")).data,
  });
  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Selecciona el extracto.");
      const data = new FormData();
      data.append("file", file);
      return (await eventApi.post<{ credits: number; results: StatementResult[] }>(
        `/smartpay/connections/${encodeURIComponent(connectionId)}/statements`, data,
      )).data;
    },
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ["smartpay-reviews", userId] }),
      client.invalidateQueries({ queryKey: ["organizer-sales", userId] }),
    ]),
  });
  const error = isAxiosError(upload.error) ? upload.error.response?.data?.message : undefined;

  return (
    <form className="space-y-3 rounded-xl border bg-card p-4" onSubmit={event => { event.preventDefault(); upload.mutate(); }}>
      <h3 className="font-semibold">Importar extracto de Banco Guayaquil</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <Label htmlFor="statement-account">Cuenta vinculada</Label>
          <select id="statement-account" className="rounded-md border bg-background p-2 text-sm" value={connectionId} onChange={event => setConnectionId(event.target.value)} disabled={upload.isPending} required>
            <option value="">Selecciona una cuenta</option>
            {connections.data?.filter(account => account.status === "ACTIVE").map(account => (
              <option key={account.id} value={account.id}>{account.bankAccount}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="statement-file">Extracto .txt o .xls</Label>
          <input id="statement-file" type="file" accept=".txt,.xls" onChange={event => setFile(event.target.files?.[0] ?? null)} disabled={upload.isPending} required />
        </div>
        <Button type="submit" disabled={!connectionId || !file || upload.isPending}>{upload.isPending ? "Conciliando…" : "Importar y conciliar"}</Button>
      </div>
      {connections.isError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las cuentas vinculadas.</p>}
      {upload.isError && <p role="alert" className="text-sm text-destructive">{error ?? "No se pudo procesar el extracto. Puedes volver a importarlo."}</p>}
      {upload.data && (
        <div role="status" className="space-y-1 text-sm">
          <p>{upload.data.credits ? `Abonos con código en el extracto: ${upload.data.credits}` : "El extracto no contiene abonos con código de pedido."}</p>
          <ul className="max-h-56 space-y-1 overflow-auto">
            {upload.data.results.map(result => (
              <li key={result.orderCode}><code>{result.orderCode}</code> · {importLabels[result.status] ?? "Requiere revisión"}</li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

function ReviewCard({ row, userId }: { row: ReviewRow; userId: string }) {
  const [confirmed, setConfirmed] = useState(false);
  const [rejection, setRejection] = useState("");
  const client = useQueryClient();
  const endpoint = `/smartpay/reconciliation/${encodeURIComponent(row.attemptId)}`;
  const eligible = !row.statementCredit && (row.reason === "MATCHED" || row.reason === "ORIGIN_UNVERIFIED");
  const creditedAt = row.bankOperationAt;
  const mutation = useMutation({
    mutationFn: async (action: "confirm" | "finalize" | "reject") => {
      if (action === "reject") {
        await eventApi.post(`${endpoint}/decision`, { decision: "REJECTED", reason: rejection.trim() });
        return;
      }
      if (action === "confirm") {
        if (!confirmed || !row.reference || !creditedAt) throw new Error("Falta verificar el abono.");
        await eventApi.post(`${endpoint}/decision`, {
          decision: "CREDIT_CONFIRMED",
          evidence: {
            source: "BANK_MOVEMENTS",
            confirmedCredit: true,
            reference: row.reference,
            amountCents: row.amountCents,
            currency: row.currency,
            beneficiaryLastFour: row.beneficiaryLastFour,
            creditedAt,
          },
        });
      }
      await eventApi.post(`${endpoint}/finalize`);
    },
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ["smartpay-reviews", userId] }),
      client.invalidateQueries({ queryKey: ["organizer-sales", userId] }),
    ]),
  });

  const retryStatement = useMutation({
    mutationFn: async () => (await eventApi.post<StatementResult>(`${endpoint}/statement-finalize`)).data,
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: ["smartpay-reviews", userId] }),
      client.invalidateQueries({ queryKey: ["organizer-sales", userId] }),
    ]),
  });

  const label = row.paid ? "Entradas habilitadas"
    : row.statementCredit ? "Abono conciliado por extracto"
    : row.review?.decision === "REJECTED" ? "Rechazada"
    : row.review?.decision === "CREDIT_CONFIRMED" ? "Abono verificado"
    : reasonLabels[row.reason] ?? "En revisión";
  const errorReason = isAxiosError(mutation.error) ? mutation.error.response?.data?.reason as Reason | undefined : undefined;
  const error = errorReason ? reasonLabels[errorReason] : undefined;
  const canConfirm = !row.review && eligible && Boolean(creditedAt && row.reference);
  const canFinalize = row.review?.decision === "CREDIT_CONFIRMED" && eligible && !row.paid;

  return (
    <article className="min-w-0 rounded-xl border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{row.eventTitle ?? "Compra de entradas"}</h3>
        <Badge variant="outline">{label}</Badge>
      </header>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {row.reference && <div><dt className="text-muted-foreground">Comprobante</dt><dd className="break-all font-mono">{row.reference}</dd></div>}
        {row.statementCredit && <div><dt className="text-muted-foreground">Documento bancario</dt><dd className="break-all font-mono">{row.statementCredit.document} · {row.statementCredit.bankDate}</dd></div>}
        <div><dt className="text-muted-foreground">Importe</dt><dd>{new Intl.NumberFormat("es-EC", { style: "currency", currency: row.currency }).format(row.amountCents / 100)}</dd></div>
        <div><dt className="text-muted-foreground">Cuenta beneficiaria</dt><dd>Banco Guayaquil · termina en {row.beneficiaryLastFour}</dd></div>
        {creditedAt && <div><dt className="text-muted-foreground">Fecha de operación</dt><dd>{date(creditedAt)} (Ecuador continental)</dd></div>}
        {row.expiresAt && !row.paid && !row.review && <div><dt className="text-muted-foreground">Reserva hasta</dt><dd>{date(row.expiresAt)}</dd></div>}
        {row.review && <div><dt className="text-muted-foreground">Revisión registrada</dt><dd>{date(row.review.createdAt)}</dd></div>}
      </dl>

      {row.review?.decision === "REJECTED" && <p className="mt-3 break-words text-sm text-muted-foreground">Motivo: {row.review.evidence.reason}</p>}
      {row.review?.decision === "CREDIT_CONFIRMED" && !eligible && !row.paid &&
        <p className="mt-3 text-sm text-muted-foreground">{reasonLabels[row.reason] ?? "La compra requiere revisión."}</p>}
      {canConfirm && (
        <div className="mt-4 space-y-3 border-t pt-4">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={confirmed} disabled={mutation.isPending} onChange={e => setConfirmed(e.target.checked)} />
            Comprobé en mis movimientos bancarios que este abono coincide con la referencia, el importe, la cuenta y la fecha.
          </label>
          <Button type="button" className="brand-button" disabled={!confirmed || mutation.isPending} onClick={() => mutation.mutate("confirm")}>
            Aprobar y habilitar entradas
          </Button>
        </div>
      )}
      {canFinalize && (
        <Button type="button" className="brand-button mt-4" disabled={mutation.isPending} onClick={() => mutation.mutate("finalize")}>
          Habilitar entradas
        </Button>
      )}
      {!row.paid && row.statementCredit && (
        <div className="mt-4 space-y-2">
          <Button type="button" disabled={retryStatement.isPending} onClick={() => retryStatement.mutate()}>
            {retryStatement.isPending ? "Consultando cupo…" : "Reintentar habilitación"}
          </Button>
          {retryStatement.data && <p role="status" className="text-sm">{importLabels[retryStatement.data.status] ?? "Requiere revisión"}</p>}
          {retryStatement.isError && <p role="alert" className="text-sm text-destructive">No se pudo reintentar la habilitación.</p>}
        </div>
      )}
      {!row.paid && !row.review && !row.statementCredit && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium">Rechazar transferencia</summary>
          <form className="mt-2 space-y-2" onSubmit={e => { e.preventDefault(); mutation.mutate("reject"); }}>
            <Label htmlFor={`reject-${row.attemptId}`}>Motivo</Label>
            <Textarea id={`reject-${row.attemptId}`} value={rejection} maxLength={500} onChange={e => setRejection(e.target.value)} />
            <Button type="submit" variant="outline" disabled={!rejection.trim() || mutation.isPending}>Confirmar rechazo</Button>
          </form>
        </details>
      )}
      {mutation.isPending && <p role="status" className="mt-3 text-sm text-muted-foreground">Guardando decisión…</p>}
      {mutation.isError && <p role="alert" className="mt-3 text-sm text-destructive">{error ?? "No pudimos completar la acción. Actualiza la bandeja y vuelve a intentarlo."}</p>}
    </article>
  );
}

export function SmartPayReviews({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["smartpay-reviews", userId, page],
    queryFn: async () => (await eventApi.get<ReviewResponse>("/smartpay/reconciliation", { params: { page } })).data,
  });
  return (
    <section aria-labelledby="smartpay-reviews-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="smartpay-reviews-title" className="text-lg font-semibold">Transferencias SmartPay</h2>
        <Button type="button" variant="outline" disabled={isFetching} onClick={() => void refetch()}>Actualizar bandeja</Button>
      </div>
      <StatementImport userId={userId} />
      {isPending && <p role="status" className="text-sm text-muted-foreground">Cargando transferencias…</p>}
      {isError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar las transferencias.</p>}
      {data && !data.items.length && <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Todavía no hay comprobantes reportados.</p>}
      {data?.items.map(row => <ReviewCard key={row.attemptId} row={row} userId={userId} />)}
      {(page > 1 || data?.hasNextPage) && (
        <nav aria-label="Páginas de transferencias" className="flex items-center gap-3">
          <Button type="button" variant="outline" disabled={page <= 1 || isFetching} onClick={() => setPage(current => current - 1)}>Anterior</Button>
          <span className="text-sm">Página {page}</span>
          <Button type="button" variant="outline" disabled={!data?.hasNextPage || isFetching} onClick={() => setPage(current => current + 1)}>Siguiente</Button>
        </nav>
      )}
    </section>
  );
}
