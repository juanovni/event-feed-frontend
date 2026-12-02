'use client';

import Image from "next/image";
import { useEffect, useState } from "react";
import { Event, User } from "@/interfaces";
import { GalleryPopup } from "@/components/ui/gallery/GalleryPopup";
import { Badge } from "@/components/ui/badge";

interface GalleryImage {
  id: number;
  url: string;
  user: User;
}

interface EventMediaBlockProps {
  event: Event;
  galleryImages: GalleryImage[];
  className?: string;
  objectFit?: "cover" | "contain";
  variant?: "default" | "preview";
  showCategory?: boolean;
}

export function EventMediaBlock({ event, galleryImages, className, objectFit = "contain", variant = "default", showCategory = true }: EventMediaBlockProps) {
  const isPreview = variant === "preview";
  const previewSize = "aspect-[4/3] max-h-72";
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [event.mediaUrl]);

  return (
    <div className={className}>
      <div className="relative">
        {event.mediaType === "image" ? (
          <>
            <Image
              src={imageFailed ? "/images/event1.jpg" : event.mediaUrl}
              unoptimized
              onError={() => setImageFailed(true)}
              width={1400}
              height={1400}
              alt={event.title}
              priority
              className={`w-full ${isPreview ? previewSize : "aspect-[4/5] md:aspect-[4/7] max-h-[80vh] md:max-h-[74vh]"} ${objectFit === "cover" ? "object-cover" : "object-contain"} transition-transform duration-300 hover:scale-105 cursor-pointer`}
            />
            {event.gallery && <GalleryPopup images={galleryImages} />}
          </>
        ) : (
          <video
            src={event.mediaUrl}
            controls
            className={`w-full ${isPreview ? previewSize : "aspect-[4/5] sm:h-[clamp(240px,58vh,720px)]"} transition-transform duration-300 hover:scale-105 cursor-pointer ${objectFit === "cover" ? "object-cover" : "object-contain"} object-center rounded-xl`}
            poster="https://images.pexels.com/photos/1181676/pexels-photo-1181676.jpeg?auto=compress&cs=tinysrgb&w=800"
          />
        )}
        {showCategory && !isPreview && <Badge variant="secondary" className="absolute right-3 top-3">{event.category}</Badge>}
      </div>
    </div>
  );
}