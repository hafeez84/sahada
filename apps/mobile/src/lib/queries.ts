import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { tr } from '@/i18n/tr';
import { distanceKm, hasFix, NEAR_KM, type LatLng } from './location';
import type { Amenity, Crew, LeaderCategory, LeaderRow, Leaderboard, Match, NotificationItem, PaymentRow, Pitch, Tournament } from './types';
import { formatDayLabel, formatDayTime, formatDuration, type MatchFormat } from './format';
import type { Game, GamerAccount } from './profileOptions';

/** RPC rows are already shaped like `Match`, camelCase — only the date strings need parsing. */
/** Exported for code outside the hooks (autoCheckin). */
export const parseMatchRow = (row: Record<string, unknown>): Match => parseMatch(row);

function parseMatch(row: Record<string, unknown>): Match {
  return {
    ...row,
    startsAt: new Date(row.startsAt as string),
    endsAt: new Date(row.endsAt as string),
    joinDeadline: new Date(row.joinDeadline as string),
    bookingDeadline: row.bookingDeadline ? new Date(row.bookingDeadline as string) : undefined,
    previousStartsAt: row.previousStartsAt ? new Date(row.previousStartsAt as string) : undefined,
  } as Match;
}

export interface MatchFilters {
  from?: Date;
  to?: Date;
  format?: MatchFormat;
  maxDistanceKm?: number;
  level?: 'beginner' | 'intermediate' | 'advanced';
  womenOnly?: boolean;
  nearThreshold?: boolean;
  partnerOnly?: boolean;
  /** Every city, not just the caller's (the map). */
  allCities?: boolean;
}

export function useMatches(loc: LatLng, filters: MatchFilters = {}) {
  return useQuery({
    queryKey: ['matches', loc, filters],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_matches', {
        p_lat: loc.lat,
        p_lng: loc.lng,
        p_from: filters.from?.toISOString() ?? null,
        p_to: filters.to?.toISOString() ?? null,
        p_format: filters.format ?? null,
        p_max_distance_km: filters.maxDistanceKm ?? null,
        p_level: filters.level ?? null,
        p_women_only: filters.womenOnly ?? false,
        p_near_threshold: filters.nearThreshold ?? false,
        p_partner_only: filters.partnerOnly ?? false,
        p_all_cities: filters.allCities ?? false,
      });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(parseMatch);
    },
  });
}

