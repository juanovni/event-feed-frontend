"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, Grid2X2, LockKeyhole, Share2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { eventApi } from "@/api/event.api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAuthStore } from "@/store";
import { attendanceCardSizes, createAttendanceCard, type AttendanceCardFormat, type SocialCardEvent } from "@/utils/attendance-share-card";

const formats = [
  { id: "story", label: "Historia", ratio: "9:16", platforms: "Instagram, WhatsApp", icon: Smartphone },
  { id: "post", label: "Publicación", ratio: "4:5", platforms: "Instagram, Facebook", icon: Grid2X2 },
] as const;

const outline = "min-h-11 rounded-full border-neutral-700 bg-neutral-950 text-white hover:bg-neutral-800 hover:text-white";

export function AttendanceShareComposer({ eventId, intro }: { eventId: string; intro?: ReactNode }) {
  const userId = useAuthStore(state => state.user?.id);
  const { data, isError, refetch } = useQuery({
    queryKey: ["attendance-share", userId, eventId],
    queryFn: async ({ signal }) => {
      const { data } = await eventApi.post<{ code: string; event: SocialCardEvent }>(
        `/events/${encodeURIComponent(eventId)}/social-share`, undefined, { signal },
      );
      const url = new URL(`/p/${encodeURIComponent(data.event.slug)}`, window.location.origin);
      url.searchParams.set("share", data.code);
      return { ...data, url: url.href };
    },
    enabled: Boolean(userId),
    retry: false,
  });
  const [format, setFormat] = useState<AttendanceCardFormat>("story");
  const [caption, setCaption] = useState<string>();
  const [exported, setExported] = useState<{ event: SocialCardEvent; format: AttendanceCardFormat; blob: Blob; url: string }>();
  const [failedFormat, setFailedFormat] = useState<AttendanceCardFormat>();
  const captionId = useId();
  const defaultCaption = data ? `¡Ya tengo mi ticket para ${data.event.title}! ¿Quién se apunta? #thenextticket` : "";
  const message = caption ?? defaultCaption;
  const shareText = [message.trim(), data?.url].filter(Boolean).join("\n");
  const image = exported?.format === format && exported.event === data?.event ? exported : undefined;

  useEffect(() => {
    if (!data) return;
    let active = true;
    let url: string | undefined;
    createAttendanceCard(data.event, format).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setFailedFormat(undefined);
      setExported({ event: data.event, format, blob, url });
    }).catch(() => {
      if (active) setFailedFormat(format);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, format]);

  const copyText = async (text: string, feedback: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(feedback);
    } catch {
      toast.error("No se pudo copiar.");
    }
  };
  const copyMessage = () => copyText(shareText, "Mensaje y enlace copiados.");

  const share = async () => {
    if (!data) return;
    if (navigator.share) {
      const file = image ? new File([image.blob], `${data.event.slug}-${format}.png`, { type: "image/png" }) : undefined;
      const files = file && navigator.canShare?.({ files: [file] }) ? [file] : undefined;
      try {
        await navigator.share({ title: data.event.title, text: message.trim(), url: data.url, ...(files ? { files } : {}) });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyMessage();
  };

  return (
    <div className="grid items-start gap-7 md:grid-cols-2 lg:gap-12">
      <div className="min-w-0 space-y-5">
        {intro}
        <div role="group" aria-label="Formato de imagen" className="grid grid-cols-2 gap-2">
          {formats.map(({ id, label, ratio, platforms, icon: Icon }) => (
            <Button key={id} type="button" variant="outline" aria-pressed={format === id}
              onClick={() => {
                if (format === id) return;
                setExported(undefined);
                setFailedFormat(undefined);
                setFormat(id);
              }}
              className={`${outline} h-auto justify-start gap-2 whitespace-normal px-2 py-2 text-left sm:px-3 ${format === id ? "border-[var(--brand-accent)] text-[var(--brand-accent)] hover:text-[var(--brand-accent)]" : ""}`}>
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0"><span className="block">{label}</span><span className="block text-xs font-normal text-neutral-400">{ratio} · {platforms}</span></span>
              {format === id && <Check className="ml-auto size-4 shrink-0" aria-hidden="true" />}
            </Button>
          ))}
        </div>
        <div className="space-y-2">
          <label htmlFor={captionId} className="text-sm font-medium text-neutral-300">Tu mensaje</label>
          <Textarea id={captionId} value={message} onChange={event => setCaption(event.target.value)}
            maxLength={500} rows={3} className="mt-2 border-neutral-700 bg-neutral-900 text-white" />
        </div>
        <div className="space-y-2">
          {image ? (
            <Button asChild className="brand-button flex min-h-12 w-full justify-center rounded-full font-bold">
              <a href={image.url} download={`${data?.event.slug ?? "mi-entrada"}-${format}.png`}>
                <Download className="size-4" aria-hidden="true" /> <span>Descargar mi imagen</span>
              </a>
            </Button>
          ) : (
            <Button type="button" className="brand-button flex min-h-12 w-full justify-center rounded-full font-bold" disabled>
              <Download className="size-4" aria-hidden="true" /> <span>Descargar mi imagen</span>
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className={`${outline} whitespace-normal`} disabled={!data} onClick={() => void share()}>
              <Share2 className="size-4" aria-hidden="true" /> Compartir
            </Button>
            <Button type="button" variant="outline" className={`${outline} whitespace-normal`} disabled={!data} onClick={() => void copyMessage()}>
              <Copy className="size-4" aria-hidden="true" /> Copiar mensaje
            </Button>
          </div>
        </div>
        <p className="flex items-center gap-2 text-xs text-neutral-400"><LockKeyhole className="size-3.5" aria-hidden="true" /> Sin código QR ni datos personales en la imagen.</p>
      </div>
      <section aria-label="Vista previa de la tarjeta" className="min-w-0 space-y-3">
        <div className="flex justify-between gap-2 text-xs text-neutral-400">
          <span>Tu imagen para compartir</span>
          <span>{attendanceCardSizes[format].width} × {attendanceCardSizes[format].height} px</span>
        </div>
        <div className="grid min-h-48 place-items-center rounded-xl border border-neutral-800 bg-neutral-900 p-4 [background-image:radial-gradient(#333_1px,transparent_1px)] [background-size:14px_14px] sm:p-6">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image.url} alt={`Tarjeta de asistencia para ${data?.event.title}`} className="max-h-[56dvh] w-auto max-w-full rounded-lg object-contain shadow-xl" />
          ) : isError ? (
            <div className="space-y-2 text-center">
              <p className="text-sm text-neutral-300">No pudimos cargar la tarjeta.</p>
              <Button type="button" variant="outline" className={outline} onClick={() => void refetch()}>Reintentar</Button>
            </div>
          ) : (
            <p className="text-sm text-neutral-300" role="status">
              {failedFormat === format ? "No pudimos generar la imagen. Puedes copiar el mensaje y el enlace." : "Preparando la vista previa…"}
            </p>
          )}
        </div>
        {data && (
          <div className="flex min-w-0 gap-2">
            <input aria-label="Enlace del evento" readOnly value={data.url} onFocus={event => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-neutral-700 bg-neutral-950 px-3 text-xs text-neutral-300" />
            <Button type="button" variant="outline" className={outline} onClick={() => void copyText(data.url, "Enlace copiado.")}>
              <Copy className="size-4" aria-hidden="true" /> Copiar enlace
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

export function AttendanceShareButton({ eventId, label = "Compartir mi plan" }: { eventId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" className="brand-button brand-button-motion min-h-12 w-full rounded-full font-bold" onClick={() => setOpen(true)}>
        <Share2 className="size-4" aria-hidden="true" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="social-theme max-h-[94dvh] overflow-y-auto rounded-2xl border border-neutral-700 bg-neutral-950 text-white shadow-xl sm:max-w-[min(64rem,calc(100%-2rem))]">
          <DialogHeader>
            <DialogTitle>Compartir mi asistencia</DialogTitle>
            <DialogDescription className="text-neutral-400">Elige el formato y personaliza tu mensaje.</DialogDescription>
          </DialogHeader>
          {open && <AttendanceShareComposer eventId={eventId} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
