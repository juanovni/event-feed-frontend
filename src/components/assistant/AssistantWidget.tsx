"use client";

import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, Minus, RotateCcw, Sparkles, X } from "lucide-react";
import { trackCatalogEvent } from "@/components/analytics/clarity-consent";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogPortal, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AssistantChat, assistantEnabled, useAssistantConversation } from "./AssistantChat";

const desktopQuery = "(min-width: 64rem)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function AssistantWidget() {
  const path = usePathname();
  const conversation = useAssistantConversation();
  if (!assistantEnabled || (path !== "/" && path !== "/explorar")) return null;
  return <AssistantWindow key={path} explore={path === "/explorar"} conversation={conversation} />;
}

function AssistantWindow({ explore, conversation }: { explore: boolean; conversation: ReturnType<typeof useAssistantConversation> }) {
  const desktop = useSyncExternalStore(subscribe, () => window.matchMedia(desktopQuery).matches, () => false);
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const position = explore ? "lg:left-[calc(16rem+1rem)] lg:right-auto" : "lg:right-5 lg:left-auto";
  return (
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (value) trackCatalogEvent("assistant_opened"); }} modal={!desktop}>
      <DialogTrigger asChild>
        <Button type="button" aria-label="Abrir asistente de TheNextTicket" aria-expanded={open} className={`brand-button brand-button-motion fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 h-12 gap-2 rounded-full px-4 shadow-lg lg:bottom-5 ${position} ${open ? "invisible pointer-events-none" : ""}`}>
          <MessageCircle className="size-5" aria-hidden="true" /><span>Asistente</span>
        </Button>
      </DialogTrigger>
      {desktop && (
        <DialogPortal>
          <div
            aria-hidden="true"
            className="modal-backdrop pointer-events-none fixed inset-0 z-50 animate-in fade-in-0 duration-200 motion-reduce:animate-none"
          />
        </DialogPortal>
      )}
      <DialogContent showCloseButton={false} onInteractOutside={event => { if (desktop) event.preventDefault(); }}
        className={`social-theme top-auto bottom-0 left-0 flex h-[min(38rem,88dvh)] max-h-[calc(100dvh-env(safe-area-inset-top))] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-2xl rounded-b-none border-neutral-700 bg-black p-0 text-white shadow-2xl sm:max-w-none lg:bottom-5 lg:h-[min(38rem,calc(100dvh-3rem))] lg:w-[min(24rem,calc(100vw-17rem))] lg:rounded-2xl ${position}`}>
        <header className="flex shrink-0 items-center gap-3 border-b border-neutral-800 bg-neutral-950 px-4 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-[#090909]"><Sparkles className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-sm leading-tight text-white">TheNextTicket Assistant</DialogTitle>
            <DialogDescription className="mt-1 text-xs">Eventos y compras</DialogDescription>
          </div>
          <div className="flex items-center gap-0.5">
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Reiniciar conversación" onClick={() => conversation.messages.length ? setConfirmReset(true) : conversation.reset()}><RotateCcw aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Minimizar asistente" onClick={() => setOpen(false)}><Minus aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar asistente" onClick={() => setOpen(false)}><X aria-hidden="true" /></Button>
          </div>
        </header>
        {confirmReset && <div className="shrink-0 space-y-2 border-b border-neutral-800 p-3 text-sm"><p>¿Iniciar una nueva conversación?</p><div className="flex gap-2"><Button type="button" size="sm" className="brand-button brand-button-motion" onClick={() => { conversation.reset(); setConfirmReset(false); }}>Reiniciar</Button><Button type="button" size="sm" variant="outline" onClick={() => setConfirmReset(false)}>Cancelar</Button></div></div>}
        <AssistantChat conversation={conversation} onNavigate={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
