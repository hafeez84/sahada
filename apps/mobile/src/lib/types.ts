import type { MatchFormat } from './format';

// Shapes mirror the database (supabase/migrations/0001_init.sql), camelCased.
export type MatchStatus = 'open' | 'booking' | 'confirmed' | 'played' | 'disputed' | 'cancelled';
export type ParticipantStatus = 'held' | 'reserved' | 'checked_in' | 'no_show' | 'cancelled_refund' | 'cancelled_late' | 'removed' | 'expired';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  verified?: boolean;
  /** Current year − birth year (0039); null for profiles that haven't given one yet. */
  age?: number | null;
  positions?: string[];
  /** Illustrated card picture key (0047), shown before the photo. */
  avatar?: string | null;
  /** Show-up rate in % and fair play average (0056, roster only); null until there is enough data. */
  reliabilityPct?: number | null;
  fairPlayAvg?: number | null;
}

/** Pitch facility keys (0051 column check); labels in tr.pitch.amenities. */
export const AMENITIES = ['shower', 'locker', 'parking', 'cafe', 'boots', 'wifi', 'camera'] as const;
export type Amenity = (typeof AMENITIES)[number];

export interface Pitch {
  id: string;
  name: string;
  city: string;
  district: string;
  indoor: boolean;
  isPartner: boolean;
  pitchCount: number;
  distanceKm: number;
  phone: string;
  lat: number;
  lng: number;
  address?: string | null;
  /** Approved or confirmed by someone; imported pitches start unverified ("doğrulanmamış"). */
  verified?: boolean;
  /** "Halka açık saha": free public pitch, no phone, matches confirm without a booking step (0032). */
  isPublic?: boolean;
  phoneVerified?: boolean;
  ratingAvg?: number | null;
  ratingCount?: number;
  /** Google Maps rating (0057); shown until our players rate the pitch. */
  googleRating?: number | null;
  googleRatingCount?: number;
  fieldLabels?: string[];
  /** I am a verified owner of this pitch (can host without taking a seat). */
  iOwn?: boolean;
  claimPending?: boolean;
  claimStatus?: 'pending' | 'verified';
  /** "Canlı izle": the pitch's live camera stream, set by its owner or an admin (0045). */
  liveUrl?: string | null;
  /** "Tesis özellikleri", set by its owner or an admin (0051). */
  amenities?: Amenity[];
  /** get_pitch only: public photo URLs, oldest first, at most 5 (0051). */
  photos?: string[];
  /** get_pitch only: the latest non-cancelled match here, used to pre-fill the create form. */
  lastMatch?: { format: MatchFormat; pitchPriceKurus: number } | null;
}

export interface Participant {
  id?: string; // participant row id — present on real (Supabase) data, absent on mock.ts fixtures
  person: Person;
  status: ParticipantStatus;
  isOrganizer?: boolean;
  cashCollected?: boolean;
  /** 1 = koyu (dark) side, 2 = açık (light) side (0039). */
  team?: 1 | 2 | null;
  /** "Yedek": a bench seat on no side, outside capacity and the threshold (0046). */
  bench?: boolean;
  /** How they were checked in (0056): by location, or marked "Geldi" by the organizer. */
  checkinMethod?: 'gps' | 'organizer' | 'qr' | null;
}

export interface Match {
  id: string;
  shareCode: string;
  pitch: Pitch;
  /** Hosted by the pitch owner on one of their fields; the owner holds no seat. */
  ownerHosted?: boolean;
  fieldLabel?: string | null;
  organizer: Person & { hostedCount: number; attendancePct: number; trusted: boolean };
  startsAt: Date;
  endsAt: Date;
  format: MatchFormat;
  capacity: number;
  minPlayers: number;
  pitchPriceKurus: number;
  seatPriceKurus: number;
  serviceFeeKurus: number;
  joinDeadline: Date;
  bookingDeadline?: Date;
  womenOnly: boolean;
  /** Not listed in Explore; only people with the link can see it (0039). */
  isPrivate?: boolean;
  /** Organizer's note to players. */
  note?: string | null;
  /** Bench seats (0–3) on top of the two sides (0046). */
  benchSlots?: number;
  keeperWanted?: boolean;
  status: MatchStatus;
  participants: Participant[];
  /** Set when the organizer moved the match (reschedule_match). */
  previousStartsAt?: Date;
  /** I joined before the latest time change and may still leave with a refund. */
  canLeaveFree?: boolean;
  /** The organizer took me off this match; reserve_seat refuses me (removed_by_organizer). */
  removedMe?: boolean;
}

/** "Sahada Kupası" (0047): a non-cash cup at a partner pitch that crews register for. */
export interface Tournament {
  id: string;
  title: string;
  startsAt: Date;
  format: MatchFormat;
  teamCount: number;
  registrationDeadline: Date;
  prize: string;
  status: 'open' | 'closed' | 'finished' | 'cancelled';
  pitch: { id: string; name: string; district: string | null; city: string };
  champion: { id: string; name: string } | null;
  runnerUp: { id: string; name: string } | null;
  teams: { crewId: string; name: string; members: number; mine: boolean }[];
  /** get_tournament only: the crews I own and whether each may register. */
  myCrews?: { id: string; name: string; members: number; registered: boolean; bigEnough: boolean }[];
}

/** One player on the city leaderboard (city_leaderboard, 0048). `value`: check-ins, MVP awards or fair-play average. */
export interface LeaderRow {
  id: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
  photoPath: string | null;
  value: number;
  rank: number;
  me: boolean;
}

export type LeaderCategory = 'matches' | 'mvp' | 'fairPlay';

/** My city's month: top 10 per category, and my own row in each (null when I'm not on it). */
export interface Leaderboard {
  month: Date;
  city: string | null;
  lists: Record<LeaderCategory, LeaderRow[]>;
  mine: Record<LeaderCategory, LeaderRow | null>;
}

export interface Crew {
  id: string;
  name: string;
  meta: string;
  members: Person[];
  nextMatchId?: string;
  nextLabel?: string;
  recurring: boolean;
}

export interface NotificationItem {
  id: string;
  kind: 'confirmed' | 'spot' | 'booking' | 'refund' | 'rating' | 'crew' | 'cancelled' | 'rescheduled' | 'favorite' | 'account' | 'reminder' | 'cup' | 'week' | 'card';
  title: string;
  body: string;
  time: string;
  unread: boolean;
  section: 'today' | 'week';
  href?: string;
  /** Owner-mode row: opening it switches to owner mode, like a push tap. */
  owner?: boolean;
}

export interface PaymentRow {
  id: string;
  /** Pitch name; when the match was. */
  title: string;
  sub: string;
  amountKurus: number;
  status: 'paid' | 'refunded' | 'refunding';
  createdAt: Date;
}