/** Live match detail: refetches whenever a participant row for this match changes (join/cancel/check-in). */
export function useMatch(id: string | undefined, loc: LatLng) {
  const queryClient = useQueryClient();
  const queryKey = ['match', id, loc];

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      // supabase.channel() returns the existing channel for a reused name; match + manage screens mount together.
      .channel(`participants:${id}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'participants', filter: `match_id=eq.${id}` },
        () => queryClient.invalidateQueries({ queryKey: ['match', id] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  return useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_match', { p_match_id: id, p_lat: loc.lat, p_lng: loc.lng });
      if (error) throw error;
      // get_match returns null for an unknown id (an old link or notification): an error screens can name.
      if (!data) throw new Error('match_not_found');
      return parseMatch(data as Record<string, unknown>);
    },
    // A missing match stays missing; only network errors are worth retrying.
    retry: (n, e) => e.message !== 'match_not_found' && n < 3,
    enabled: !!id,
  });
}

/** Resolves a share code (sahada://m/{code}) to its match, for the /m/[code] deep link route. */
export function useMatchByCode(code: string | undefined, loc: LatLng) {
  return useQuery({
    queryKey: ['match-by-code', code, loc],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_match_by_code', { p_code: code, p_lat: loc.lat, p_lng: loc.lng });
      if (error) throw error;
      return data ? parseMatch(data as Record<string, unknown>) : null;
    },
    enabled: !!code,
  });
}

const parsePitch = (row: Record<string, unknown>) =>
  ({ ...row, district: (row.district as string | null) ?? '', phone: (row.phone as string | null) ?? '', ratingAvg: row.ratingAvg == null ? null : Number(row.ratingAvg),
     googleRating: row.googleRating == null ? null : Number(row.googleRating),
     photos: ((row.photos as string[] | undefined) ?? []).map((name) => supabase.storage.from('pitch-photos').getPublicUrl(name).data.publicUrl) }) as Pitch;

export interface PitchSearch {
  q?: string;
  partnerOnly?: boolean;
  indoorOnly?: boolean;
  /** Profile city only, even with a position fix (admin cup setup). */
  cityOnly?: boolean;
}

/** Pitch picker: server-side search, nearest first (search_pitches): within NEAR_KM of my position fix, else my city (0055). */
export function usePitchSearch(loc: LatLng, search: PitchSearch = {}) {
  return useQuery({
    queryKey: ['pitches', loc, search],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('search_pitches', {
        p_lat: loc.lat, p_lng: loc.lng, p_q: search.q?.trim() || null,
        p_partner_only: !!search.partnerOnly, p_indoor_only: !!search.indoorOnly,
        p_near_km: hasFix(loc) && !search.cityOnly ? NEAR_KM : null,
      });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(parsePitch);
    },
    placeholderData: (prev) => prev,
  });
}

/** The map's visible area; `cell` (degrees) groups pitches into count bubbles, 0 = one pin each. */
export interface MapBox { minLat: number; minLng: number; maxLat: number; maxLng: number; cell: number }
export interface MapCell { lat: number; lng: number; n: number; pitch: Pitch | null }

/** Every listed pitch in the visible map area, Türkiye-wide (map_pitches, 0059). */
export function useMapPitches(box: MapBox | null, loc: LatLng) {
  return useQuery({
    queryKey: ['map-pitches', box, loc],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('map_pitches', {
        p_min_lat: box!.minLat, p_min_lng: box!.minLng, p_max_lat: box!.maxLat, p_max_lng: box!.maxLng,
        p_cell: box!.cell, p_lat: loc.lat, p_lng: loc.lng,
      });
      if (error) throw error;
      return (data as { lat: number; lng: number; n: number; pitch: Record<string, unknown> | null }[])
        .map((c): MapCell => ({ lat: c.lat, lng: c.lng, n: c.n, pitch: c.pitch ? parsePitch(c.pitch) : null }));
    },
    enabled: !!box,
  });
}

/** An on/off switch from app_config (e.g. explore_leaderboard); `fallback` until it loads or if the key is missing. */
export function useAppFlag(key: string, fallback: boolean) {
  const { data } = useQuery({
    queryKey: ['app-config', key],
    queryFn: async () => {
      const { data, error } = await supabase.from('app_config').select('value').eq('key', key).maybeSingle();
      if (error) throw error;
      return (data?.value ?? null) as unknown;
    },
    staleTime: 5 * 60_000,
  });
  return typeof data === 'boolean' ? data : fallback;
}

export function usePitch(id: string | undefined, loc: LatLng) {
  return useQuery({
    queryKey: ['pitch', id, loc],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_pitch', { p_id: id, p_lat: loc.lat, p_lng: loc.lng });
      if (error) throw error;
      return data ? parsePitch(data as Record<string, unknown>) : null;
    },
    enabled: !!id,
  });
}

/** Error code from an Edge Function's JSON body ({ error }), or 'generic'. */
async function functionError(error: unknown): Promise<string> {
  const res = (error as { context?: Response }).context;
  const body = res ? await res.json().catch(() => null) : null;
  return (body as { error?: string } | null)?.error ?? 'generic';
}

/**
 * "Saha ekle": add_pitch (0032/0034) needs a phone unless the pitch is public; admins call it before approving.
 * With `claim`, a pitch admin adds and claims it in one transaction (add_owned_pitch, 0071).
 */
export function useAddPitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ claim, ...input }: { name: string; district: string; address: string; phone: string; indoor: boolean; isPublic: boolean; lat: number; lng: number;
      claim?: { note: string; fieldLabels: string[] } }) => {
      const args = {
        p_name: input.name, p_district: input.district, p_address: input.address, p_phone: input.phone || null,
        p_indoor: input.indoor, p_is_public: input.isPublic, p_lat: input.lat, p_lng: input.lng,
      };
      const { data, error } = claim
        ? await supabase.rpc('add_owned_pitch', { ...args, p_note: claim.note, p_field_labels: claim.fieldLabels })
        : await supabase.rpc('add_pitch', args);
      if (error) throw error;
      return data as string;
    },
    onSuccess: (_id, { claim }) => {
      queryClient.invalidateQueries({ queryKey: ['pitches'] });
      if (claim) queryClient.invalidateQueries({ queryKey: ['my-pitches'] });
    },
  });
}

export interface CreateMatchInput {
  pitchId: string;
  startsAt: Date;
  format: MatchFormat;
  pitchPriceKurus: number;
  minPlayers?: number;
  deadlineHours?: 1 | 3 | 6 | 24;
  womenOnly?: boolean;
  /** Owner hosting at their own pitch: no seat for them, `fieldLabel` books one field. */
  asOwner?: boolean;
  fieldLabel?: string;
  durationMinutes?: 60 | 90 | 120;
  isPrivate?: boolean;
  note?: string;
  benchSlots?: number;
  /** A partner pitch's posted hours (10l): they set the time, field and price. */
  slotIds?: string[];
  /** "Kadro bende": the organizer takes the whole booked hour; confirmed at once. */
  kadroBende?: boolean;
}

export function useCreateMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateMatchInput) => {
      const { data, error } = await supabase.rpc('create_match', {
        p_pitch_id: input.pitchId,
        p_starts_at: input.startsAt.toISOString(),
        p_format: input.format,
        p_pitch_price_kurus: input.pitchPriceKurus,
        p_min_players: input.minPlayers ?? null,
        p_deadline_hours: input.deadlineHours ?? 3,
        p_women_only: input.womenOnly ?? false,
        p_as_owner: input.asOwner ?? false,
        p_field_label: input.asOwner ? input.fieldLabel ?? null : null,
        p_duration_minutes: input.durationMinutes ?? 60,
        p_is_private: input.isPrivate ?? false,
        p_note: input.note || null,
        p_bench_slots: input.benchSlots ?? 0,
        p_slot_ids: input.slotIds?.length ? input.slotIds : null,
        p_kadro_bende: input.kadroBende ?? false,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
      queryClient.invalidateQueries({ queryKey: ['owner'] });
    },
  });
}

/** Free for now — see supabase/migrations/0006_free_reserve.sql. Reserves immediately, no payment. */
export function useReserveSeat() {
  const queryClient = useQueryClient();
  return useMutation({
    // team: the side the player tapped; omitted → the server picks the emptier side.
    mutationFn: async ({ matchId, team }: { matchId: string; team?: 1 | 2 }) => {
      const { data, error } = await supabase.rpc('reserve_seat', { p_match_id: matchId, p_team: team ?? null });
      if (error) throw error;
      return data as string;
    },
    onSuccess: (_data, { matchId }) => {
      queryClient.invalidateQueries({ queryKey: ['match', matchId] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
    },
  });
}

/** Switch a seat to the other side: your own, or anyone's if you organize (set_team, 0039). */
export function useSetTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ participantId, team }: { participantId: string; matchId: string; team: 1 | 2 }) => {
      const { error } = await supabase.rpc('set_team', { p_participant_id: participantId, p_team: team });
      if (error) throw error;
    },
    onSuccess: (_data, { matchId }) => queryClient.invalidateQueries({ queryKey: ['match', matchId] }),
  });
}

export interface CancelPreview {
  refundable: boolean;
  amountKurus: number;
  hoursLeft: number;
  /** Within 30 min of joining and ≥ 6 h before kick-off: a free "changed my mind" leave (0062). */
  grace: boolean;
  /** After the fill deadline: counts as a no-show unless someone takes the seat. */
  countsAsNoShow: boolean;
}

export function usePreviewCancel(participantId: string | undefined) {
  return useQuery({
    queryKey: ['preview-cancel', participantId],
    queryFn: async (): Promise<CancelPreview> => {
      const { data, error } = await supabase.rpc('preview_cancel', { p_participant_id: participantId }).single();
      if (error) throw error;
      const row = data as { refundable: boolean; amount_kurus: number; hours_left: number; grace: boolean; counts_as_no_show: boolean };
      return { refundable: row.refundable, amountKurus: row.amount_kurus, hoursLeft: row.hours_left, grace: row.grace, countsAsNoShow: row.counts_as_no_show };
    },
    enabled: !!participantId,
  });
}

export function useCancelSeat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { participantId: string; matchId: string }) => {
      const { data, error } = await supabase.rpc('cancel_seat', { p_participant_id: input.participantId });
      if (error) throw error;
      return data as 'refund' | 'late_no_refund';
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
    },
  });
}

/** Matches I organize or have a seat in — MyMatches' Yaklaşan/Geçmiş tabs. */
export function useMyMatches(loc: LatLng, upcoming: boolean) {
  return useQuery({
    queryKey: ['my-matches', loc, upcoming],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_matches', { p_lat: loc.lat, p_lng: loc.lng, p_upcoming: upcoming });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(parseMatch);
    },
  });
}

export function useConfirmBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; bookedName: string }) => {
      const { error } = await supabase.rpc('confirm_booking', { p_match_id: input.matchId, p_booked_name: input.bookedName });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
    },
  });
}

export function useOrganizerCancelMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; reason?: string }) => {
      const { error } = await supabase.rpc('organizer_cancel_match', { p_match_id: input.matchId, p_reason: input.reason ?? null });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
    },
  });
}

/** Organizer moves an open/booking match; players are notified and may leave for free (0023). */
export function useRescheduleMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; startsAt: Date }) => {
      const { error } = await supabase.rpc('reschedule_match', { p_match_id: input.matchId, p_starts_at: input.startsAt.toISOString() });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
    },
  });
}

/** Server-pushed notification types (see notify_match() calls across the SQL functions). */
const NOTIFICATION_KIND = {
  match_confirmed: 'confirmed',
  booking_window: 'booking',
  match_cancelled: 'cancelled',
  rate_prompt: 'rating',
  match_rescheduled: 'rescheduled',
  fav_match: 'favorite',
  seat_left: 'spot',
  bench_promoted: 'confirmed',
  crew_added: 'crew',
  crew_match: 'crew',
  tournament_registered: 'cup',
  tournament_finished: 'cup',
  tournament_cancelled: 'cancelled',
  weekly_digest: 'week',
  card_moved: 'card',
  match_soon: 'reminder',
  checkin_open: 'reminder',
  removed_from_match: 'cancelled',
  account_hold: 'account',
  account_banned: 'account',
  account_cleared: 'account',
  paused: 'account',
  // Owner mode (10l): opened in owner mode (push.ts switches the mode).
  hour_booked: 'booking',
  hour_free: 'spot',
  owner_today: 'reminder',
  owner_post_hours: 'reminder',
  owner_claim: 'account',
  owner_verified: 'account',
  owner_published: 'account',
  owner_rejected: 'account',
  owner_match_confirmed: 'confirmed',
  owner_match_unfilled: 'cancelled',
  owner_match_cancelled: 'cancelled',
} as const;

export const NOTIFICATION_HREF: Partial<Record<keyof typeof NOTIFICATION_KIND, (matchId: string) => string>> = {
  match_confirmed: (id) => `/match/${id}`,
  booking_window: (id) => `/match/${id}/booking`,
  match_cancelled: (id) => `/match/${id}`,
  rate_prompt: (id) => `/match/${id}/rate`,
  match_rescheduled: (id) => `/match/${id}`,
  fav_match: (id) => `/match/${id}`,
  seat_left: (id) => `/match/${id}`,
  bench_promoted: (id) => `/match/${id}`,
  crew_added: () => '/favorites',
  crew_match: (id) => `/match/${id}`,
  // Cup rows carry the cup id where match rows carry the match id (0047).
  tournament_registered: (id) => `/tournament/${id}`,
  tournament_finished: (id) => `/tournament/${id}`,
  tournament_cancelled: (id) => `/tournament/${id}`,
  weekly_digest: (id) => `/match/${id}`,
  card_moved: () => '/profile',
  match_soon: (id) => `/match/${id}`,
  checkin_open: (id) => `/match/${id}/checkin`,
  removed_from_match: (id) => `/match/${id}`,
  paused: () => '/profile',
  hour_booked: (id) => `/owner-match/${id}`,
  hour_free: () => '/(owner)/today',
  owner_today: () => '/(owner)/today',
  owner_post_hours: () => '/owner-ai',
  owner_claim: () => '/(owner)/pitch',
  owner_verified: () => '/(owner)/today',
  owner_published: () => '/(owner)/today',
  owner_rejected: () => '/(owner)/today',
  owner_match_confirmed: (id) => `/owner-match/${id}`,
  owner_match_unfilled: (id) => `/owner-match/${id}`,
  owner_match_cancelled: (id) => `/owner-match/${id}`,
};

/** Notifications whose screen needs no id (the card push opens Kartım). */
export const ID_FREE = new Set(['card_moved', 'paused', 'crew_added', 'hour_free', 'owner_today', 'owner_post_hours', 'owner_claim', 'owner_verified', 'owner_published', 'owner_rejected']);
/** Notifications that belong to owner mode: tapping one switches to it. */
export const OWNER_NOTIFICATIONS = new Set(['hour_booked', 'hour_free', 'owner_today', 'owner_post_hours', 'owner_claim', 'owner_verified', 'owner_published', 'owner_rejected',
  'owner_match_confirmed', 'owner_match_unfilled', 'owner_match_cancelled']);

function parseNotification(row: {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { match_id?: string; tournament_id?: string };
  read_at: string | null;
  created_at: string;
}): NotificationItem {
  const createdAt = new Date(row.created_at);
  const kind = (NOTIFICATION_KIND as Record<string, NotificationItem['kind']>)[row.type] ?? 'confirmed';
  const matchId = row.data?.match_id ?? row.data?.tournament_id;
  const hrefFor = NOTIFICATION_HREF[row.type as keyof typeof NOTIFICATION_KIND];
  return {
    id: row.id,
    kind,
    title: row.title,
    body: row.body,
    time: Date.now() - createdAt.getTime() < 24 * 3600_000 ? formatDuration(Date.now() - createdAt.getTime()) : formatDayLabel(createdAt),
    unread: !row.read_at,
    section: formatDayLabel(createdAt) === 'Bugün' ? 'today' : 'week',
    href: hrefFor && (matchId || ID_FREE.has(row.type)) ? hrefFor(matchId ?? '') : undefined,
    owner: OWNER_NOTIFICATIONS.has(row.type),
  };
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data as Parameters<typeof parseNotification>[0][]).map(parseNotification);
    },
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

// ---------------------------------------------------------------- check-in

/** Location check-in (0056). Resolves to 'ok'; 'too_far' / 'no_location' come back as errors. */
export function useCheckin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; lat: number | null; lng: number | null }) => {
      const { data, error } = await supabase.rpc('check_in', { p_match_id: input.matchId, p_lat: input.lat, p_lng: input.lng });
      if (error) throw error;
      // Rejections come back as the reason so the server keeps a record.
      if (data !== 'ok') throw new Error(data as string);
      return data as string;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
    },
  });
}

/** Organizer: mark a player "Geldi", or take their own mark back (0056). */
export function useMarkArrival() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { participantId: string; matchId: string; arrived: boolean }) => {
      const { error } = await supabase.rpc('organizer_mark_arrival', { p_participant_id: input.participantId, p_arrived: input.arrived });
      if (error) throw error;
    },
    onSuccess: (_data, input) => queryClient.invalidateQueries({ queryKey: ['match', input.matchId] }),
  });
}

/** Organizer: take a player out of the squad before kick-off; they can't rejoin (0056). */
export function useRemoveParticipant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { participantId: string; matchId: string }) => {
      const { error } = await supabase.rpc('organizer_remove_participant', { p_participant_id: input.participantId });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
    },
  });
}

export function useSetCashCollected() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { participantId: string; matchId: string; value: boolean }) => {
      const { error } = await supabase.rpc('set_cash_collected', { p_participant_id: input.participantId, p_value: input.value });
      if (error) throw error;
    },
    onSuccess: (_data, input) => queryClient.invalidateQueries({ queryKey: ['match', input.matchId] }),
  });
}

// ---------------------------------------------------------------- ratings, repeat, crews

export interface RatingInput {
  rateeId: string;
  fairPlay?: number;
  showedUp: boolean;
  /** Optional 1–5 per card attribute (pace, shooting, …). */
  skills?: Partial<Record<string, number>>;
}

export function useSubmitRatings() {
  const queryClient = useQueryClient();
  return useMutation({
    // mvp: the player voted "Maçın oyuncusu" (0040), optional.
    mutationFn: async (input: { matchId: string; ratings: RatingInput[]; mvp?: string }) => {
      const payload = input.ratings.map((r) => ({ ratee_id: r.rateeId, fair_play: r.fairPlay ?? null, showed_up: r.showedUp, skills: r.skills ?? {} }));
      const { error } = await supabase.rpc('submit_ratings', { p_match_id: input.matchId, p_ratings: payload, p_mvp: input.mvp ?? null });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      queryClient.invalidateQueries({ queryKey: ['match', input.matchId] });
      queryClient.invalidateQueries({ queryKey: ['player-card'] });
    },
  });
}

export function useRepeatMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (matchId: string) => {
      const { data, error } = await supabase.rpc('repeat_match', { p_match_id: matchId });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['my-matches'] });
      queryClient.invalidateQueries({ queryKey: ['owner'] });
    },
  });
}

export function useCreateCrewFromMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; name: string }) => {
      const { data, error } = await supabase.rpc('create_crew_from_match', { p_match_id: input.matchId, p_name: input.name });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-crews'] }),
  });
}

export function useLeaveCrew() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (crewId: string) => {
      const { error } = await supabase.rpc('leave_crew', { p_crew_id: crewId });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-crews'] }),
  });
}

export interface MyProfile {
  /** false: a pitch admin who doesn't play (10m); no card until "Oynamaya geç!". */
  isPlayer: boolean;
  firstName: string;
  lastName: string;
  city: string;
  position: string;
  level: string;
  gender: string;
  marketingConsent: boolean;
  isAdmin: boolean;
  photoPath: string | null;
  avatar: string | null;
  verified: boolean;
  matchesPlayed: number;
  reliabilityPct: number | null;
  fairPlayAvg: number | null;
  monthsSinceJoined: number;
  /** Supported football club (Favoriler), null until picked. */
  favClub: string | null;
  /** Every position picked at signup, the primary first. */
  positions: string[];
  /** Push for match reminders (1 h before, check-in open) / favorites (new match, 1 seat left). */
  pushReminders: boolean;
  pushNearby: boolean;
  /** Points I moved between my card's attributes (0043): each -10..10, summing to 0. */
  cardAdjust: Partial<Record<CardAttr, number>>;
  /** Oyunda (0049): games I play and my account names, shown on my public profile. */
  games: Game[];
  gamerTags: Partial<Record<GamerAccount, string>>;
  /** Joining and creating are paused until then (2 strikes in 30 days, 0062). */
  pausedUntil: Date | null;
}

const PAYMENT_STATUS = { succeeded: 'paid', refunded: 'refunded', refund_requested: 'refunding', refund_failed: 'refunding' } as const;

/** My service-fee payments, newest first. RLS (payments_self_read) scopes the rows; unfinished ones are left out. */
export function useMyPayments() {
  return useQuery({
    queryKey: ['my-payments'],
    queryFn: async (): Promise<PaymentRow[]> => {
      const { data, error } = await supabase.from('payments')
        .select('id, amount_kurus, status, created_at, matches(starts_at, pitches(name))')
        .in('status', Object.keys(PAYMENT_STATUS)).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      type Row = { id: string; amount_kurus: number; status: keyof typeof PAYMENT_STATUS; created_at: string; matches: { starts_at: string; pitches: { name: string } | null } | null };
      return (data as unknown as Row[]).map((r) => ({
        id: r.id,
        title: r.matches?.pitches?.name ?? tr.history.unknownMatch,
        sub: r.matches ? formatDayTime(new Date(r.matches.starts_at)) : '',
        amountKurus: r.amount_kurus,
        status: PAYMENT_STATUS[r.status],
        createdAt: new Date(r.created_at),
      }));
    },
  });
}

/** The signed-in user's own profile row. RLS (profiles_self_read) already scopes this. */
export function useMyProfile() {
  return useQuery({
    queryKey: ['my-profile'],
    queryFn: async (): Promise<MyProfile> => {
      const { data, error } = await supabase.from('profiles').select('*').single();
      if (error) throw error;
      const row = data as {
        first_name: string; last_name: string; city: string; trust: string; fav_club: string | null; positions: string[]; position: string; level: string; gender: string; marketing_consent: boolean; is_admin: boolean; photo_path: string | null; avatar: string | null;
        matches_played: number; reliability: number | null; fair_play_avg: number | null; created_at: string;
        push_reminders: boolean; push_nearby: boolean; card_adjust: Partial<Record<CardAttr, number>> | null;
        games: Game[] | null; gamer_tags: Partial<Record<GamerAccount, string>> | null; paused_until: string | null; is_player: boolean;
      };
      return {
        isPlayer: row.is_player,
        firstName: row.first_name,
        lastName: row.last_name,
        city: row.city,
        position: row.position,
        level: row.level,
        gender: row.gender,
        marketingConsent: row.marketing_consent,
        isAdmin: row.is_admin,
        photoPath: row.photo_path,
        avatar: row.avatar,
        verified: row.trust !== 'new',
        matchesPlayed: row.matches_played,
        reliabilityPct: row.reliability == null ? null : Math.round(row.reliability * 100),
        fairPlayAvg: row.fair_play_avg,
        favClub: row.fav_club,
        positions: row.positions ?? [],
        pushReminders: row.push_reminders,
        pushNearby: row.push_nearby,
        cardAdjust: row.card_adjust ?? {},
        games: row.games ?? [],
        gamerTags: row.gamer_tags ?? {},
        pausedUntil: row.paused_until && new Date(row.paused_until) > new Date() ? new Date(row.paused_until) : null,
        monthsSinceJoined: Math.max(0, Math.floor((Date.now() - new Date(row.created_at).getTime()) / (30 * 24 * 3600_000))),
      };
    },
  });
}

/** Crews I'm a member of. RLS (is_crew_member) already scopes `crews`/`crew_members` reads. */
export function useMyCrews() {
  return useQuery({
    queryKey: ['my-crews'],
    queryFn: async () => {
      const { data, error } = await supabase.from('crews').select('id, name, crew_members(user_id)');
      if (error) throw error;
      const crews = data as { id: string; name: string; crew_members: { user_id: string }[] }[];
      // profiles is self-read only; other members' names come from the public_profiles view.
      const ids = [...new Set(crews.flatMap((c) => c.crew_members.map((m) => m.user_id)))];
      const { data: people, error: peopleError } = ids.length
        ? await supabase.from('public_profiles').select('id, first_name, last_initial').in('id', ids)
        : { data: [], error: null };
      if (peopleError) throw peopleError;
      const byId = new Map((people as { id: string; first_name: string; last_initial: string }[]).map((p) => [p.id, p]));
      return crews.map(
        (row): Crew => ({
          id: row.id,
          name: row.name,
          meta: tr.crews.memberCount(row.crew_members.length),
          members: row.crew_members.flatMap((m) => {
            const p = byId.get(m.user_id);
            return p ? [{ id: p.id, firstName: p.first_name, lastName: p.last_initial }] : [];
          }),
          recurring: false,
        }),
      );
    },
  });
}

// ---------------------------------------------------------------- consent, blocks

/** Ticari ileti / açık rıza (SPEC §3). profiles_self_update allows these two columns. */
export function useSetMarketingConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (value: boolean) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('profiles')
        .update({ marketing_consent: value, marketing_consent_at: new Date().toISOString() })
        .eq('id', auth.user?.id ?? '');
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-profile'] }),
  });
}

export interface BlockedUser {
  id: string;
  name: string;
}

/** People I blocked. blocks_self scopes the rows; names come from public_profiles. */
export function useBlockedUsers() {
  return useQuery({
    queryKey: ['blocked-users'],
    queryFn: async (): Promise<BlockedUser[]> => {
      const { data, error } = await supabase.from('blocks').select('blocked_id').order('created_at', { ascending: false });
      if (error) throw error;
      const ids = (data as { blocked_id: string }[]).map((b) => b.blocked_id);
      if (!ids.length) return [];
      const { data: people, error: peopleError } = await supabase.from('public_profiles').select('id, first_name, last_initial').in('id', ids);
      if (peopleError) throw peopleError;
      const byId = new Map((people as { id: string; first_name: string; last_initial: string }[]).map((p) => [p.id, `${p.first_name} ${p.last_initial}`]));
      return ids.map((id) => ({ id, name: byId.get(id) ?? '—' }));
    },
  });
}

export function useUnblock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (blockedId: string) => {
      const { error } = await supabase.from('blocks').delete().eq('blocked_id', blockedId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blocked-users'] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
    },
  });
}

// ---------------------------------------------------------------- pitch rating + phone corrections

export function useRatePitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; overall: number; infoAccurate?: boolean }) => {
      const { error } = await supabase.rpc('rate_pitch', {
        p_match_id: input.matchId, p_overall: input.overall, p_info_accurate: input.infoAccurate ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, input) => queryClient.invalidateQueries({ queryKey: ['match', input.matchId] }),
  });
}

/** Organizer's correction from the booking step (suggest_pitch_phone, 0019). `phone` is +90XXXXXXXXXX. */
export function useSuggestPitchPhone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; phone: string }) => {
      const { error } = await supabase.rpc('suggest_pitch_phone', { p_match_id: input.matchId, p_phone: input.phone });
      if (error) throw error;
    },
    onSuccess: (_d, input) => queryClient.invalidateQueries({ queryKey: ['match', input.matchId] }),
  });
}

// ---------------------------------------------------------------- owners, pitch reports, admin (Phase 9D/9E)

export function useMyPitches(loc: LatLng) {
  return useQuery({
    queryKey: ['my-pitches', loc],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_pitches', { p_lat: loc.lat, p_lng: loc.lng });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(parsePitch);
    },
  });
}

/** "Bu ekiple maç kur": the crew's other members get the new match (invite_crew, 0072). How many were told. */
export async function inviteCrew(matchId: string, crewId: string): Promise<number> {
  const { data, error } = await supabase.rpc('invite_crew', { p_match_id: matchId, p_crew_id: crewId });
  if (error) throw error;
  return data as number;
}

/** The optional "Neden?" after leaving a seat (log_cancel_reason, 0072); never blocks the leave. */
export const CANCEL_REASONS = ['plans', 'injury', 'other_match', 'other'] as const;
export function logCancelReason(matchId: string, reason: (typeof CANCEL_REASONS)[number]) {
  supabase.rpc('log_cancel_reason', { p_match_id: matchId, p_reason: reason }).then(() => {}, () => {});
}

export function useClaimPitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { pitchId: string; note: string; fieldLabels?: string[] }) => {
      const { error } = await supabase.rpc('claim_pitch', { p_pitch_id: input.pitchId, p_note: input.note, p_field_labels: input.fieldLabels ?? [] });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-pitches'] });
      queryClient.invalidateQueries({ queryKey: ['pitches'] });
    },
  });
}

export interface OwnedPitchInput {
  pitchId: string;
  phone: string | null;
  pitchCount: number;
  fieldLabels: string[];
  indoor: boolean;
  address: string;
}

export function useUpdateOwnedPitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (i: OwnedPitchInput) => {
      const { error } = await supabase.rpc('update_owned_pitch', {
        p_pitch_id: i.pitchId, p_phone: i.phone, p_pitch_count: i.pitchCount,
        p_field_labels: i.fieldLabels, p_indoor: i.indoor, p_address: i.address,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-pitches'] });
      queryClient.invalidateQueries({ queryKey: ['pitch'] });
      queryClient.invalidateQueries({ queryKey: ['pitches'] });
    },
  });
}

/** Owner or admin sets (or clears with '') the pitch's live stream link (set_pitch_live_url, 0045). */
export function useSetPitchLiveUrl() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (i: { pitchId: string; url: string }) => {
      const { error } = await supabase.rpc('set_pitch_live_url', { p_pitch_id: i.pitchId, p_url: i.url });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pitch'] }),
  });
}

/** Owner or admin: the pitch's facilities (set_pitch_amenities, 0051). */
export function useSetPitchAmenities() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (i: { pitchId: string; amenities: Amenity[] }) => {
      const { error } = await supabase.rpc('set_pitch_amenities', { p_pitch_id: i.pitchId, p_amenities: i.amenities });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pitch'] });
      queryClient.invalidateQueries({ queryKey: ['pitches'] });
    },
  });
}

/** Owner or admin: add photos (WebP, like the chat's) or remove one; storage allows 5 per pitch (0051). */
export function usePitchPhotos(pitchId: string) {
  const queryClient = useQueryClient();
  const done = () => queryClient.invalidateQueries({ queryKey: ['pitch', pitchId] });
  const add = useMutation({
    mutationFn: async (picks: { uri: string; width: number; height: number }[]) => {
      for (const p of picks) {
        const { error } = await supabase.storage.from('pitch-photos')
          .upload(`${pitchId}/${fileName('webp')}`, await webpBytes(p.uri, p.width, p.height), { contentType: 'image/webp' });
        if (error) throw error;
      }
    },
    onSettled: done,
  });
  const remove = useMutation({
    mutationFn: async (url: string) => {
      const { error } = await supabase.storage.from('pitch-photos').remove([decodeURIComponent(url.split('/pitch-photos/')[1])]);
      if (error) throw error;
    },
    onSettled: done,
  });
  return { add, remove };
}

export type PitchReportReason = 'closed' | 'wrong_location' | 'wrong_phone' | 'not_a_pitch' | 'duplicate' | 'other';

export function useReportPitch() {
  return useMutation({
    mutationFn: async (input: { pitchId: string; reason: PitchReportReason; details: string }) => {
      const { error } = await supabase.rpc('report_pitch', { p_pitch_id: input.pitchId, p_reason: input.reason, p_details: input.details });
      if (error) throw error;
    },
  });
}

export interface AdminQueue {
  pitches: { id: string; name: string; city: string; district: string | null; address: string | null; indoor: boolean; isPublic: boolean; lat: number; lng: number; phone: string | null; phoneVerified: boolean; by: string | null; byPhone: string | null; nearby: number; createdAt: string }[];
  claims: { pitchId: string; pitchName: string; city: string; pitchPhone: string | null; userId: string; user: string; userPhone: string | null; note: string | null; createdAt: string; atSahip: boolean; escalated: boolean }[];
  reports: { id: string; pitchId: string; pitchName: string; city: string; reason: PitchReportReason; details: string | null; count: number; createdAt: string }[];
  userReports: { id: string; reason: 'no_show' | 'fake_match_fraud' | 'asked_money_iban' | 'abusive' | 'other'; details: string | null; matchId: string | null; reportedId: string; reported: string; reportedPhone: string | null; reporter: string; count: number; createdAt: string }[];
  accounts: { userId: string; name: string; banned: boolean; phone: string | null; score: number; reasons: { rule: string; points: number; count?: number }[] }[];
}

export function useAdminQueue() {
  return useQuery({
    queryKey: ['admin-queue'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_queue');
      if (error) throw error;
      return data as AdminQueue;
    },
  });
}

/** One mutation for every admin decision; each refreshes the queue. */
export function useAdminAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (a:
      | { kind: 'pitch'; pitchId: string; approve: boolean }
      | { kind: 'claim'; pitchId: string; userId: string; approve: boolean }
      | { kind: 'report'; reportId: string; action: 'hide_pitch' | 'resolved' | 'dismissed' }
      | { kind: 'userReport'; reportId: string; action: 'actioned' | 'dismissed' }
      | { kind: 'account'; userId: string; action: 'clear' | 'ban' }
      | { kind: 'partner'; pitchId: string; partner: boolean }) => {
      const { error } =
        a.kind === 'pitch' ? await supabase.rpc('admin_review_pitch', { p_pitch_id: a.pitchId, p_approve: a.approve })
        : a.kind === 'claim' ? await supabase.rpc('admin_review_claim', { p_pitch_id: a.pitchId, p_user_id: a.userId, p_approve: a.approve })
        : a.kind === 'report' ? await supabase.rpc('admin_resolve_pitch_report', { p_report_id: a.reportId, p_action: a.action })
        : a.kind === 'userReport' ? await supabase.rpc('admin_resolve_user_report', { p_report_id: a.reportId, p_action: a.action })
        : a.kind === 'partner' ? await supabase.rpc('admin_set_partner', { p_pitch_id: a.pitchId, p_partner: a.partner })
        : await supabase.rpc('admin_review_account', { p_user: a.userId, p_action: a.action });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-queue'] });
      queryClient.invalidateQueries({ queryKey: ['admin-coverage'] });
      queryClient.invalidateQueries({ queryKey: ['pitch'] });
    },
  });
}

export interface CoverageRow { city: string; pitches: number; verified: number; withPhone: number; rated: number; owned: number; matches: number }

export function useAdminCoverage() {
  return useQuery({
    queryKey: ['admin-coverage'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_coverage');
      if (error) throw error;
      return data as CoverageRow[];
    },
  });
}

export interface AdminMetrics {
  days: number; matchesEnded: number;
  /** Percentages, null until there is data. */
  confirmation: number | null; repeat14: number | null; noShow: number | null;
  bookingTimeouts: number;
  /** Sign-ups in the window by "Bizi nereden duydun?" answer ('none' = skipped), most first (0073). */
  sources: { source: string; signups: number }[];
  weeks: { week: string; signups: number; matches: number; checkins: number }[];
}

/** Pilot kill/continue numbers (admin_metrics, 0038). */
export function useAdminMetrics(enabled: boolean) {
  return useQuery({
    queryKey: ['admin-metrics'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_metrics', { p_days: 42 });
      if (error) throw error;
      return data as AdminMetrics;
    },
    enabled,
  });
}

// ---------------------------------------------------------------- favorites (0026)
const myUserId = async () => (await supabase.auth.getSession()).data.session?.user.id;

export interface FavoritePitch { id: string; name: string; district: string; distanceKm: number }

/** Favorite pitches, nearest first. RLS scopes favorite_pitches to my rows. */
export function useFavoritePitches(loc: LatLng) {
  return useQuery({
    queryKey: ['fav-pitches', loc],
    queryFn: async (): Promise<FavoritePitch[]> => {
      const { data, error } = await supabase.from('favorite_pitches').select('pitches(id, name, district, lat, lng)');
      if (error) throw error;
      return (data as unknown as { pitches: { id: string; name: string; district: string | null; lat: number; lng: number } | null }[])
        .flatMap((r) => (r.pitches ? [r.pitches] : []))
        .map((p) => ({ id: p.id, name: p.name, district: p.district ?? '', distanceKm: distanceKm(loc, { lat: p.lat, lng: p.lng }) }))
        .sort((a, b) => a.distanceKm - b.distanceKm);
    },
  });
}

export function useToggleFavoritePitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { pitchId: string; on: boolean }) => {
      const userId = await myUserId();
      const { error } = input.on
        ? await supabase.from('favorite_pitches').upsert({ user_id: userId, pitch_id: input.pitchId })
        : await supabase.from('favorite_pitches').delete().eq('pitch_id', input.pitchId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fav-pitches'] }),
  });
}

/** Ids of crews I favorited (their owner opening a match notifies me). */
export function useFavoriteCrewIds() {
  return useQuery({
    queryKey: ['fav-crews'],
    queryFn: async () => {
      const { data, error } = await supabase.from('favorite_crews').select('crew_id');
      if (error) throw error;
      return new Set((data as { crew_id: string }[]).map((r) => r.crew_id));
    },
  });
}

export function useToggleFavoriteCrew() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { crewId: string; on: boolean }) => {
      const userId = await myUserId();
      const { error } = input.on
        ? await supabase.from('favorite_crews').upsert({ user_id: userId, crew_id: input.crewId })
        : await supabase.from('favorite_crews').delete().eq('crew_id', input.crewId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['fav-crews'] }),
  });
}

/** Ayarlar → Bildirimler: the server skips those pushes (the in-app list still gets them). */
export function useSetPushPrefs() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (prefs: { reminders?: boolean; nearby?: boolean }) => {
      const userId = await myUserId();
      const { error } = await supabase.from('profiles')
        .update({ ...(prefs.reminders === undefined ? {} : { push_reminders: prefs.reminders }), ...(prefs.nearby === undefined ? {} : { push_nearby: prefs.nearby }) })
        .eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-profile'] }),
  });
}

/** My card adjustment; the profiles check (card_adjust_ok) refuses anything but a zero-sum -10..10 move. */
export function useSaveCardAdjust() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (adjust: Partial<Record<CardAttr, number>>) => {
      const userId = await myUserId();
      const { error } = await supabase.from('profiles').update({ card_adjust: adjust }).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['player-card'] });
    },
  });
}

export function useSetFavClub() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (club: string | null) => {
      const userId = await myUserId();
      const { error } = await supabase.from('profiles').update({ fav_club: club }).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-profile'] }),
  });
}

/** "Bizi nereden duydun?" (0073): optional, best effort, the last answer wins. */
export const HEARD_FROM = ['instagram_ad', 'instagram_page', 'friend', 'whatsapp', 'pitch', 'tiktok', 'search', 'other'] as const;
export async function saveHeardFrom(source: (typeof HEARD_FROM)[number]) {
  await supabase.from('profiles').update({ heard_from: source }).eq('id', await myUserId()).then(() => {}, () => {});
}

// ---------------------------------------------------------------- match chat (0026)
export interface ChatMessage { id: string; userId: string; body: string; createdAt: Date; imagePath: string | null }

const parseMessage = (r: { id: string; user_id: string; body: string; created_at: string; image_path: string | null }): ChatMessage =>
  ({ id: r.id, userId: r.user_id, body: r.body, createdAt: new Date(r.created_at), imagePath: r.image_path ?? null });

/** Match chat, oldest first, live: new rows arrive over realtime (RLS decides who receives them). */
export function useMatchMessages(matchId: string | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!matchId) return;
    const channel = supabase
      .channel(`chat:${matchId}:${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'match_messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        const msg = parseMessage(payload.new as Parameters<typeof parseMessage>[0]);
        queryClient.setQueryData<ChatMessage[]>(['chat', matchId], (old = []) => (old.some((m) => m.id === msg.id) ? old : [...old, msg]));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [matchId, queryClient]);

  return useQuery({
    queryKey: ['chat', matchId],
    queryFn: async () => {
      const { data, error } = await supabase.from('match_messages').select('id, user_id, body, created_at, image_path')
        .eq('match_id', matchId!).order('created_at', { ascending: true }).limit(500);
      if (error) throw error;
      return (data as Parameters<typeof parseMessage>[0][]).map(parseMessage);
    },
    enabled: !!matchId,
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { matchId: string; body: string; imagePath?: string }) => {
      const { error } = await supabase.rpc('send_match_message', { p_match_id: input.matchId, p_body: input.body, p_image_path: input.imagePath ?? null });
      if (error) throw error;
    },
    // Realtime normally delivers it first; refetch covers a dropped socket.
    onSuccess: (_d, input) => queryClient.invalidateQueries({ queryKey: ['chat', input.matchId] }),
  });
}

