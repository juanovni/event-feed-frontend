'use client';

import { isTableTicket } from "@/utils/table-ticket";
import { AssistantInline } from "@/components/assistant/AssistantInline";
import { getPublicTicketPrice, isTicketOnSale } from "@/utils/ticket-sale-price";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { useSavedEvents } from "@/hooks/event/useSavedEvents";
import { AttendanceShareButton } from "@/components/events/components/share-button/AttendanceShareButton";
import { eventApi } from "@/api/event.api";
import { readCheckoutDraft, updateCheckoutDraft } from "@/utils/checkout-draft";
import { takeEventIntent } from "@/utils/event-login";
import { formatEventPlace } from "@/utils/event-location";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  ImageUpIcon,
  LoaderCircle,
  MapPin,
  Users,
} from "lucide-react";
import {
  AvatarProfile,
  AvatarsFriendsWidget,
  EventAttendeesDialog,
  FollowerButton,
  InterestedButton,
  MapPreview,
  PaymentModal,
  PublisherEventStats,
  ShareEventButton,
  UploadGalleryImageDialog,
} from "@/components";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Event } from "@/interfaces";
import { useAuthStore, useEventAttendeesDialogStore } from "@/store";
import {
  currencyFormat,
  formatDate,
  formatTime,
  getAttendanceAccessPassId,
  getTotalPrice,
} from "@/utils";
import {
  useEventImages,
  useEventsByUser,
  useLocationSearch,
  useRequireAuth,
  useToggleAttend,
  useToggleInterest,
} from "@/hooks";
import ExpandableText from "@/components/ui/expandable-text/ExpandableText";
import { TableTicketDetails } from "@/components/events/TableTicketDetails";
import { EventMediaBlock } from "./EventMediaBlock";
import SuccessModal from "../components/processing-modal/SuccessModal";

interface Props {
  event: Event;
  archiveDateLabel?: string;
}

const ATTENDANCE_PROCESSING_DELAY_MS = 2000;

const getPriceLabel = (event: Event) => {
  if (!event.eventTicketTypes?.length) {
    return "Entrada gratuita";
  }

  const available = event.eventTicketTypes.filter(ticket => isTicketOnSale(ticket));
  if (event.pastEventArchive || new Date(event.eventDate).getTime() <= Date.now() || !available.length) return "Entradas no disponibles";
  if (available.length === 1) {
    return `${available[0].name} - $${currencyFormat(getPublicTicketPrice(available[0]))} ${event.currency === "USA" ? "USD" : event.currency} · IVA incluido`;
  }

  const cheapestTicket = Math.min(...available.map(getPublicTicketPrice));
  return `Tickets desde $${currencyFormat(cheapestTicket)} ${event.currency === "USA" ? "USD" : event.currency} · IVA incluido`;
};

