'use client';

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { trackCatalogEvent } from "@/components/analytics/clarity-consent";
import { Event } from "@/interfaces";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ImageUpIcon,
  LoaderCircle,
  Users,
} from "lucide-react";
import {
  AvatarProfile,
  EventInformation,
  FollowerButton,
  InterestedButton,
  GalleryPopup,
  PaymentModal,
  UploadGalleryImageDialog,
  PublisherEventStats,
  ShareEventButton
} from "@/components";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEventImages, useRequireAuth, useToggleAttend } from "@/hooks";
import { getTotalPrice } from "@/utils";
import { useAuthStore } from '@/store';
import { EventMediaBlock } from "../event-detail/EventMediaBlock";
import SuccessModal from "../components/processing-modal/SuccessModal";

interface Props {
  event: Event;
  distanceKm?: number;
  variant?: "default" | "preview";
}

const ATTENDANCE_PROCESSING_DELAY_MS = 2000;

export const EventGridItem = ({ event, distanceKm, variant = "default" }: Props) => {
  const { user } = useAuthStore();
  const { requireAuth } = useRequireAuth();
  const { mutateAsync: attendEvent } = useToggleAttend();
  const [assist, setAssist] = useState(event.hasPaid || event.isAttending);
  const [success, setSuccess] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [openUpload, setOpenUpload] = useState(false);
  const [isSubmittingAttendance, setIsSubmittingAttendance] = useState(false);
  const { data: galleryImages } = useEventImages(event.id);
  const totalCost = getTotalPrice(event);

  const isPreview = variant === "preview";
  const isEventOwner = user?.id === event.user.id;
  const canUploadPhoto = isEventOwner && (user?.role === "publisher" || user?.role === "admin");
  const isConfirmed = event.hasPaid || assist;
  const isPastEvent = new Date(event.eventDate).getTime() < Date.now();

  const handlePaymentSuccess = () => {
    setAssist(true);
  }

  const handleAttendance = () => {
    requireAuth(
      async () => {
        if (totalCost > 0) {
          setShowPaymentModal(true);
          return;
        }

        try {
          setIsSubmittingAttendance(true);
          const response = await attendEvent(event.id);

          if (response?.attending) {
            setAssist(true);
            setSuccess(true);
          }
        } catch (error) {
          console.error("Error al confirmar asistencia", error);
        } finally {
          setIsSubmittingAttendance(false);
        }
      },
      {
        event,
        action: "JOIN",
      }
    );
  };

  const secondaryActions = (
    <div className="flex items-center justify-center gap-2">
      <div className={`grid w-full gap-3 ${isPreview ? "grid-cols-1" : canUploadPhoto ? "max-w-md grid-cols-2" : "max-w-md grid-cols-1"}`}>
        <InterestedButton event={event} className={isPreview ? "h-12 w-full" : undefined} />
        {canUploadPhoto && (
          <Button
            variant="outline"
            className="h-11 rounded-full border-black/10 bg-white hover:bg-muted"
            onClick={() => setOpenUpload(true)}
          >
            <ImageUpIcon className="h-4 w-4" />
            Subir foto
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className={isPreview
        ? "relative overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950"
        : "bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow duration-300"}>

        {!isPreview && (
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AvatarProfile
                userId={event.user.id}
                name={event.user.name}
                username={event.user.username}
                image={event.user.avatar}
                timestamp={event.timestamp}
                className='h-10 md:h-12 w-10 md:w-12'
              />
            </div>

            <div className="flex items-center">
              {!isEventOwner && <FollowerButton event={event} />}
              <ShareEventButton event={event} />
            </div>

          </div>
        )}

        {/* Media */}
        <EventMediaBlock
          event={event}
          galleryImages={galleryImages || []}
          objectFit={isPreview ? "cover" : "contain"}
          variant={variant}
          className={isPreview ? "overflow-hidden bg-black" : "rounded-sm border bg-black"}
        />


        {isPreview && (
          <InterestedButton event={event} iconOnly className="absolute top-3 right-3" />
        )}

        {/* Informations */}
        <EventInformation
          event={event}
          distanceKm={distanceKm}
          titleAction={isPreview ? <ShareEventButton event={event} /> : undefined}
        />

        {/* Publisher Stats */}
        {!isPreview && isEventOwner && (
          <PublisherEventStats event={event} totalPhotos={galleryImages?.length || 0} />
        )}

        {/* Actions */}
        <div className={`px-4 py-3 border-t border-gray-100 ${isPreview ? "space-y-4" : ""}`}>
          {!isPreview && secondaryActions}
          {isPreview && event.slug && (
            <Button asChild size="lg" className="brand-button brand-button-motion h-12 w-full rounded-full">
              <Link href={`/p/${encodeURIComponent(event.slug)}`} onClick={() => trackCatalogEvent("catalog_event_opened")}>
                Ir al evento <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          )}
          {!isPreview && !isEventOwner && (
            <Button
              size="lg"
              className={`mt-4 h-12 w-full rounded-full bg-foreground text-background hover:bg-foreground/90 ${totalCost > 0 ? "brand-button-motion" : ""}`}
              onClick={handleAttendance}
              disabled={isConfirmed || isPastEvent || isSubmittingAttendance}
            >
              {isSubmittingAttendance ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Confirmando...
                </>
              ) : isConfirmed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Asistencia confirmada
                </>
              ) : totalCost > 0 ? (
                <>
                  <CreditCard className="h-4 w-4" />
                  Comprar entrada
                </>
              ) : (
                <>
                  <Users className="h-4 w-4" />
                  Confirmar asistencia
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <PaymentModal
        event={event}
        open={showPaymentModal}
        onOpenChange={setShowPaymentModal}
        onSuccess={handlePaymentSuccess}
      />

      {canUploadPhoto && (
        <UploadGalleryImageDialog
          open={openUpload}
          onOpenChange={setOpenUpload}
          eventId={event.id}
        />
      )}

      {success  && <SuccessModal onClose={() => setSuccess(false)} />}

    </>
  )
}