/**
 * A chat photo, shrunk before upload: longest side 1600 px (sharper than a phone screen needs) and
 * WebP at 0.7 — typically 150–350 KB instead of several MB, with no visible loss on a phone.
 * Stored privately under <match>/<me>/ (only that match's chat can read it, 0037).
 */
async function webpBytes(uri: string, width: number, height: number): Promise<Uint8Array> {
  const { manipulateAsync, SaveFormat } = await import('expo-image-manipulator');
  const long = Math.max(width, height);
  const resize = long > 1600 ? [{ resize: width >= height ? { width: 1600 } : { height: 1600 } }] : [];
  const out = await manipulateAsync(uri, resize, { compress: 0.7, format: SaveFormat.WEBP });
  return new Uint8Array(await (await fetch(out.uri)).arrayBuffer());
}

const fileName = (ext: string) => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

export async function uploadChatPhoto(matchId: string, uri: string, width: number, height: number): Promise<string> {
  const bytes = await webpBytes(uri, width, height);
  const path = `${matchId}/${await myUserId()}/${fileName('webp')}`;
  const { error } = await supabase.storage.from('chat').upload(path, bytes, { contentType: 'image/webp' });
  if (error) throw new Error('invalid_image');
  return path;
}

// ---------------------------------------------------------------- match photos and videos (0043)
export interface MediaPick { uri: string; type: 'image' | 'video'; width: number; height: number; mimeType?: string | null }
export interface MatchMedia { url: string; type: 'image' | 'video' }

