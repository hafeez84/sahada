import { istanbulDateAt } from './format';
import type { Slot } from './owner';

/** Istanbul calendar day of a moment, e.g. "2026-10-21" (no DST in Türkiye: UTC+3). */
export const istanbulDay = (d: Date) => new Date(d.getTime() + 3 * 3600e3).toISOString().slice(0, 10);

/** Hours on the Istanbul day `dayOffset` days from today, sorted by start then field. */
export const slotsOnDay = (slots: Slot[], dayOffset: number, now = new Date()) => {
  const day = istanbulDay(istanbulDateAt(dayOffset, 12, now));
  return slots.filter((s) => istanbulDay(s.startsAt) === day)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime() || a.field.localeCompare(b.field));
};

/** The free hour right after `s` on the same field (a 90/120-minute booking takes both). */
export const nextHour = (slots: Slot[], s: Slot) =>
  slots.find((o) => o.field === s.field && o.startsAt.getTime() === s.endsAt.getTime() && !o.matchId);
