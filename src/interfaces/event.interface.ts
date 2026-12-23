import { Comment } from "./comment.interface";
import { User } from "./user.interface";

export interface TableTicketMetadata {
  capacity: number;
  location: string | null;
}

export interface EventTicketType {
  publicPriceCents?: number | null;
  salePriceCents?: number | null;
  id: string;
  name: string;
  price: number;
  quantity: number;
  validUntil: string | null;
  tableDetails?: TableTicketMetadata | null;
}

export interface Event {
  id: string;
  slug?: string;
  user: User;
  title: string;
  description: string;
  mediaType: MediaType;
  mediaUrl: string;
  cost: number;
  currency: string;
  comments: Comment[];
  gallery?: string[];
  location: string;
  city?: string | null;
  venue?: string | null;
  address?: string | null;
  lat?: number | null;
  log?: number | null;
  lon?: number;
  eventDate: Date;
  pastEventArchive?: boolean;
  endDate?: Date | null;
  timestamp: Date;
  category?: EventCategory;
  attendees: number;
  interested: number;
  isFollowing: boolean;
  isInterested: boolean;
  isAttending: boolean;
  hasPaid?: boolean;
  userStatus: UserStatus;
  eventTicketTypes: EventTicketType[];
}
export type UserStatus = 'attending' | 'interested' | 'none';
export type EventCategory =
  | "restaurant"
  | "music"
  | "bar"
  | "discotheque"
  | "sports"
  | "art"
  | "theater"
  | "technology"
  | "fashion"
  | "networking"
  | "festival"
  | "food"
  | "cinema"
  | "education"
  | "wellness";

export type MediaType = 'image' | 'video';
