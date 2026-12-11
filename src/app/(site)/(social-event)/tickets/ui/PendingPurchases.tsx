"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store";
import { purchaseHref, type RecoverablePurchase } from "@/utils/purchase-recovery";

export function PendingPurchases() {
  const userId = useAuthStore(state => state.user?.id);
  const purchases = useQuery({
    queryKey: ["pending-purchases", userId],
    queryFn: async ({ signal }) => (await eventApi.get<RecoverablePurchase[]>("/payments/pending", { signal })).data,
    enabled: Boolean(userId),
    retry: false,
    refetchOnWindowFocus: true,
  });

  if (!userId) return null;

  return (
    <section id="compras-pendientes" aria-labelledby="pending-purchases-title" className="scroll-mt-24 space-y-3 rounded-xl border bg-card p-4 sm:p-5">
      <h2 id="pending-purchases-title" className="text-lg font-semibold">Compras pendientes</h2>
      {purchases.isPending ? <p role="status" className="text-sm text-muted-foreground">Buscando tus compras pendientes…</p>
        : purchases.isError ? (
          <div className="space-y-2">
            <p role="status" className="text-sm text-muted-foreground">No pudimos cargar tus compras pendientes.</p>
            <Button type="button" variant="outline" disabled={purchases.isFetching} onClick={() => void purchases.refetch()}>Volver a consultar</Button>
          </div>
        ) : purchases.data.length === 0 ? <p className="text-sm text-muted-foreground">No tienes compras pendientes.</p>
        : (
          <ul className="divide-y">
            {purchases.data.map(purchase => {
              const smartPay = purchase.method === "SMARTPAY";
              return (
                <li key={purchase.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{purchase.event?.title ?? "Compra de entradas"}</p>
                    <p className="text-sm text-muted-foreground">
                      {smartPay ? "Transferencia bancaria" : "PayPhone"} · {purchase.status === "review_required" ? "Comprobante en revisión" : purchase.status === "awaiting_payment" ? "Pago por completar" : "En verificación"}
                    </p>
                  </div>
                  <Button asChild variant="outline">
                    <Link href={purchaseHref(purchase)}>
                      {purchase.status === "awaiting_payment" ? "Retomar compra" : "Consultar estado"}
                      <span className="sr-only"> de {purchase.event?.title ?? "la compra"}</span>
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}
