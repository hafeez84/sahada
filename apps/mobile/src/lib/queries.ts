import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { distanceKm, type LatLng } from './location';
import type { Match, NotificationItem, Pitch } from './types';
import { formatDayLabel, formatDuration, type MatchFormat } from './format';

/** RPC rows are already shaped like `Match`, camelCase — only the date strings need parsing. */
function parseMatch(row: Record<string, unknown>): Match {
  return {
    ...row,
    startsAt: new Date(row.startsAt as string),
    endsAt: new Date(row.endsAt as string),
    joinDeadline: new Date(row.joinDeadline as string),
    bookingDeadline: row.bookingDeadline ? new Date(row.bookingDeadline as string) : undefined,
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
      .channel(`participants:${id}`)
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
      return parseMatch(data as Record<string, unknown>);
    },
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

export function usePitches(loc: LatLng) {
  return useQuery({
    queryKey: ['pitches', loc],
    queryFn: async () => {
      const { data, error } = await supabase.from('pitches').select('*');
      if (error) throw error;
      return (data as Record<string, any>[])
        .map(
          (p): Pitch => ({
            id: p.id,
            name: p.name,
            city: p.city,
            district: p.district ?? '',
            indoor: p.indoor,
            isPartner: p.is_partner,
            pitchCount: p.pitch_count,
            phone: p.phone ?? '',
            lat: p.lat,
            lng: p.lng,
            distanceKm: distanceKm(loc, { lat: p.lat, lng: p.lng }),
          }),
        )
        .sort((a, b) => a.distanceKm - b.distanceKm);
    },
  });
}

/** "Saha ekle": inserts a pending pitch. Allowed directly by the pitches_add RLS policy — no RPC. */
export function useAddPitch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; district: string; indoor: boolean; lat: number; lng: number }) => {
      const { data, error } = await supabase
        .from('pitches')
        .insert({ name: input.name, district: input.district, indoor: input.indoor, lat: input.lat, lng: input.lng })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pitches'] }),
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
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['matches'] }),
  });
}

/** Free for now — see supabase/migrations/0006_free_reserve.sql. Reserves immediately, no payment. */
export function useReserveSeat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (matchId: string) => {
      const { data, error } = await supabase.rpc('reserve_seat', { p_match_id: matchId });
      if (error) throw error;
      return data as string;
    },
    onSuccess: (_data, matchId) => {
      queryClient.invalidateQueries({ queryKey: ['match', matchId] });
      queryClient.invalidateQueries({ queryKey: ['matches'] });
    },
  });
}

export interface CancelPreview {
  refundable: boolean;
  amountKurus: number;
  hoursLeft: number;
}

export function usePreviewCancel(participantId: string | undefined) {
  return useQuery({
    queryKey: ['preview-cancel', participantId],
    queryFn: async (): Promise<CancelPreview> => {
      const { data, error } = await supabase.rpc('preview_cancel', { p_participant_id: participantId }).single();
      if (error) throw error;
      const row = data as { refundable: boolean; amount_kurus: number; hours_left: number };
      return { refundable: row.refundable, amountKurus: row.amount_kurus, hoursLeft: row.hours_left };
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
} as const;

const NOTIFICATION_HREF: Record<keyof typeof NOTIFICATION_KIND, (matchId: string) => string> = {
  match_confirmed: (id) => `/match/${id}`,
  booking_window: (id) => `/match/${id}/booking`,
  match_cancelled: (id) => `/match/${id}`,
  rate_prompt: (id) => `/match/${id}/rate`,
};

function parseNotification(row: {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { match_id?: string };
  read_at: string | null;
  created_at: string;
}): NotificationItem {
  const createdAt = new Date(row.created_at);
  const kind = (NOTIFICATION_KIND as Record<string, NotificationItem['kind']>)[row.type] ?? 'confirmed';
  const matchId = row.data?.match_id;
  const hrefFor = NOTIFICATION_HREF[row.type as keyof typeof NOTIFICATION_KIND];
  return {
    id: row.id,
    kind,
    title: row.title,
    body: row.body,
    time: Date.now() - createdAt.getTime() < 24 * 3600_000 ? formatDuration(Date.now() - createdAt.getTime()) : formatDayLabel(createdAt),
    unread: !row.read_at,
    section: formatDayLabel(createdAt) === 'Bugün' ? 'today' : 'week',
    href: matchId && hrefFor ? hrefFor(matchId) : undefined,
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
