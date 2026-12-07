'use client';

import { useState } from 'react';
import { Event } from '@/interfaces';
import {
  MoreVertical,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { FaFacebook, FaTwitter, FaWhatsapp } from "react-icons/fa";

import { Button } from '@/components/ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { toast } from 'sonner';

interface Props {
  event: Event;
}

export const ShareEventButton = ({ event }: Props) => {
  const [openSharePopover, setOpenSharePopover] = useState(false);

  const eventUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/p/${event.slug}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(eventUrl);
      toast('Enlace copiado al portapapeles');
      setOpenSharePopover(false);
    } catch (err) {
      console.error('Error al copiar enlace:', err);
      toast.error('Error al copiar el enlace');
    }
  };

  const handleShareWhatsApp = () => {
    const message = `¡Únete a ${event.title}!\n${eventUrl}`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    setOpenSharePopover(false);
  };

  const handleShareFacebook = () => {
    const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(eventUrl)}`;
    window.open(facebookUrl, '_blank', 'width=600,height=400');
    setOpenSharePopover(false);
  };

  const handleShareTwitter = () => {
    const twitterUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(eventUrl)}&text=${encodeURIComponent(`¡Únete a ${event.title}!`)}`;
    window.open(twitterUrl, '_blank', 'width=600,height=400');
    setOpenSharePopover(false);
  };

  const handleGoToPublication = () => {
    window.open(eventUrl, '_blank', 'noopener,noreferrer');
    setOpenSharePopover(false);
  };

  return (
    <Popover open={openSharePopover} onOpenChange={setOpenSharePopover}>
      <PopoverTrigger asChild>
        <Button variant="link" size="default" className="h-6 w-6" aria-label="Compartir evento">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 overflow-hidden rounded-xl border-neutral-700 bg-neutral-950 p-0 text-white shadow-xl" align="end">
        <div className="flex flex-col">
          <button
            type="button"
            onClick={handleGoToPublication}
            className="flex items-center gap-3 px-4 py-3 text-left text-sm font-bold text-white transition-colors hover:bg-neutral-900 hover:text-[#e5ff00] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5ff00]"
          >
            <ExternalLink className="h-5 w-5 shrink-0 text-[#e5ff00]" />
            Ir a la publicación
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex items-center gap-3 border-t border-neutral-800 px-4 py-3 text-left text-sm font-bold text-white transition-colors hover:bg-neutral-900 hover:text-[#e5ff00] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5ff00]"
          >
            <Copy className="h-5 w-5 shrink-0 text-[#e5ff00]" />
            Copiar enlace
          </button>
          <Button
            type="button"
            variant="outline"
            onClick={handleShareWhatsApp}
            className="h-auto justify-start gap-3 rounded-none border-0 border-t border-neutral-800 bg-transparent px-4 py-3 text-left text-white shadow-none has-[>svg]:px-4 hover:bg-neutral-900 hover:text-[#e5ff00] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5ff00] dark:border-neutral-800 dark:bg-transparent dark:hover:bg-neutral-900"
          >
            <FaWhatsapp className="size-5 text-[#e5ff00]" aria-hidden="true" />
            Compartir en WhatsApp
          </Button>
          <button
            type="button"
            onClick={handleShareFacebook}
            className="flex items-center gap-3 border-t border-neutral-800 px-4 py-3 text-left text-sm font-bold text-white transition-colors hover:bg-neutral-900 hover:text-[#e5ff00] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5ff00]"
          >
            <FaFacebook className="h-5 w-5 shrink-0 text-[#e5ff00]" />
            Compartir en Facebook
          </button>
          <button
            type="button"
            onClick={handleShareTwitter}
            className="flex items-center gap-3 border-t border-neutral-800 px-4 py-3 text-left text-sm font-bold text-white transition-colors hover:bg-neutral-900 hover:text-[#e5ff00] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#e5ff00]"
          >
            <FaTwitter className="h-5 w-5 shrink-0 text-[#e5ff00]" />
            Compartir en Twitter
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