/** Organizer only (storage policy), right after create_match: photos shrink to WebP, videos go as picked. */
export async function uploadMatchMedia(matchId: string, m: MediaPick): Promise<void> {
  const video = m.type === 'video';
  const contentType = video ? (m.mimeType === 'video/quicktime' || m.uri.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4') : 'image/webp';
  const bytes = video ? new Uint8Array(await (await fetch(m.uri)).arrayBuffer()) : await webpBytes(m.uri, m.width, m.height);
  const ext = contentType === 'video/quicktime' ? 'mov' : video ? 'mp4' : 'webp';
  const { error } = await supabase.storage.from('match-media').upload(`${matchId}/${fileName(ext)}`, bytes, { contentType });
  if (error) throw error;
}

/** A match's photos and videos, oldest first. match_media() names them; the bucket can't be listed. */
export function useMatchMedia(matchId: string | undefined) {
  return useQuery({
    queryKey: ['match-media', matchId],
    queryFn: async (): Promise<MatchMedia[]> => {
      const { data, error } = await supabase.rpc('match_media', { p_match_id: matchId });
      if (error) throw error;
      return (data as string[]).map((name) => ({
        url: supabase.storage.from('match-media').getPublicUrl(name).data.publicUrl,
        type: /\.(mp4|mov)$/i.test(name) ? 'video' : 'image',
      }));
    },
    enabled: !!matchId,
  });
}

/** Short-lived links for the chat's photos (private bucket). */
export function useChatPhotoUrls(paths: string[]) {
  const key = [...new Set(paths)].sort();
  return useQuery({
    queryKey: ['chat-photos', key],
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('chat').createSignedUrls(key, 3600);
      if (error) throw error;
      return new Map(data.filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl]));
    },
    enabled: key.length > 0,
    staleTime: 30 * 60_000,
    placeholderData: (prev) => prev,
  });
}

