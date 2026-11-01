import { useSyncExternalStore } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import type { LatLng } from './location';
import { formatTime, istanbulDateKey, type MatchFormat } from './format';
import { useMyPitches } from './queries';
import { tr } from '@/i18n/tr';

// ---------------------------------------------------------------- types (owner_week / owner_match / owner_report, 0061)

export interface OwnerMatchRow {
  id: string; startsAt: Date; endsAt: Date; field: string | null;
  status: 'draft' | 'open' | 'booking' | 'confirmed' | 'played' | 'disputed' | 'cancelled';
  format: MatchFormat; capacity: number; minPlayers: number;
  ownerHosted: boolean; bookedHour: boolean; kadroBende: boolean; fillBy: Date | null;
  seats: number; checkedIn: number; pitchPriceKurus: number; seatPriceKurus: number;
  /** I opened it (0070). */
  organizer: { id: string; name: string; phone: string | null; attendancePct: number | null } | null;
}

export interface OwnerPlayer { id: string; name: string; status: 'reserved' | 'checked_in' | 'no_show'; checkinMethod: string | null; isOrganizer: boolean; bench: boolean }
export interface OwnerMatch extends OwnerMatchRow { pitchId: string; pitchName: string; players: OwnerPlayer[] }
export interface OwnerWeek { fields: string[]; verified: boolean; isPartner: boolean; lastPriceKurus: number | null; matches: OwnerMatchRow[] }
export interface OwnerReport { month: string; played: number; players: number }
export interface PitchTeam {
  iAmSahip: boolean;
  owners: { userId: string; name: string; role: 'sahip' | 'yonetici'; me: boolean }[];
  claims: { userId: string; name: string; note: string | null; createdAt: string }[];
}

const toRow = <T extends OwnerMatchRow>(r: Record<string, unknown>): T => ({
  ...(r as unknown as T), startsAt: new Date(r.startsAt as string), endsAt: new Date(r.endsAt as string),
  fillBy: r.fillBy ? new Date(r.fillBy as string) : null,
});

// ---------------------------------------------------------------- which pitch the owner screens show

let ownerPitchId: string | undefined;
const listeners = new Set<() => void>();
export const setOwnerPitchId = (id: string) => { ownerPitchId = id; listeners.forEach((l) => l()); };
const subscribe = (on: () => void) => { listeners.add(on); return () => { listeners.delete(on); }; };

// What an owner action just did and what happens next ("3 maç açıldı…"), shown on the owner tabs until closed.
let ownerFlash: string | null = null;
export const setOwnerFlash = (text: string | null) => { ownerFlash = text; listeners.forEach((l) => l()); };
export const useOwnerFlash = () => useSyncExternalStore(subscribe, () => ownerFlash);

/** The server's code → owner copy; create_match's own codes fall back to Maç kur's, then the generic one. */
export const ownerError = (code: string) =>
  tr.ownerMode.errors[code] ?? (tr.create.errors as Record<string, string>)[code] ?? tr.ownerMode.errors.generic;

/**
 * My claimed pitches and the one the owner tabs show (the first, until another is picked). A pending
 * claim works too (10m): what the owner prepares stays hidden from players until it's approved.
 */
export function useOwnerPitch(loc: LatLng) {
  const { data, isError, refetch } = useMyPitches(loc);
  const picked = useSyncExternalStore(subscribe, () => ownerPitchId);
  const pitches = (data ?? []).filter((p) => p.claimStatus === 'verified' || p.claimStatus === 'pending');
  const pitch = pitches.find((p) => p.id === picked) ?? pitches[0];
  return { pitches, pitch, pending: pitch?.claimStatus === 'pending', loading: !data && !isError, isError, refetch };
}

// ---------------------------------------------------------------- queries

export function useOwnerWeek(pitchId: string | undefined, from?: string) {
  return useQuery({
    queryKey: ['owner', 'week', pitchId, from],
    queryFn: async (): Promise<OwnerWeek> => {
      const { data, error } = await supabase.rpc('owner_week', { p_pitch_id: pitchId, p_from: from ?? null });
      if (error) throw error;
      const d = data as Record<string, unknown>;
      return {
        ...(d as unknown as OwnerWeek),
        matches: (d.matches as Record<string, unknown>[]).map((r) => toRow<OwnerMatchRow>(r)),
      };
    },
    enabled: !!pitchId,
  });
}

export function useOwnerMatch(id: string | undefined) {
  return useQuery({
    queryKey: ['owner', 'match', id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('owner_match', { p_match_id: id });
      if (error) throw error;
      return toRow<OwnerMatch>(data as Record<string, unknown>);
    },
    enabled: !!id,
  });
}

export function useOwnerReport(pitchId: string | undefined, month?: string) {
  return useQuery({
    queryKey: ['owner', 'report', pitchId, month],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('owner_report', { p_pitch_id: pitchId, p_month: month ?? null });
      if (error) throw error;
      return data as OwnerReport;
    },
    enabled: !!pitchId,
  });
}

