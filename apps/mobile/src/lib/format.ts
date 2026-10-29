// Money is integer kuruş everywhere. Format only at the UI edge.
export function formatTRY(kurus: number): string {
  const negative = kurus < 0;
  const abs = Math.abs(Math.round(kurus));
  const lira = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = String(lira).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const text = rest === 0 ? grouped : `${grouped},${String(rest).padStart(2, '0')}`;
  return `${negative ? '−' : ''}${text} ₺`;
}

// Turkey is UTC+3 all year (no DST since 2016). Shift to Istanbul wall-clock and read UTC fields.
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

const ist = (d: Date) => new Date(d.getTime() + ISTANBUL_OFFSET_MS);
const istDayNumber = (d: Date) => Math.floor(ist(d).getTime() / DAY_MS);

/** Istanbul wall-clock `hour`:00 on the day `dayOffset` days after `now`'s Istanbul date. */
export const istanbulDateAt = (dayOffset: number, hour: number, now: Date = new Date()) =>
  new Date((istDayNumber(now) + dayOffset) * DAY_MS + hour * 3600e3 - ISTANBUL_OFFSET_MS);

/** Monday-first grid of the Istanbul month `monthOffset` months after now's; each day is its offset from today, null pads week one. */
export function monthGrid(monthOffset: number, now: Date = new Date()) {
  const x = ist(now);
  const first = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + monthOffset, 1));
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const start = first.getTime() / DAY_MS - istDayNumber(now);
  const pad: null[] = Array((first.getUTCDay() + 6) % 7).fill(null);
  return { title: `${MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}`, cells: [...pad, ...Array.from({ length: days }, (_, i) => ({ day: i + 1, offset: start + i }))] };
}

/** How many Istanbul months ahead of now's month the day `dayOffset` days from today falls. */
export function monthOffsetOf(dayOffset: number, now: Date = new Date()) {
  const a = ist(now), b = ist(new Date(now.getTime() + dayOffset * DAY_MS));
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
}

/** One-hour slot label: "21:00–22:00". */
const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
/** "21:00–22:30" for a match starting at hour h lasting `minutes`. */
export const timeRange = (h: number, minutes = 60) => `${hhmm(h * 60)}–${hhmm(h * 60 + minutes)}`;

export function formatTime(d: Date): string {
  const x = ist(d);
  return `${String(x.getUTCHours()).padStart(2, '0')}:${String(x.getUTCMinutes()).padStart(2, '0')}`;
}

/** "1 Ekim" */
export function formatDate(d: Date): string {
  const x = ist(d);
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
}

/** Istanbul days from now's date to d's (0 = today). */
export const dayOffsetOf = (d: Date, now: Date = new Date()) => istDayNumber(d) - istDayNumber(now);

/** Istanbul calendar date "2026-10-29" (what the AI import speaks). */
export const istanbulDateKey = (d: Date) => ist(d).toISOString().slice(0, 10);

const WEEKDAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
/** A day chip: "Bugün" or "Per", and the day of the month. */
export const formatDayChip = (dayOffset: number, now: Date = new Date()) => {
  const d = istanbulDateAt(dayOffset, 12, now);
  return { day: dayOffset === 0 ? 'Bugün' : WEEKDAYS_SHORT[ist(d).getUTCDay()], date: String(ist(d).getUTCDate()) };
};

/** "Bugün", "Yarın", weekday within 6 days ("Perşembe"), else "1 Ekim". */
export function formatDayLabel(d: Date, now: Date = new Date()): string {
  const diff = istDayNumber(d) - istDayNumber(now);
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  if (diff > 1 && diff < 7) return WEEKDAYS[ist(d).getUTCDay()];
  return formatDate(d);
}

/** "Bugün 20:00" */
export const formatDayTime = (d: Date, now: Date = new Date()) => `${formatDayLabel(d, now)} ${formatTime(d)}`;

/** Join deadline: "17:00" when it falls today, "yarın 18:00" / "salı 18:00" otherwise. */
export const formatDeadline = (d: Date, now: Date = new Date()) => {
  const label = formatDayLabel(d, now);
  return label === 'Bugün' ? formatTime(d) : `${lowerTR(label)} ${formatTime(d)}`;
};

/** "Perşembe, 1 Ekim" */
/** "Ekim 2026" — when someone joined. */
export const formatMonthYear = (d: Date) => `${MONTHS[ist(d).getUTCMonth()]} ${ist(d).getUTCFullYear()}`;
export const formatLongDate = (d: Date) => `${WEEKDAYS[ist(d).getUTCDay()]}, ${formatDate(d)}`;

/** "Perşembe 1 Ekim, 21:00" — no comma after the weekday, unlike formatLongDate. */
export const formatLongDateTime = (d: Date) => `${WEEKDAYS[ist(d).getUTCDay()]} ${formatDate(d)}, ${formatTime(d)}`;