/** Organizer only: the players' numbers to call them (match_phones, 0037). */
export function useMatchPhones(matchId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['match-phones', matchId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('match_phones', { p_match_id: matchId });
      if (error) throw error;
      return data as Record<string, string>;
    },
    enabled: !!matchId && enabled,
  });
}

/** "Ayşe K." for message authors, including people who have since left the match. */
export function usePublicNames(ids: string[]) {
  const key = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ['public-names', key],
    queryFn: async () => {
      const { data, error } = await supabase.from('public_profiles').select('id, first_name, last_initial').in('id', key);
      if (error) throw error;
      return new Map((data as { id: string; first_name: string; last_initial: string }[]).map((p) => [p.id, `${p.first_name} ${p.last_initial}`]));
    },
    enabled: key.length > 0,
  });
}

// ---------------------------------------------------------------- player card (0033)
export const CARD_ATTRS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const;
export type CardAttr = (typeof CARD_ATTRS)[number];
export interface PlayerCardData { overall: number; position: string | null; attrs: Record<CardAttr, number>; raters: number }

/** Another player's profile as anyone may see it (public_profile, 0040): short name, age, card, counters. */
export interface PublicProfile {
  id: string; firstName: string; lastName: string; age: number | null; positions: string[]; city: string;
  photoPath: string | null; avatar: string | null; joinedAt: string; verified: boolean; matchesPlayed: number; organizedCount: number;
  mvpCount: number; fairPlayAvg: number | null; card: PlayerCardData | null;
  games: Game[]; gamerTags: Partial<Record<GamerAccount, string>>;
}

