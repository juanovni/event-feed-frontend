"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { LockKeyhole, RefreshCw } from "lucide-react";
import { eventApi } from "@/api/event.api";
import { AssistantPrivateCard } from "@/components/assistant/AssistantPrivateCard";
import { Button } from "@/components/ui/button";
import type { AssistantReply } from "@/interfaces/assistant.interface";
import { useAuthStore } from "@/store";
import { getLoginHref } from "@/utils/event-login";

const topics = [
  { path: "compras", label: "Compras", message: "Mis compras" },
  { path: "pendientes", label: "Pendientes", message: "Mis compras pendientes" },
  { path: "entradas", label: "Entradas", message: "Mis entradas" },
  { path: "payphone", label: "PayPhone", message: "Mis pagos PayPhone" },
  { path: "smartpay", label: "SmartPay", message: "Mis transferencias SmartPay" },
];

export default function PurchaseInquiry() {
  const { tipo } = useParams<{ tipo: string }>();
  const topic = topics.find(item => item.path === tipo);
  if (!topic) notFound();
  return <PrivateResults topic={topic} />;
}

function PrivateResults({ topic }: { topic: typeof topics[number] }) {
  const userId = useAuthStore(state => state.user?.id);
  const signedIn = useAuthStore(state => Boolean(state.accessToken && state.user));
  const query = useQuery({
    queryKey: ["private-inquiry", userId, topic.path],
    enabled: signedIn,
    retry: false,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    queryFn: async ({ signal }) => {
      const { data } = await eventApi.post<AssistantReply>("/assistant/private/messages",
        { message: topic.message }, { signal, timeout: 7500 });
      if (!Array.isArray(data.privateCards) || userId !== useAuthStore.getState().user?.id) {
        throw new Error("Consulta no disponible");
      }
      return data;
    },
  });
  const loginRequired = !signedIn || (isAxiosError(query.error) && query.error.response?.status === 401);
  const cards = query.data?.privateCards;

  return (
    <section className="mx-auto max-w-3xl space-y-5 py-5" data-clarity-mask="true">
      <header className="space-y-2">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole aria-hidden="true" className="size-4 text-primary" /> Consulta privada
        </p>
        <h1 className="text-2xl font-semibold">{topic.message}</h1>
        <p className="text-sm text-muted-foreground">
          {topic.path === "entradas" ? "Abre una entrada para consultar su QR. No lo compartas."
            : "Si ya ves un cargo, comprueba el estado antes de volver a pagar."}
        </p>
      </header>
      <nav aria-label="Tipo de consulta" className="flex flex-wrap gap-2">
        {topics.map(item => (
          <Button key={item.path} asChild variant="outline" className="min-h-11 aria-[current=page]:border-primary aria-[current=page]:text-primary">
            <Link aria-current={topic === item ? "page" : undefined} href={`/tickets/consulta/${item.path}`}>{item.label}</Link>
          </Button>
        ))}
      </nav>
      {loginRequired ? (
        <Button asChild className="brand-button brand-button-motion">
          <Link href={getLoginHref(`/tickets/consulta/${topic.path}`)}>Iniciar sesión</Link>
        </Button>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="flex-1 basis-56 text-sm text-muted-foreground">
              {query.isPaused ? "Sin conexión. Volveremos a consultar cuando estés en línea."
                : query.isFetching ? "Consultando tu cuenta…"
                : query.isError ? "No pudimos verificar tu información. Inténtalo de nuevo o abre Tickets y accesos."
                : !cards?.length ? "No hay resultados para esta consulta. Verifica que usaste la misma cuenta al comprar."
                : query.data?.text}
            </p>
            <Button type="button" variant="outline" disabled={query.isFetching || query.isPaused} onClick={() => void query.refetch()}>
              <RefreshCw aria-hidden="true" /> Actualizar
            </Button>
          </div>
          {query.isSuccess && query.fetchStatus === "idle" && (
            <div className="grid gap-3 sm:grid-cols-2">
              {cards?.map((card, i) => <AssistantPrivateCard key={i} card={card} />)}
            </div>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><Link href="/tickets">Abrir Tickets y accesos</Link></Button>
        <Button asChild variant="outline"><Link href="/soporte">Hablar con asesor</Link></Button>
      </div>
    </section>
  );
}