function EventLocationSection({ event }: { event: Event }) {
  const { city, venue, address, location, lat, log } = event;
  const { suggestions, loading, searchLocations } = useLocationSearch();
  const confirmed = typeof lat === "number" && typeof log === "number"
    && Number.isFinite(lat) && Number.isFinite(log) && (lat !== 0 || log !== 0);
  const legacyLookup = !city && !venue && !confirmed;
  const place = formatEventPlace(event);

  useEffect(() => {
    if (legacyLookup && location) searchLocations(location);
  }, [legacyLookup, location, searchLocations]);

  const firstMatch = legacyLookup ? suggestions[0] : undefined;
  const latitude = confirmed ? String(lat) : firstMatch?.lat;
  const longitude = confirmed ? String(log) : firstMatch?.lon;
  const directionsUrl = latitude && longitude
    ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`
    : legacyLookup ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(location)}` : undefined;

  return (
    <Card className="border-black/8 bg-white/88 py-0 shadow-[0_25px_80px_-50px_rgba(15,23,42,0.45)] backdrop-blur-sm">
      <CardContent className="space-y-5 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">
              Ubicación
            </p>
            <h2 className="text-lg font-semibold text-foreground">Cómo llegar</h2>
          </div>

          {directionsUrl && (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-black/10 bg-white px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted sm:w-auto"
            >
              {confirmed ? "Ver cómo llegar" : "Ver mapa"}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="rounded-3xl border border-black/6 bg-muted/45 p-4">
          <div className="mb-4 flex min-w-0 items-start gap-3">
            <div className="rounded-full bg-white p-2 shadow-sm">
              <MapPin className="h-4 w-4 text-foreground" />
            </div>
            <div className="min-w-0">
              <p className="break-words font-medium text-foreground">{place}</p>
              {address && <p className="break-words text-sm text-muted-foreground">{address}</p>}
              {legacyLookup && loading && <p className="text-sm text-muted-foreground">Buscando la referencia del mapa…</p>}
            </div>
          </div>

          {latitude && longitude && (
            <div className="overflow-hidden rounded-2xl border border-black/6 bg-white p-2">
              <MapPreview latitude={latitude} longitude={longitude} locationName={firstMatch?.display_name ?? place} />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface OrganizerEventsSectionProps {
  organizerId: string;
  organizerName: string;
  currentEventId: string;
}

function OrganizerEventsSection({ organizerId, organizerName, currentEventId }: OrganizerEventsSectionProps) {
  const { data: events, isLoading } = useEventsByUser(organizerId);

  const otherEvents = events?.filter((e) => e.id !== currentEventId) ?? [];

  if (isLoading || otherEvents.length === 0) return null;

  return (
    <div className="space-y-6 border-t border-black/6 pt-8 sm:pt-10">
      <div className="flex items-baseline justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">
            Mismo anfitrión
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Más planes de {organizerName}
          </h2>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {otherEvents.slice(0, 3).map((e) => (
          <a
            key={e.id}
            href={`/p/${e.slug}`}
            className="group overflow-hidden rounded-[20px] border border-black/8 bg-white/90 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.25)] transition hover:shadow-[0_16px_45px_-12px_rgba(15,23,42,0.35)] hover:-translate-y-0.5"
          >
            {e.mediaType === "image" && e.mediaUrl && (
              <div className="overflow-hidden bg-muted">
                <Image
                  src={e.mediaUrl}
                  width={600}
                  height={340}
                  alt={e.title}
                  className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
            )}
            <div className="space-y-2 p-4">
              {e.category && (
                <Badge className="rounded-full border border-black/10 bg-muted px-2.5 py-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">
                  {e.category}
                </Badge>
              )}
              <p className="line-clamp-2 font-semibold leading-snug text-foreground group-hover:underline group-hover:underline-offset-2">
                {e.title}
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" />
                {formatDate(e.eventDate)}
              </div>
              {e.location && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" />
                  <span className="truncate">{e.location}</span>
                </div>
              )}
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

export function EventDetailPage({ event, archiveDateLabel }: Props) {
  const { user } = useAuthStore();
  const openAttendeesDialog = useEventAttendeesDialogStore((state) => state.openDialog);
  const { requireAuth } = useRequireAuth();
  const { mutateAsync: attendEvent } = useToggleAttend();
  const { mutate: toggleInterest } = useToggleInterest();
  const { setSaved } = useSavedEvents(false);
  const [assist, setAssist] = useState(event.hasPaid || event.isAttending);
  const [success, setSuccess] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [transferAttemptId, setTransferAttemptId] = useState<string>();

  useEffect(() => {
    if (!user || archiveDateLabel !== undefined) return;
    const attemptId = new URLSearchParams(window.location.search).get("transferencia");
    if (!attemptId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(attemptId)) return;
    setTransferAttemptId(attemptId);
    setShowPaymentModal(true);
  }, [user, archiveDateLabel, event.id]);

  const openCheckout = useCallback(() => {
    setShowPaymentModal(true);
    const url = new URL(window.location.href);
    url.searchParams.set("checkout", "1");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const changePaymentModal = (open: boolean) => {
    setShowPaymentModal(open);
    if (open) return;
    setTransferAttemptId(undefined);
    const url = new URL(window.location.href);
    url.searchParams.delete("checkout");
    url.searchParams.delete("transferencia");
    window.history.replaceState(window.history.state, "", url);
  };
  const [whatsappOrigin, setWhatsAppOrigin] = useState<{ eventId: string; token: string }>();
  const whatsappCheckoutToken = whatsappOrigin?.eventId === event.id ? whatsappOrigin.token : undefined;

  useEffect(() => {
    const url = new URL(window.location.href);
    const token = url.searchParams.get("wa");
    const incomingToken = token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
    if (incomingToken) updateCheckoutDraft(event.id, { whatsappToken: incomingToken });
    const restored = incomingToken ?? readCheckoutDraft(event.id)?.whatsappToken;
    setWhatsAppOrigin(restored ? { eventId: event.id, token: restored } : undefined);
    if (token !== null) {
      url.searchParams.delete("wa");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [event.id]);
  const [openUpload, setOpenUpload] = useState(false);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("share");
    if (!code || !/^[a-f0-9-]{36}$/i.test(code)) return;
    try {
      const key = "event-social-visitor";
      const visitorId = sessionStorage.getItem(key) ?? crypto.randomUUID();
      sessionStorage.setItem(key, visitorId);
      void eventApi.post(`/events/${encodeURIComponent(event.id)}/social-share/visit`, { code, visitorId }).catch(() => {});
    } catch {
      // Visiting the event remains available without browser storage.
    }
  }, [event.id]);
  const [isSubmittingAttendance, setIsSubmittingAttendance] = useState(false);
  const isArchive = archiveDateLabel !== undefined;
  const { data: galleryImages } = useEventImages(event.id, !isArchive);
  const totalCost = getTotalPrice(event);
  const isEventOwner = user?.id === event.user.id;
  const canUploadPhoto = isEventOwner && (user?.role === "publisher" || user?.role === "admin");
  const canViewAttendees = user?.role === "publisher";
  const isConfirmed = event.hasPaid || assist;
  const hasEntry = Boolean(user && (event.hasPaid || (totalCost === 0 && isConfirmed)));
  const isPastEvent = isArchive || event.pastEventArchive || new Date(event.eventDate).getTime() <= Date.now();
  const availableTickets = event.eventTicketTypes.filter(ticket => isTicketOnSale(ticket));
  const canPurchase = availableTickets.length > 0;
  const hasTicketTypes = event.eventTicketTypes.length > 0;
  const showMobilePurchase = totalCost > 0 && canPurchase && !isEventOwner && !isConfirmed && !isPastEvent;
  const ticketPrices = showMobilePurchase
    ? availableTickets.map(ticket => getPublicTicketPrice(ticket))
    : [];
  const mobilePurchasePrice = showMobilePurchase
    ? [...new Set([Math.min(...ticketPrices), Math.max(...ticketPrices)])]
      .map(price => `$${currencyFormat(price)}`)
      .join(" – ")
    : "";
  const priceLabel = getPriceLabel(event);
  const eventPlace = formatEventPlace(event);
  const accessUrl = totalCost > 0 ? "/tickets" : `/ticket/${getAttendanceAccessPassId(event.id)}`;
  const eventSummary = [
    event.description?.trim(),
    event.location ? `Ubicación: ${event.location}.` : null,
    event.category ? `Categoría: ${event.category}.` : null,
  ].filter(Boolean).join(" ");
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: eventSummary,
    startDate: new Date(event.eventDate).toISOString(),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: isPastEvent
      ? "https://schema.org/EventCompleted"
      : "https://schema.org/EventScheduled",
    image: event.mediaUrl ? [event.mediaUrl] : undefined,
    location: {
      "@type": "Place",
      name: event.location,
      address: event.location,
    },
    organizer: {
      "@type": "Person",
      name: event.user.name,
    },
  };

  const handlePaymentSuccess = () => {
    setAssist(true);
  };

  const loginForCheckout = () => {
    const redirect = window.location.pathname + window.location.search;
    requireAuth(undefined, {
      event, action: "JOIN", isPurchase: true, whatsappCheckoutToken, redirectTo: redirect,
    });
  };

  const handleAttendance = useCallback(() => {
    if (totalCost > 0) {
      openCheckout();
      return;
    }

    requireAuth(
      async () => {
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
        redirectTo: window.location.pathname + window.location.search,
      }
    );
  }, [attendEvent, event, openCheckout, requireAuth, totalCost]);

  useEffect(() => {
    if (isArchive || isEventOwner || isPastEvent) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") === "1" && !params.has("transferencia")) setShowPaymentModal(true);
  }, [event.id, isArchive, isEventOwner, isPastEvent]);

  useEffect(() => {
    if (!user || isArchive) return;
    const pending = takeEventIntent(event.id);
    if (!pending) return;
    const { intent } = pending;
    if (intent === "JOIN" && !isEventOwner && (!isConfirmed || pending.isPurchase) && !isPastEvent) {
      if (pending.whatsappCheckoutToken) {
        setWhatsAppOrigin({ eventId: event.id, token: pending.whatsappCheckoutToken });
      }
      if (pending.isPurchase) openCheckout();
      else handleAttendance();
    }
    if (intent === "INTEREST" && !event.isInterested && !isEventOwner) {
      toggleInterest(event.id, {
        onSuccess: () => toast.success("Evento marcado como interesante"),
        onError: () => toast.error("No se pudo marcar tu interés"),
      });
    }
    if (intent === "SAVE") {
      setSaved({ eventId: event.id, saved: true }, {
        onSuccess: () => toast.success("Evento guardado"),
      });
    }
  }, [user, isArchive, event.id, event.isInterested, isEventOwner, isConfirmed, isPastEvent, handleAttendance, openCheckout, toggleInterest, setSaved]);

  const handleOpenAttendees = () => {
    openAttendeesDialog({
      eventId: event.id,
      eventTitle: event.title,
    });
  };

  return (
    <>
      {!isArchive && <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />}

      <main className={`relative overflow-hidden ${showMobilePurchase ? "pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0" : ""}`}>
        <div className="absolute inset-x-0 top-0 h-72" />

        <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-3 sm:gap-8 sm:px-6 sm:py-4 lg:px-8">
          <header className="space-y-3">
            <h1 className="break-words text-2xl font-semibold tracking-tight text-foreground md:hidden">
              {event.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:gap-3 sm:text-sm">
              <span className="flex items-center gap-2 rounded-full border border-black/5 bg-white/70 px-3 py-1.5 shadow-sm">
                <CalendarDays className="h-4 w-4" />
                {archiveDateLabel ?? formatDate(event.eventDate)}
              </span>
              {!isArchive && (
                <span className="flex items-center gap-2 rounded-full border border-black/5 bg-white/70 px-3 py-1.5 shadow-sm">
                  <Clock3 className="h-4 w-4" />
                  {formatTime(event.eventDate)}
                </span>
              )}
              {event.category && (
                <span className="rounded-full border border-black/5 bg-white/70 px-3 py-1.5 shadow-sm">
                  {event.category}
                </span>
              )}
            </div>
            <div className="space-y-2 md:hidden">
              {eventPlace && (
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{eventPlace}</span>
                </p>
              )}
              {!isArchive && <p className="break-words text-sm font-semibold text-primary">{priceLabel}</p>}
            </div>
          </header>

          <EventMediaBlock
            event={event}
            galleryImages={galleryImages || []}
            showCategory={false}
            objectFit="contain"
            className="block overflow-hidden md:hidden"
          />

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,0.95fr)_minmax(420px,520px)]">
            <div className="order-2 min-w-0 space-y-5 sm:space-y-6 lg:order-1">

              <EventMediaBlock
                event={event}
                galleryImages={galleryImages || []}
                showCategory={false}
                objectFit="cover"
                className="hidden overflow-hidden rounded-xl border border-black/8 bg-white/85 shadow-[0_30px_90px_-45px_rgba(15,23,42,0.45)] backdrop-blur-sm md:block"
              />

              <div className="space-y-6">
                {!isArchive && (
                  <section aria-labelledby="event-community-title">
                    <Card className="border-black/8 bg-white/88 py-0 shadow-[0_25px_80px_-50px_rgba(15,23,42,0.45)] backdrop-blur-sm">
                      <CardContent className="space-y-5 p-4 sm:p-6">
                        <div className="space-y-1">
                          <p className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">
                            Comunidad
                          </p>
                          <h2 id="event-community-title" className="text-lg font-semibold text-foreground">
                            La gente detrás del plan
                          </h2>
                        </div>

                        {/* Organizer block */}
                        <div className="space-y-3 rounded-xl border border-black/6 bg-white p-4">
                          <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
                            Organiza
                          </p>
                          <div className="flex items-start justify-between gap-3">
                            <AvatarProfile
                              userId={event.user.id}
                              name={event.user.name}
                              username={event.user.username}
                              image={event.user.avatar}
                              className="h-12 w-12"
                            />
                            {!isEventOwner && <FollowerButton event={event} />}
                          </div>
                          <p className="text-[13px] leading-relaxed text-muted-foreground">
                            Sigue al anfitrión para estar al tanto de sus próximos planes.
                          </p>
                        </div>

                        {/* Social affinity block */}
                        <div className="space-y-3 rounded-xl border border-black/6 bg-white p-4">
                          <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
                            Ya confirmaron
                          </p>
                          <AvatarsFriendsWidget eventId={event.id} />
                        </div>

                        {/* Stats row */}
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="rounded-xl bg-muted px-4 py-3">
                            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Interesados</p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{event.interested}</p>
                          </div>
                          <div className="rounded-xl bg-muted px-4 py-3">
                            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Asistentes</p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{event.attendees}</p>
                            {canViewAttendees && isEventOwner && (
                              <Button
                                type="button"
                                variant="link"
                                className="mt-1 h-auto p-0 text-xs text-muted-foreground"
                                onClick={handleOpenAttendees}
                              >
                                Ver listado
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </section>
                )}

                {event.description?.trim() && (
                  <section aria-labelledby="event-details-title">
                    <Card className="border-black/8 bg-white/88 py-0 shadow-[0_25px_80px_-50px_rgba(15,23,42,0.45)] backdrop-blur-sm">
                      <CardContent className="space-y-6 p-4 sm:space-y-8 sm:p-6 lg:p-8">
                        <div className="space-y-4 border-b border-black/6 pb-6">
                          <div className="space-y-3">
                            <p className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">
                              Detalles
                            </p>
                            <h2 id="event-details-title" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                              Información del evento
                            </h2>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <h3 className="text-lg font-semibold text-foreground">Acerca del evento</h3>
                          <div className="max-w-3xl text-[15px] leading-7 text-muted-foreground">
                            <ExpandableText text={event.description} maxLines={1} />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </section>
                )}

              </div>
            </div>

            <aside className="order-1 min-w-0 space-y-4 sm:space-y-6 lg:order-2 lg:sticky lg:top-14">


              <Card className="overflow-hidden rounded-xl border border-black/8 bg-white/92 py-0 shadow-[0_25px_80px_-50px_rgba(15,23,42,0.45)] backdrop-blur-sm">
                <CardContent className="space-y-5 p-4 sm:space-y-6 sm:p-6">
                  <div className="space-y-4 border-b border-black/6 pb-6">
                    <div className="hidden space-y-3 md:block">
                      <p className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">
                        Evento en TheNextTicket
                      </p>
                      {event.category && <Badge variant="outline">{event.category}</Badge>}
                      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                        {event.title}
                      </h1>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-2">
                        <p className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground">
                          {isArchive ? "Historial" : "Inscripción"}
                        </p>
                        <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                          {isArchive ? "Evento pasado" : "Reserva tu lugar"}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">

                        {isArchive ? (
                          <Badge variant="secondary" className="rounded-full px-3 py-1">Finalizado</Badge>
                        ) : isConfirmed ? (
                          <Badge variant="default" className="rounded-full px-3 py-1">
                            Confirmado
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="rounded-full px-3 py-1">
                            Disponible
                          </Badge>
                        )}

                        <ShareEventButton event={event} />
                      </div>
                    </div>


                    <div className="hidden space-y-3 text-sm text-muted-foreground md:block">
                      <div className="flex items-start gap-3">
                        <CalendarDays className="mt-0.5 h-4 w-4 text-foreground" />
                        <div>
                          <p className="font-medium text-foreground">{archiveDateLabel ?? formatDate(event.eventDate)}</p>
                          {!isArchive && <p>{formatTime(event.eventDate)}</p>}
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <MapPin className="mt-0.5 h-4 w-4 text-foreground" />
                        <p>{eventPlace}</p>
                      </div>
                    </div>
                  </div>

                  {!isArchive && (
                    <>
                    <div className="rounded-3xl bg-muted/70 p-4">
                      <p className="text-xs font-medium uppercase tracking-[0.24em] text-muted-foreground">
                        Acceso
                      </p>
                      <p className="mt-2 hidden text-lg font-semibold text-foreground md:block">{priceLabel}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {isPastEvent
                          ? "Este evento ya finalizó. Puedes revisar sus detalles y la galería publicada."
                          : isConfirmed
                            ? "Tu confirmación ya está activa. Encontrarás el acceso y su QR dentro de Tickets."
                            : "Reserva tu lugar y mantén tu confirmación sincronizada con el resto de la experiencia."}
                      </p>

                      {event.eventTicketTypes?.length > 0 && (
                        <div className="mt-4 space-y-3 rounded-2xl border border-black/6 bg-white/80 p-4">
                          {event.eventTicketTypes.map((ticket) => (
                            <div className="space-y-1" key={ticket.id}>
                              <p className="break-words text-sm text-muted-foreground">
                                <span className="font-medium text-foreground">{ticket.name}</span>
                                {" · "}{getPublicTicketPrice(ticket) > 0 ? `$${currencyFormat(getPublicTicketPrice(ticket))}${isTableTicket(ticket) ? " por mesa" : ""}` : "Gratis"}{" · "}{isPastEvent || !isTicketOnSale(ticket) ? "No disponible" : `${ticket.quantity} disponibles`}
                                {ticket.validUntil ? ` · Venta hasta ${formatDate(new Date(ticket.validUntil))}` : ""}
                              </p>
                              <TableTicketDetails ticket={ticket} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {!showPaymentModal && !isPastEvent && event.slug && <AssistantInline key={event.slug} eventSlug={event.slug} />}

                    <div className="space-y-3">
                      {!isEventOwner && !hasEntry && (
                        <div className={showMobilePurchase ? "hidden md:block" : undefined}>
                          <Button
                            size="lg"
                            className={`h-12 w-full rounded-full bg-foreground text-background hover:bg-foreground/90 ${totalCost > 0 ? "brand-button-motion" : ""}`}
                            onClick={handleAttendance}
                            disabled={isConfirmed || isPastEvent || isSubmittingAttendance || (hasTicketTypes && !canPurchase)}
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
                        </div>
                      )}

                      {hasEntry && (
                        <section className="space-y-3 rounded-2xl border border-[#e5ff00]/30 bg-neutral-950 p-4 text-white">
                          <p className="flex items-center gap-2 font-semibold text-[var(--brand-accent)]">
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            ¡Ya tienes tu entrada!
                          </p>
                          <AttendanceShareButton key={event.id} eventId={event.id} label="Invitar a mis amigos" />
                          <Button asChild variant="outline" className="min-h-11 w-full rounded-full border-neutral-700 bg-transparent text-white hover:bg-neutral-800 hover:text-white">
                            <Link href={accessUrl}>Ver mis entradas</Link>
                          </Button>
                          {totalCost > 0 && !isPastEvent && canPurchase && (
                            <Button type="button" variant="outline" onClick={handleAttendance} className="min-h-11 w-full rounded-full border-neutral-700 bg-transparent text-white hover:bg-neutral-800 hover:text-white">
                              Comprar más entradas
                            </Button>
                          )}
                        </section>
                      )}

                      {isConfirmed && !hasEntry && (
                        <Button
                          asChild
                          variant="outline"
                          className="h-11 w-full rounded-full border-black/10 bg-white hover:bg-muted"
                        >
                          <Link href={accessUrl}>
                            {totalCost > 0 ? "Ver mis tickets" : "Ver mi QR de acceso"}
                          </Link>
                        </Button>
                      )}

                      <div className={`grid grid-cols-1 gap-3 ${canUploadPhoto ? "sm:grid-cols-2" : ""}`}>
                        <InterestedButton event={event} />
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

                    </>
                  )}

                  <div className="rounded-3xl border border-black/6 bg-white p-4 text-sm text-muted-foreground">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span>Estado del evento</span>
                      <span className="font-medium text-foreground">
                        {isPastEvent ? "Finalizado" : isConfirmed ? "Tu cupo está listo" : hasTicketTypes && !canPurchase ? "Entradas no disponibles" : "Inscripción abierta"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>Fotos en galería</span>
                      <span className="font-medium text-foreground">{galleryImages?.length || 0}</span>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {isEventOwner && (
                      <div className="overflow-hidden rounded-3xl border border-black/8 bg-white/88 shadow-[0_25px_80px_-50px_rgba(15,23,42,0.45)] backdrop-blur-sm">
                        <PublisherEventStats event={event} totalPhotos={galleryImages?.length || 0} />
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Location preview — sits at the top of the sidebar */}
              <div className="min-w-0">
                <EventLocationSection event={event} />
              </div>

            </aside>
          </div>

          {/* More from this organizer */}
          {!isArchive && <OrganizerEventsSection
            organizerId={event.user.id}
            organizerName={event.user.name}
            currentEventId={event.id}
          />}
        </div>
      </main>

      {showMobilePurchase && (
        <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-2 border-t border-neutral-800 bg-neutral-950 px-3 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg md:hidden">
          <div className="min-w-0 text-center text-white">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">Entradas</p>
            <p className="text-sm font-semibold tabular-nums">{mobilePurchasePrice}</p>
          </div>
          <Button type="button" size="lg" className="brand-button brand-button-motion h-12 w-full rounded-full px-2 text-sm" onClick={handleAttendance}>
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Comprar entradas
          </Button>
        </div>
      )}

      {!isArchive && <PaymentModal
        event={event}
        open={showPaymentModal}
        whatsappCheckoutToken={whatsappCheckoutToken}
        transferAttemptId={transferAttemptId}
        onRequireLogin={loginForCheckout}
        onOpenChange={changePaymentModal}
        onSuccess={handlePaymentSuccess}
      />}

      {canUploadPhoto && (
        <UploadGalleryImageDialog
          open={openUpload}
          onOpenChange={setOpenUpload}
          eventId={event.id}
        />
      )}

      {canViewAttendees && <EventAttendeesDialog />}
      {success && <SuccessModal onClose={() => setSuccess(false)} />}

    </>
  );
}