export function usePublicProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['public-profile', userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('public_profile', { p_user: userId });
      if (error) throw error;
      return data as PublicProfile | null;
    },
    enabled: !!userId,
  });
}

/** Save my Oyunda games and account names: blanks dropped, the profiles checks (0049) hold the rule. */
export function useSaveOyunda() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ games, tags }: { games: Game[]; tags: Partial<Record<GamerAccount, string>> }) => {
      const userId = await myUserId();
      const gamer_tags = Object.fromEntries(Object.entries(tags).map(([k, v]) => [k, (v ?? '').trim()]).filter(([, v]) => v));
      const { error } = await supabase.from('profiles').update({ games, gamer_tags }).eq('id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['public-profile'] });
    },
  });
}

export interface MatchMvp { votes: number; voters: number; winners: { id: string; firstName: string; lastName: string }[] }

/** Maçın oyuncusu once the rating window has closed (0042 match_mvp); null before that. */
export function useMatchMvp(matchId: string | undefined, played: boolean) {
  return useQuery({
    queryKey: ['match-mvp', matchId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('match_mvp', { p_match_id: matchId });
      if (error) throw error;
      return (data ?? null) as MatchMvp | null;
    },
    enabled: !!matchId && played,
  });
}

/** Card overall per user id for the lobby slots (0041 match_cards). `roster` (e.g. the player count) refetches on joins and leaves. */
export function useMatchCards(matchId: string | undefined, roster?: number) {
  return useQuery({
    queryKey: ['match-cards', matchId, roster],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('match_cards', { p_match_id: matchId });
      if (error) throw error;
      return (data ?? {}) as Record<string, number>;
    },
    enabled: !!matchId,
  });
}