export function usePitchTeam(pitchId: string | undefined) {
  return useQuery({
    queryKey: ['owner', 'team', pitchId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('pitch_team', { p_pitch_id: pitchId });
      if (error) throw error;
      return data as PitchTeam;
    },
    enabled: !!pitchId,
  });
}

// ---------------------------------------------------------------- owner actions

export type OwnerAction =
  | { kind: 'cancelBooking'; matchId: string; reason: 'unavailable' | 'double_booked' }
  | { kind: 'review'; pitchId: string; userId: string; approve: boolean }
  | { kind: 'remove'; pitchId: string; userId: string }
  | { kind: 'arrival'; participantId: string; arrived: boolean }
  | { kind: 'deleteDraft'; matchId: string };

/** One mutation for every owner action; the error message is the server's code (ownerError). */
export function useOwnerAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (a: OwnerAction) => {
      const { data, error } =
        a.kind === 'cancelBooking' ? await supabase.rpc('owner_cancel_booking', { p_match_id: a.matchId, p_reason: a.reason })
        : a.kind === 'review' ? await supabase.rpc('owner_review_claim', { p_pitch_id: a.pitchId, p_user_id: a.userId, p_approve: a.approve })
        : a.kind === 'remove' ? await supabase.rpc('owner_remove', { p_pitch_id: a.pitchId, p_user_id: a.userId })
        : a.kind === 'deleteDraft' ? await supabase.rpc('delete_draft', { p_match_id: a.matchId })
        : await supabase.rpc('organizer_mark_arrival', { p_participant_id: a.participantId, p_arrived: a.arrived });
      if (error) throw new Error(error.message);
      return data as number | null;
    },
    // On failure too: "not_pending", "not_draft"… mean the screen is out of date.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['owner'] });
    },
  });
}

/** What approving a claim publishes (0067): for the app admin and the pitch's Sahip. */
export function useClaimPrepared(pitchId: string, userId: string) {
  return useQuery({
    queryKey: ['owner', 'prepared', pitchId, userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('claim_prepared', { p_pitch_id: pitchId, p_user_id: userId });
      if (error) throw error;
      return data as { hours: number; matches: number; fields: string[]; isPlayer: boolean };
    },
  });
}

/** My latest rejected claim, for owner mode with nothing left to manage. RLS returns only my rows. */
export function useRejectedClaim() {
  return useQuery({
    queryKey: ['owner', 'rejected'],
    queryFn: async () => {
      const { data, error } = await supabase.from('pitch_owners').select('pitches(name)')
        .eq('status', 'rejected').order('created_at', { ascending: false }).limit(1);
      if (error) throw error;
      const row = data[0] as unknown as { pitches: { name: string } | null } | undefined;
      return row ? { pitchName: row.pitches?.name ?? null } : null;
    },
  });
}

/** The unread "Hazırladıkların yayında" notification (0066 publish_drafts), shown once on Bugün. */
export function usePublishedNotice() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['owner', 'published'],
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('id, body')
        .eq('type', 'owner_published').is('read_at', null).order('created_at', { ascending: false }).limit(1);
      if (error) throw error;
      return (data[0] as { id: string; body: string } | undefined) ?? null;
    },
  });
  const dismiss = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owner', 'published'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
  return { notice: query.data, dismiss: (id: string) => dismiss.mutate(id) };
}

// ---------------------------------------------------------------- AI ile maç kur (owner-import edge function, 10n)

/** A match the AI suggests; format and price are left out when the owner didn't say them. */
export interface ProposedMatch { field: string; startsAt: Date; format?: MatchFormat; priceKurus?: number }
export type AiInput = { kind: 'image' | 'sheet' | 'text' | 'audio'; data: string; mime?: string };

/**
 * A photo, Excel/CSV (base64), text or voice recording → suggested matches and what the AI understood.
 * With `current`, the input is a correction to that list and the whole new list comes back. Nothing is
 * saved here. Throws the server's code (tr.ownerMode.ai.errors).
 */
export async function aiMatches(pitchId: string, input: AiInput, current?: ProposedMatch[]): Promise<{ heard: string | null; matches: ProposedMatch[] }> {
  const { data, error } = await supabase.functions.invoke('owner-import', { body: { pitchId, ...input,
    current: current?.map((m) => ({ field: m.field, date: istanbulDateKey(m.startsAt), start: formatTime(m.startsAt), format: m.format, priceKurus: m.priceKurus })) } });
  if (error) {
    const res = (error as { context?: Response }).context;
    const body = res ? await res.json().catch(() => null) : null;
    throw new Error((body as { error?: string } | null)?.error ?? 'generic');
  }
  const out = data as { heard: string | null; matches: { field: string; date: string; start: string; format?: MatchFormat; priceKurus?: number }[] };
  return {
    heard: out.heard,
    matches: out.matches.map(({ date, start, ...m }) => ({ ...m, startsAt: new Date(`${date}T${start}:00+03:00`) }))
      .filter((m) => m.startsAt.getTime() > Date.now()),
  };
}