/** "1:47:12" */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** "4 sa 12 dk" / "45 dk" */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h === 0 ? `${m} dk` : `${h} sa ${m} dk`;
}

/** Seat price for display: free pitches (0) read "Ücretsiz". */
export const formatSeat = (kurus: number) => (kurus === 0 ? 'Ücretsiz' : formatTRY(kurus));

/** "1,2 km"; NaN (no position fix, see shownKm in lib/location) reads "" so lists drop it. */
export const formatKm = (km: number) => (Number.isNaN(km) ? '' : `${km.toFixed(1).replace('.', ',')} km`);

type Rated = { ratingAvg?: number | null; ratingCount?: number; googleRating?: number | null; googleRatingCount?: number };
/** Our players' rating once anyone rated the pitch, else Google's (0057); text is "4,4". */
export function pitchRating(p: Rated): { avg: number; text: string; count: number; google: boolean } | null {
  const [avg, count, google] = p.ratingCount && p.ratingAvg != null ? [p.ratingAvg, p.ratingCount, false]
    : p.googleRatingCount && p.googleRating != null ? [p.googleRating, p.googleRatingCount, true] : [null, 0, false];
  return avg == null ? null : { avg, text: avg.toFixed(1).replace('.', ','), count, google };
}

export const FORMAT_LABEL = { '5v5': "5'e 5", '6v6': "6'ya 6", '7v7': "7'ye 7", '8v8': "8'e 8" } as const;
export type MatchFormat = keyof typeof FORMAT_LABEL;
export const FORMAT_CAPACITY: Record<MatchFormat, number> = { '5v5': 10, '6v6': 12, '7v7': 14, '8v8': 16 };

/** ceil(pitch / capacity) rounded UP to the next 5 ₺ — same rule as create_match() in SQL. */
export const seatPriceKurus = (pitchPriceKurus: number, capacity: number) =>
  Math.ceil(Math.ceil(pitchPriceKurus / capacity) / 500) * 500;

// Turkish casing. The only letters the default (en) mapping gets wrong are the dotted/dotless i,
// and Hermes ignores the locale argument of toLocaleUpperCase, so map those two by hand.
export const upperTR = (s: string) => s.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
export const lowerTR = (s: string) => s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();

/** Locative suffix with vowel harmony and consonant hardening: "İzmir'de", "Ankara'da", "Muş'ta". */
export function inTR(place: string): string {
  const w = lowerTR(place);
  const lastVowel = [...w].reverse().find((c) => 'aıoueiöü'.includes(c)) ?? 'a';
  const v = 'aıou'.includes(lastVowel) ? 'a' : 'e';
  const d = 'çfhkpsşt'.includes(w[w.length - 1]) ? 't' : 'd';
  return `${place}'${d}${v}`;
}

/** "905321234567" (or "0532 123 45 67") -> "+90 532 ••• •• 67" */
export const maskPhone = (phone: string) => {
  const d = phone.replace(/\D/g, '').slice(-10);
  return `+90 ${d.slice(0, 3)} ••• •• ${d.slice(-2)}`;
};

// A Turkish mobile number inside free text: +90 / 90 / 0 / no prefix, digits grouped by spaces or not.
const MOBILE = /(?:\+?\b90\s?|\b0\s?|\b)5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}\b/g;
/** Masks every mobile number in free text, e.g. crash reports before they leave the phone. */
export const maskPhones = (text: string) => text.replace(MOBILE, maskPhone);

/** A pitch's number for reading: "+904220000001" -> "+90 422 000 00 01" (anything else as stored). */
export const formatPhone = (e164: string) => e164.replace(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/, '+90 $1 $2 $3 $4');

/** "Mert K." */
export const publicName = (first: string, last: string) => `${first} ${upperTR(last.charAt(0))}.`;
export const initials = (first: string, last: string) => upperTR(`${first.charAt(0)}${last.charAt(0)}`);

// Words every halı saha name has; matching on them would suggest every pitch in the city.
const GENERIC_PITCH_WORDS = new Set(['halı', 'hali', 'saha', 'sahası', 'sahasi', 'sahaları', 'sahalari', 'sahalar',
  'spor', 'tesis', 'tesisi', 'tesisleri', 'futbol', 'kapalı', 'kapali', 'açık', 'acik', 'merkezi', 'kompleksi', 've']);

/** The distinctive part of a pitch name for duplicate search ("Yıldız Halı Saha" → "yıldız"); '' if too short. */
export function pitchNameQuery(name: string): string {
  const q = name.toLocaleLowerCase('tr').split(/[^\p{L}\p{N}]+/u).filter((w) => w && !GENERIC_PITCH_WORDS.has(w)).join(' ');
  return q.length >= 3 ? q : '';
}
