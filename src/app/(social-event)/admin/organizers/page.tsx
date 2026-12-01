"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store";

type Status = "pending" | "active" | "revoked";
type Organizer = { email: string; name: string; status: Status; verified: boolean; updatedAt: string | null };
type OrganizerDetails = {
  events: { id: string; title: string; eventDate: string; sold: number; accessStaff: number }[];
  history: { id: string; actor: string; status: Status; reason: string | null; createdAt: string }[];
};

const statusLabel: Record<Status, string> = { pending: "Pendiente", active: "Activo", revoked: "Revocado" };
const dateFormat = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeZone: "America/Guayaquil" });
const historyDateFormat = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guayaquil" });
const endpoint = "/admin/organizers";
const queryKey = ["admin-organizers"] as const;

function errorMessage(error: unknown) {
  return isAxiosError(error) ? error.response?.data?.message ?? "No se pudo guardar el cambio." : "No se pudo guardar el cambio.";
}

function OrganizerPanel({ organizer }: { organizer: Organizer }) {
  const client = useQueryClient();
  const [reason, setReason] = useState("");
  const url = `${endpoint}/${encodeURIComponent(organizer.email)}`;
  const { data, isPending, isError } = useQuery({
    queryKey: [...queryKey, organizer.email],
    queryFn: async () => (await eventApi.get<OrganizerDetails>(url)).data,
  });
  const change = useMutation({
    mutationFn: (status: "active" | "revoked") => eventApi.patch(url, { status, reason: reason.trim() }),
    onSuccess: async (_, status) => {
      setReason("");
      await client.invalidateQueries({ queryKey });
      toast.success(status === "active" ? "Acceso activado." : "Acceso revocado.");
    },
    onError: error => toast.error(errorMessage(error)),
  });
  const resend = useMutation({
    mutationFn: async () => (await eventApi.post<{ invitationSent: boolean }>(endpoint, {
      email: organizer.email, name: organizer.name,
    })).data,
    onSuccess: data => data.invitationSent ? toast.success("Invitación enviada.") : toast.error("No se pudo enviar el correo."),
    onError: error => toast.error(errorMessage(error)),
  });

  if (isPending) return <p role="status">Cargando organizador…</p>;
  if (isError) return <p role="alert">No se pudo cargar el detalle del organizador.</p>;

  return (
    <section aria-label={`Acceso de ${organizer.name}`} className="space-y-6 rounded-2xl border border-white/15 bg-neutral-900 p-5">
      <div>
        <h2 className="text-xl font-semibold">{organizer.name}</h2>
        <p className="text-sm text-neutral-300">{organizer.email} · {statusLabel[organizer.status]}</p>
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold">Eventos publicados próximos o en curso</h3>
        {data.events.length === 0 && <p className="text-sm text-neutral-300">No hay eventos publicados próximos o en curso.</p>}
        {data.events.length > 0 && (
          <p className="text-sm text-neutral-300">
            {data.events.length} eventos · {data.events.reduce((total, event) => total + event.sold, 0)} entradas vendidas · {data.events.filter(event => !event.accessStaff).length} sin personal de acceso confirmado
          </p>
        )}
        <ul className="space-y-2">
          {data.events.map(event => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 p-3 text-sm">
              <div>
                <p className="font-medium">{event.title}</p>
                <p className="text-neutral-300">{dateFormat.format(new Date(event.eventDate))} · {event.sold} entradas vendidas · {event.accessStaff} personas confirmadas</p>
              </div>
              <Link className="text-[var(--brand-accent)] underline" href={`/access?eventId=${encodeURIComponent(event.id)}`}>Gestionar acceso</Link>
            </li>
          ))}
        </ul>
      </div>

      {organizer.status !== "revoked" && (
        <form className="space-y-2" onSubmit={event => {
          event.preventDefault();
          if (reason.trim()) change.mutate("revoked");
        }}>
          <label htmlFor="revocation-reason" className="block font-medium">Motivo interno de revocación</label>
          <Input id="revocation-reason" required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} />
          <p className="text-sm text-neutral-300">Revocar conserva los eventos publicados, las entradas y el historial de ventas.</p>
          <Button type="submit" variant="destructive" disabled={!reason.trim() || change.isPending}>Revocar acceso</Button>
        </form>
      )}
      {organizer.status !== "active" && organizer.verified && (
        <Button type="button" className="brand-button" disabled={change.isPending} onClick={() => change.mutate("active")}>
          {organizer.status === "revoked" ? "Reactivar acceso" : "Activar acceso"}
        </Button>
      )}
      {organizer.status === "pending" && !organizer.verified && (
        <div className="space-y-2">
          <p className="text-sm text-neutral-300">La persona debe completar el registro y verificar su correo antes de activar el acceso.</p>
          <Button type="button" variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>Reenviar invitación</Button>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold">Historial de acceso</h3>
        {data.history.length === 0 && <p className="text-sm text-neutral-300">Todavía no hay cambios registrados.</p>}
        <ul className="space-y-2 text-sm text-neutral-300">
          {data.history.map(entry => (
            <li key={entry.id}>
              <p>{historyDateFormat.format(new Date(entry.createdAt))} · {statusLabel[entry.status]} · {entry.actor}</p>
              {entry.reason && <p className="break-words">{entry.reason}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function OrganizersAdminPage() {
  const administrative = useAuthStore(state => state.user?.role === "admin");
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [selected, setSelected] = useState("");
  const { data = [], isPending, isError } = useQuery({
    queryKey,
    queryFn: async () => (await eventApi.get<Organizer[]>(endpoint)).data,
    enabled: administrative,
  });
  const create = useMutation({
    mutationFn: async () => (await eventApi.post<Organizer & { invitationSent: boolean }>(endpoint, { email, name })).data,
    onSuccess: async organizer => {
      setEmail("");
      setName("");
      setSelected(organizer.email);
      await client.invalidateQueries({ queryKey });
      if (organizer.status === "active") toast.success("Acceso de organizador activado.");
      else if (organizer.invitationSent) toast.success("Invitación enviada.");
      else toast.error("Se guardó la invitación pendiente, pero no se pudo enviar el correo.");
    },
    onError: error => toast.error(errorMessage(error)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate();
  }

  if (!administrative) return <p className="pt-12 md:pt-0">Esta sección requiere acceso de administrador.</p>;
  const organizer = data.find(item => item.email === selected);
  return (
    <div className="space-y-6 px-2 pt-12 md:pt-0">
      <header>
        <h1 className="text-2xl font-bold">Organizadores</h1>
        <p className="mt-2 text-sm text-neutral-300">Invita organizadores y administra quién puede publicar y gestionar eventos.</p>
      </header>
      <form onSubmit={submit} className="grid items-end gap-3 rounded-2xl border border-white/15 bg-neutral-900 p-5 sm:grid-cols-[1fr_1fr_auto]">
        <label className="space-y-1 text-sm">
          <span>Nombre</span>
          <Input required maxLength={120} autoComplete="off" value={name} onChange={event => setName(event.target.value)} />
        </label>
        <label className="space-y-1 text-sm">
          <span>Correo</span>
          <Input required type="email" autoComplete="off" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <Button type="submit" className="brand-button" disabled={create.isPending || !name.trim()}>Dar acceso</Button>
      </form>

      {isPending && <p role="status">Cargando organizadores…</p>}
      {isError && <p role="alert">No se pudo cargar la lista de organizadores.</p>}
      {!isPending && !isError && data.length === 0 && <p className="text-sm text-neutral-300">Todavía no hay organizadores.</p>}
      {data.length > 0 && (
        <ul className="divide-y divide-white/10 rounded-2xl border border-white/15">
          {data.map(item => (
            <li key={item.email}>
              <button type="button" aria-expanded={item.email === selected} onClick={() => setSelected(item.email === selected ? "" : item.email)} className="flex w-full flex-wrap items-center justify-between gap-2 p-4 text-left hover:bg-white/5">
                <span className="min-w-0 break-words">
                  <span className="block font-semibold">{item.name}</span>
                  <span className="block text-sm text-neutral-300">{item.email}</span>
                </span>
                <span className="text-sm text-neutral-300">{statusLabel[item.status]}{item.updatedAt && ` · ${dateFormat.format(new Date(item.updatedAt))}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {organizer && <OrganizerPanel key={organizer.email} organizer={organizer} />}
    </div>
  );
}
