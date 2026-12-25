"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { markNotificationAsRead } from "@/actions/notifications/mark-notification-read";
import { useInbox } from "@/hooks/notification/useNotifications";
import { useAuthStore } from "@/store/auth/authStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getSafeRedirectPath } from "@/utils/getSafeRedirectPath";

export default function NotificationPage() {
  const actor = useAuthStore(s => s.accessToken && s.user?.id);
  return actor ? <Inbox key={actor} actor={actor} /> : null;
}

function Inbox({ actor }: { actor: string }) {
  const [page, setPage] = useState(0);
  const query = useInbox(page);
  const client = useQueryClient();
  const update = useMutation({
    mutationFn: async ({ action, id }: { action: "remove" | "read" | "all"; id?: string }) => {
      if (action === "all") await eventApi.patch("/notifications/read-all");
      else if (id && action === "remove") await eventApi.delete("/notifications/" + encodeURIComponent(id));
      else if (id) await markNotificationAsRead(id);
    },
    onSuccess: (_, { action }) => {
      if (action === "remove" && page && query.data?.items.length === 1) setPage(page - 1);
      return client.invalidateQueries({ queryKey: ["notifications", actor] });
    },
  });
  return <section className="mx-auto max-w-3xl space-y-4 py-5" data-clarity-mask="true">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="flex items-center gap-2 text-2xl font-semibold"><Bell aria-hidden className="text-primary" /> Mis avisos</h1>
      <Button type="button" variant="outline" disabled={!query.data?.unread || update.isPending} onClick={() => update.mutate({ action: "all" })}>
        <CheckCheck /> Marcar todos como leídos
      </Button>
    </header>
    {update.isError && <p role="alert">No pudimos actualizar los avisos.</p>}
    {query.isError ? <div role="alert">No pudimos cargar tus avisos. <Button type="button" variant="outline" onClick={() => void query.refetch()}>Reintentar</Button></div>
      : query.isPending ? <p role="status">Consultando avisos…</p>
      : !query.data.items.length ? <p className="text-muted-foreground">No hay avisos en esta página.</p>
      : query.data.items.map(item => <Card key={item.id} className={`gap-3 p-4 ${item.isRead ? "" : "border-primary/60"}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {!item.isRead && <Badge variant="outline">Nuevo</Badge>}
              <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" })}</time>
            </div>
            <h2 className="break-words text-lg font-semibold">{item.title}</h2>
            <p className="break-words text-sm text-muted-foreground">{item.message}</p>
          </div>
          <Button type="button" variant="outline" size="icon" aria-label={`Descartar ${item.title}`} disabled={update.isPending} onClick={() => update.mutate({ action: "remove", id: item.id })}><X /></Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {item.href && <Button asChild className="brand-button brand-button-motion">
            <Link href={getSafeRedirectPath(item.href)} onClick={() => { if (!item.isRead) update.mutate({ action: "read", id: item.id }); }}>
              {item.href.includes("/soporte") ? "Ver caso" : item.href.includes("/consulta") ? "Ver compra" : "Ver entradas"}
            </Link>
          </Button>}
          {!item.isRead && <Button type="button" variant="outline" disabled={update.isPending} onClick={() => update.mutate({ action: "read", id: item.id })}>Marcar como leído</Button>}
        </div>
      </Card>)}
    {(page > 0 || query.data?.more) && <div className="flex justify-between">
      <Button type="button" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</Button>
      <Button type="button" variant="outline" disabled={!query.data?.more} onClick={() => setPage(page + 1)}>Siguiente</Button>
    </div>}
  </section>;
}