/** The FIFA-style card: start from the signup level, moved by teammates' skill ratings. */
export function usePlayerCard(userId: string | undefined) {
  return useQuery({
    queryKey: ['player-card', userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('player_card', { p_user: userId });
      if (error) throw error;
      return data as PlayerCardData | null;
    },
    enabled: !!userId,
  });
}

// ---------------------------------------------------------------- Sahada Kupası (0047)
const parseTournament = (row: Record<string, unknown>) =>
  ({ ...row, startsAt: new Date(row.startsAt as string), registrationDeadline: new Date(row.registrationDeadline as string) }) as Tournament;

/** My city's cups: upcoming first, then those finished in the last 30 days. */
export function useTournaments() {
  return useQuery({
    queryKey: ['tournaments'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_tournaments');
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(parseTournament);
    },
  });
}

export function useTournament(id: string | undefined) {
  return useQuery({
    queryKey: ['tournament', id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_tournament', { p_id: id });
      if (error) throw error;
      return data ? parseTournament(data as Record<string, unknown>) : null;
    },
    enabled: !!id,
  });
}

/** register_crew / withdraw_crew and the admin calls; each refreshes the cup and the list. */
function useTournamentRpc<I>(fn: string, args: (i: I) => Record<string, unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (i: I) => {
      const { data, error } = await supabase.rpc(fn, args(i));
      if (error) throw error;
      return data as string | null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tournament'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
    },
  });
}

