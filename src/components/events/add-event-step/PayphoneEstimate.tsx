"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";

type Estimate = {
  buyerTotalCents: number;
  processingCents: number;
  platformFeeCents: number;
  afterProcessingCents: number;
  estimatedOrganizerCents: number;
};

const currency = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });
const formatCents = (cents: number) => currency.format(cents / 100);

export function PayphoneEstimate({ baseCents, totalCents }: { baseCents: number; totalCents: number }) {
  const userId = useAuthStore(state => state.user?.id);
  const [requestedBase, setRequestedBase] = useState(baseCents);

  useEffect(() => {
    const timeout = window.setTimeout(() => setRequestedBase(baseCents), 350);
    return () => window.clearTimeout(timeout);
  }, [baseCents]);

  const current = requestedBase === baseCents;
  const { data, isError } = useQuery({
    queryKey: ["payphone-estimate", userId, requestedBase],
    queryFn: async ({ signal }) => {
      const result = await eventApi.get<Estimate>("/settlements/payphone-estimate", {
        params: { baseCents: requestedBase },
        signal,
      });
      return result.data;
    },
    enabled: !!userId && current,
    staleTime: 60_000,
    retry: false,
  });

  return (
    <div className="space-y-2 rounded-xl border bg-muted/40 p-3 text-sm">
      <p className="font-semibold">Estimación con Payphone</p>
      <div aria-live="polite">
        {current && isError ? (
          <p className="text-xs text-muted-foreground">No pudimos calcular la estimación en este momento.</p>
        ) : current && data ? (
          data.buyerTotalCents !== totalCents ? (
            <p className="text-xs text-muted-foreground">No pudimos confirmar el total con el IVA configurado en el servidor.</p>
          ) : (
            <>
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt>El comprador paga</dt>
                  <dd className="font-semibold tabular-nums">{formatCents(data.buyerTotalCents)}</dd>
                </div>
                <div className="flex justify-between gap-3 text-muted-foreground">
                  <dt>Payphone (comisión + IVA)</dt>
                  <dd className="tabular-nums">{formatCents(-data.processingCents || 0)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
                  <dt>Saldo después de Payphone</dt>
                  <dd className="tabular-nums">{formatCents(data.afterProcessingCents)}</dd>
                </div>
                {data.platformFeeCents > 0 && (
                  <>
                    <div className="flex justify-between gap-3 text-muted-foreground">
                      <dt>Comisión provisional de TheNextTicket (IVA incluido)</dt>
                      <dd className="tabular-nums">{formatCents(-data.platformFeeCents)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
                      <dt>Liquidación con la comisión de referencia</dt>
                      <dd className="tabular-nums">{formatCents(data.estimatedOrganizerCents)}</dd>
                    </div>
                  </>
                )}
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">Estimación por una entrada. El costo real se confirma en la liquidación.</p>
            </>
          )
        ) : (
          <p className="text-xs text-muted-foreground">Calculando estimación…</p>
        )}
      </div>
    </div>
  );
}
