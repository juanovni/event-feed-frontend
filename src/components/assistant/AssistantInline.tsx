"use client";

import { useId, useState } from "react";
import { ChevronDown, CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AssistantChat, assistantEnabled, useAssistantConversation } from "./AssistantChat";

export function AssistantInline({ eventSlug, checkout = false, className = "" }: { eventSlug?: string; checkout?: boolean; className?: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const conversation = useAssistantConversation(eventSlug);
  if (!assistantEnabled) return null;
  return (
    <section className={`min-w-0 ${className}`} data-clarity-mask="true">
      <Button type="button" variant="outline" aria-expanded={expanded} aria-controls={id} className="h-auto w-full justify-between whitespace-normal rounded-lg border-neutral-700 py-2 text-left" onClick={() => setExpanded(value => !value)}>
        <span className="flex items-center gap-2"><CircleHelp aria-hidden="true" /> {checkout ? "¿Necesitas ayuda con tu compra?" : eventSlug ? "¿Necesitas ayuda con este evento?" : "¿Necesitas ayuda?"}</span><ChevronDown className={expanded ? "rotate-180" : ""} aria-hidden="true" />
      </Button>
      {expanded && <div id={id} className="mt-2 flex h-[24rem] max-h-[65dvh] flex-col overflow-hidden rounded-xl border border-neutral-800 bg-black">
        <AssistantChat conversation={conversation} eventSlug={eventSlug} checkout={checkout} generalHelp={!eventSlug} onNavigate={() => setExpanded(false)} />
      </div>}
    </section>
  );
}