export const useRegisterCrew = () => useTournamentRpc<{ tournamentId: string; crewId: string }>('register_crew', (i) => ({ p_tournament_id: i.tournamentId, p_crew_id: i.crewId }));
export const useWithdrawCrew = () => useTournamentRpc<{ tournamentId: string; crewId: string }>('withdraw_crew', (i) => ({ p_tournament_id: i.tournamentId, p_crew_id: i.crewId }));
export const useFinishTournament = () => useTournamentRpc<{ tournamentId: string; champion: string; runnerUp: string | null }>('admin_finish_tournament',
  (i) => ({ p_tournament_id: i.tournamentId, p_champion: i.champion, p_runner_up: i.runnerUp }));
export const useCancelTournament = () => useTournamentRpc<{ tournamentId: string }>('admin_cancel_tournament', (i) => ({ p_tournament_id: i.tournamentId }));
export const useCreateTournament = () => useTournamentRpc<{ pitchId: string; title: string; startsAt: Date; format: MatchFormat; teamCount: 4 | 8; deadline: Date; prize: string }>(
  'admin_create_tournament', (i) => ({ p_pitch_id: i.pitchId, p_title: i.title, p_starts_at: i.startsAt.toISOString(), p_format: i.format,
    p_team_count: i.teamCount, p_registration_deadline: i.deadline.toISOString(), p_prize: i.prize }));

const LEADER_CATS: LeaderCategory[] = ['matches', 'mvp', 'fairPlay'];

/** "Şehrin enleri": my city's month (0 = this month, -1 = last), city_leaderboard (0048). */
export function useLeaderboard(monthOffset: 0 | -1) {
  return useQuery({
    queryKey: ['leaderboard', monthOffset],
    queryFn: async (): Promise<Leaderboard> => {
      const { data, error } = await supabase.rpc('city_leaderboard', { p_month_offset: monthOffset });
      if (error) throw error;
      const j = data as Record<string, unknown> & { mine: Record<string, LeaderRow | null> };
      const row = (r: LeaderRow) => ({ ...r, value: Number(r.value) });
      return {
        month: new Date(`${j.month as string}T12:00:00+03:00`),
        city: (j.city as string | null) ?? null,
        lists: Object.fromEntries(LEADER_CATS.map((c) => [c, ((j[c] as LeaderRow[]) ?? []).map(row)])) as Leaderboard['lists'],
        mine: Object.fromEntries(LEADER_CATS.map((c) => [c, j.mine?.[c] ? row(j.mine[c] as LeaderRow) : null])) as Leaderboard['mine'],
      };
    },
  });
}
