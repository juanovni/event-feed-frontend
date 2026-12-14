"use client";

import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Reversal = { id: string; reason: string; createdAt: string };

export function AdmissionReversalDialog({ eventPath, scan, onClose, onConfirmed }: {
  eventPath: string;
  scan: { id: string; createdAt: string };
  onClose: () => void;
  onConfirmed: () => void;
}) {
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Reversal>();
  const inFlight = useRef(false);
  const endpoint = `${eventPath}/history/${encodeURIComponent(scan.id)}/reversal`;

  async function confirm(method: "post" | "get") {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setError("");
    try {
      const { data } = method === "post"
        ? await eventApi.post<Reversal>(endpoint, { reason: reason.trim() }, { timeout: 8000 })
        : await eventApi.get<Reversal>(endpoint, { timeout: 8000 });
      setReceipt(data);
      setUncertain(false);
      onConfirmed();
    } catch (cause) {
      const status = isAxiosError<{ message?: string }>(cause) ? cause.response?.status : undefined;
      if (status && status < 500) {
        if (method === "get" && status === 404) setUncertain(true);
        setError(isAxiosError<{ message?: string }>(cause) ? cause.response?.data?.message ?? "No se pudo completar la solicitud." : "No se pudo completar la solicitud.");
      } else {
        setUncertain(true);
      }
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !inFlight.current) onClose(); }}>
    <DialogContent className="brand-scrollbar max-h-[calc(100dvh-2rem)] overflow-y-auto" showCloseButton={false}
      onEscapeKeyDown={event => { if (inFlight.current) event.preventDefault(); }}
      onPointerDownOutside={event => { if (inFlight.current) event.preventDefault(); }}>
      <DialogTitle>Revertir canje</DialogTitle>
      <DialogDescription>
        Canje del {new Date(scan.createdAt).toLocaleString("es-EC")}. La reversión conserva el historial y vuelve a habilitar el pase si cumple las reglas de ingreso.
      </DialogDescription>
      {receipt ? <div role="status" className="space-y-1">
        <p className="font-semibold">Reversión confirmada.</p>
        <p className="break-words text-sm">{receipt.reason}</p>
        <time className="text-sm text-muted-foreground" dateTime={receipt.createdAt}>{new Date(receipt.createdAt).toLocaleString("es-EC")}</time>
      </div> : <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (reason.trim()) void confirm("post"); }}>
        <label className="block space-y-1 text-sm"><span>Motivo de la reversión</span>
          <textarea className="block min-h-24 w-full rounded-md border border-input bg-background p-3 focus-visible:outline-2 focus-visible:outline-ring"
            required maxLength={500} value={reason} readOnly={sending || uncertain} onChange={event => setReason(event.target.value)} />
        </label>
        <div role="status" className="text-sm">
          {sending ? "Consultando el resultado…" : uncertain ? "Reversión sin confirmar. Consulta el resultado o reintenta la reversión de este canje." : ""}
        </div>
        {error && <p role="alert" className="text-sm">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="brand-button min-h-11" disabled={sending || !reason.trim()}>
            {uncertain ? "Reintentar reversión" : "Confirmar reversión"}
          </Button>
          {uncertain && <Button type="button" variant="outline" className="min-h-11" disabled={sending}
            onClick={() => void confirm("get")}>Consultar reversión</Button>}
        </div>
      </form>}
      <DialogClose asChild><Button type="button" variant="outline" className="min-h-11 justify-self-start" disabled={sending}>
        {receipt || uncertain ? "Cerrar" : "Cancelar"}
      </Button></DialogClose>
    </DialogContent>
  </Dialog>;
}
