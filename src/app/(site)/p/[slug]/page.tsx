import type { Metadata } from "next";
import { EventDetailPage } from "@/components";
import type { Event } from "@/interfaces";
import pastEvents from "@/data/past-events.json";
import { getEventBySlug } from "@/actions";
import { EventPageContent } from "./EventPageContent";

interface Props {
  params: Promise<{ slug: string }>;
}

const SITE_NAME = "TheNextTicket";
const DEFAULT_TITLE = "Evento no encontrado";
const DEFAULT_DESCRIPTION = "El evento que buscas no existe o ya no está disponible en TheNextTicket.";

const buildEventDescription = (event: Awaited<ReturnType<typeof getEventBySlug>>) => {
  const pieces = [
    event.description?.trim(),
    event.category ? `Categoría: ${event.category}.` : null,
    event.location ? `Lugar: ${event.location}.` : null,
    `Organiza: ${event.user.name}.`,
  ].filter(Boolean);

  return pieces.join(" ").slice(0, 160);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;

  const pastEvent = pastEvents.find(event => event.slug === slug);
  if (pastEvent) {
    return { title: pastEvent.title, description: `Evento pasado en ${pastEvent.city}, ${pastEvent.date}.` };
  }

  try {
    const event = await getEventBySlug(slug);
    const description = buildEventDescription(event);
    const keywords = [
      event.title,
      event.category,
      event.location,
      event.user.name,
      "eventos",
      "planes",
      "TheNextTicket",
    ].filter(Boolean) as string[];

    return {
      title: event.title,
      description,
      keywords,
      category: event.category,
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-image-preview": "large",
          "max-snippet": -1,
          "max-video-preview": -1,
        },
      },
      openGraph: {
        title: `${event.title} | ${SITE_NAME}`,
        description,
        siteName: SITE_NAME,
        images: event.mediaUrl ? [{ url: event.mediaUrl, alt: event.title }] : [],
        type: "article",
        locale: "es_CO",
      },
      twitter: {
        card: "summary_large_image",
        title: `${event.title} | ${SITE_NAME}`,
        description,
        images: event.mediaUrl ? [event.mediaUrl] : [],
      },
    };
  } catch {
    return {
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      robots: {
        index: false,
        follow: false,
      },
    };
  }
}

export default async function EventPageBySlug({ params }: Props) {
  const { slug } = await params;
  const pastEvent = pastEvents.find(event => event.slug === slug);

  if (pastEvent) {
    const eventDate = new Date(pastEvent.eventDate);
    const event: Event = {
      id: `archive-${slug}`,
      slug,
      title: pastEvent.title,
      description: pastEvent.description,
      mediaUrl: `/images/past-events/${pastEvent.image}.jpg`,
      mediaType: "image",
      city: pastEvent.city,
      location: pastEvent.city,
      eventDate,
      timestamp: eventDate,
      user: { id: "", name: "", username: "" },
      cost: 0,
      currency: "USD",
      comments: [],
      attendees: 0,
      interested: 0,
      isFollowing: false,
      isInterested: false,
      isAttending: false,
      userStatus: "none",
      eventTicketTypes: [],
    };

    return <EventDetailPage event={event} archiveDateLabel={pastEvent.date} />;
  }

  return <EventPageContent params={params} />;
}
