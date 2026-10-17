// Phase 1 mock data. Replaced by Supabase queries in Phase 2+.
import { seatPriceKurus } from './format';
import type { Crew, Match, NotificationItem, Participant, PaymentRow, Person, Pitch } from './types';

const H = 60 * 60 * 1000;
const DAY = 24 * H;
const IST = 3 * H; // Europe/Istanbul is UTC+3 all year

/** Istanbul wall-clock time `hour`:00 on day `dayOffset` from the anchor day. */
function at(dayOffset: number, hour: number): Date {
  const nowIst = Date.now() + IST;
  // Anchor = today, or tomorrow once it's past 16:00 so "tonight's" match is still in the future.
  const anchorDay = Math.floor(nowIst / DAY) + (new Date(nowIst).getUTCHours() >= 16 ? 1 : 0);
  return new Date((anchorDay + dayOffset) * DAY + hour * H - IST);
}
const before = (d: Date, hours: number) => new Date(d.getTime() - hours * H);
const inHours = (hours: number) => new Date(Date.now() + hours * H);

export const people: Record<string, Person> = {
  emre: { id: 'u-emre', firstName: 'Emre', lastName: 'Aydın', verified: true },
  mert: { id: 'u-mert', firstName: 'Mert', lastName: 'Kaya', verified: true },
  burak: { id: 'u-burak', firstName: 'Burak', lastName: 'Yıldız' },
  onur: { id: 'u-onur', firstName: 'Onur', lastName: 'Tan' },
  selim: { id: 'u-selim', firstName: 'Selim', lastName: 'Çelik' },
  can: { id: 'u-can', firstName: 'Can', lastName: 'Demir' },
  kaan: { id: 'u-kaan', firstName: 'Kaan', lastName: 'Arslan' },
  tolga: { id: 'u-tolga', firstName: 'Tolga', lastName: 'Aksoy' },
  deniz: { id: 'u-deniz', firstName: 'Deniz', lastName: 'Kurt' },
  ali: { id: 'u-ali', firstName: 'Ali', lastName: 'Er' },
  umut: { id: 'u-umut', firstName: 'Umut', lastName: 'Sarı' },
  eren: { id: 'u-eren', firstName: 'Eren', lastName: 'Koç' },
};

/** The signed-in user in mock mode. */
export const me: Person = people.mert;

export const pitches: Pitch[] = [
  { id: 'p-kayisi', name: 'Kayısı Arena Halı Saha', city: 'Malatya', district: 'Battalgazi', indoor: true, isPartner: true, pitchCount: 3, distanceKm: 1.2, phone: '+904220000001', lat: 38.3552, lng: 38.3095 },
  { id: 'p-kuzey', name: 'Kuzey Park Halı Saha', city: 'Malatya', district: 'Yeşilyurt', indoor: false, isPartner: false, pitchCount: 2, distanceKm: 2.1, phone: '+904220000002', lat: 38.3621, lng: 38.3012 },
  { id: 'p-vadi', name: 'Yeşil Vadi Halı Saha', city: 'Malatya', district: 'Battalgazi', indoor: true, isPartner: false, pitchCount: 1, distanceKm: 3.8, phone: '+904220000003', lat: 38.3401, lng: 38.3301 },
  { id: 'p-firat', name: 'Fırat Arena', city: 'Malatya', district: 'Yeşilyurt', indoor: false, isPartner: false, pitchCount: 2, distanceKm: 5.0, phone: '+904220000004', lat: 38.3702, lng: 38.2851 },
];

const roster = (list: Person[], organizerId: string, statuses: Partial<Record<string, Participant['status']>> = {}, cash: string[] = []): Participant[] =>
  list.map((p) => ({ person: p, status: statuses[p.id] ?? 'reserved', isOrganizer: p.id === organizerId, cashCollected: cash.includes(p.id) }));

const eleven = [people.emre, people.mert, people.burak, people.onur, people.selim, people.can, people.kaan, people.tolga, people.deniz, people.ali, people.umut];

function build(m: Omit<Match, 'seatPriceKurus' | 'endsAt' | 'serviceFeeKurus'> & { durationH?: number }): Match {
  const { durationH = 1, ...rest } = m;
  return { ...rest, endsAt: new Date(m.startsAt.getTime() + durationH * H), seatPriceKurus: seatPriceKurus(m.pitchPriceKurus, m.capacity), serviceFeeKurus: 1500 };
}

const organizer = { ...people.emre, hostedCount: 12, attendancePct: 97, trusted: true };

export const matches: Match[] = [
  build({
    id: 'm-1', shareCode: '7K2Q', pitch: pitches[0], organizer, startsAt: at(0, 20), format: '7v7', capacity: 14, minPlayers: 12,
    pitchPriceKurus: 280000, joinDeadline: before(at(0, 20), 3), womenOnly: false, status: 'open',
    participants: roster(eleven.filter((p) => p.id !== me.id).concat(people.eren), organizer.id),
  }),
  build({
    id: 'm-2', shareCode: 'Q4NB', pitch: pitches[1], organizer: { ...people.onur, hostedCount: 4, attendancePct: 92, trusted: false },
    startsAt: at(1, 21), format: '6v6', capacity: 12, minPlayers: 10, pitchPriceKurus: 216000, joinDeadline: before(at(1, 21), 3), womenOnly: false,
    keeperWanted: true, status: 'open', participants: roster(eleven.slice(0, 7), people.onur.id),
  }),
  build({
    id: 'm-3', shareCode: 'W8ZP', pitch: pitches[0], organizer, startsAt: at(2, 11), format: '7v7', capacity: 14, minPlayers: 12,
    pitchPriceKurus: 280000, joinDeadline: before(at(2, 11), 3), womenOnly: true, status: 'open', participants: roster([people.deniz, people.ali], people.deniz.id),
  }),
  // mine: confirmed, Thursday at Kuzey Park
  build({
    id: 'm-4', shareCode: 'T2HD', pitch: pitches[1], organizer, startsAt: at(5, 21), format: '6v6', capacity: 12, minPlayers: 10,
    pitchPriceKurus: 216000, joinDeadline: before(at(5, 21), 3), womenOnly: false, status: 'confirmed',
    participants: roster([people.emre, people.mert, people.burak, people.kaan, people.onur, people.selim, people.can, people.tolga, people.deniz, people.ali, people.umut, people.eren], organizer.id,
      { [people.emre.id]: 'checked_in', [people.mert.id]: 'checked_in', [people.burak.id]: 'checked_in' }, [people.emre.id, people.mert.id]),
  }),
  // mine as organizer: booking window open
  build({
    id: 'm-5', shareCode: 'H7RM', pitch: pitches[1], organizer: { ...people.mert, hostedCount: 3, attendancePct: 96, trusted: false },
    startsAt: at(2, 18), format: '7v7', capacity: 14, minPlayers: 12, pitchPriceKurus: 280000, joinDeadline: before(at(2, 18), 3), bookingDeadline: inHours(1.8),
    womenOnly: false, status: 'booking', participants: roster(eleven.concat(people.eren, people.kaan, people.tolga).slice(0, 14), people.mert.id),
  }),
];

export const findMatch = (id?: string) => matches.find((m) => m.id === id) ?? matches[0];
/** Field seats taken; bench seats count apart (like seats_confirmed, 0046). */
export const confirmedCount = (m: Match) => m.participants.filter((p) => (p.status === 'reserved' || p.status === 'checked_in') && !p.bench).length;

export const crews: Crew[] = [
  { id: 'c-1', name: 'Perşembe 21:00 Ekibi', meta: '9 kişi · Kuzey Park · her hafta', members: [people.emre, people.mert, people.burak, people.onur, people.selim], nextMatchId: 'm-4', nextLabel: 'Perşembe 21:00 · 7/12', recurring: true },
  { id: 'c-2', name: 'Pazar Sabah Maçı', meta: '12 kişi · Kayısı Arena', members: [people.can, people.kaan, people.mert, people.tolga], recurring: false },
];

export const notifications: NotificationItem[] = [
  { id: 'n1', kind: 'confirmed', title: 'Maç onaylandı', body: 'Kuzey Park, Perşembe 21:00 · Check-in maçtan 30 dk önce açılır.', time: '12 dk', unread: true, section: 'today', href: '/match/m-4/checkin' },
  { id: 'n2', kind: 'spot', title: "Kayısı Arena'da 1 yer kaldı", body: 'Bugün 20:00 maçına hâlâ katılabilirsin.', time: '1 sa', unread: true, section: 'today', href: '/match/m-1' },
  { id: 'n3', kind: 'booking', title: 'Rezervasyon zamanı', body: "Cumartesi maçın doldu. Sahayı aramak için 1 sa 47 dk'n var.", time: '2 sa', unread: false, section: 'today', href: '/match/m-5/booking' },
  { id: 'n4', kind: 'refund', title: '15 ₺ iade edildi', body: 'Salı 21:00 maçı dolmadığı için iptal edildi.', time: 'Sal', unread: false, section: 'week' },
  { id: 'n5', kind: 'rating', title: 'Takım arkadaşların seni puanladı', body: 'Fair play puanın 4,6 oldu.', time: 'Pzt', unread: false, section: 'week', href: '/profile' },
  { id: 'n6', kind: 'crew', title: 'Emre A. seni ekibe ekledi', body: '"Perşembe 21:00 Ekibi" · 9 kişi', time: 'Pzt', unread: false, section: 'week', href: '/crews' },
];

export const paymentRows: PaymentRow[] = [
  { id: 'pay1', title: 'Kayısı Arena · Bugün 20:00', sub: 'Hizmet bedeli · Kart •••• 2081', amountKurus: 1500, status: 'paid' },
  { id: 'pay2', title: 'Kuzey Park · Perşembe 21:00', sub: 'Hizmet bedeli · Kart •••• 2081', amountKurus: 1500, status: 'paid' },
  { id: 'pay3', title: 'Kuzey Park · Salı 21:00', sub: 'Maç dolmadığı için iade', amountKurus: 1500, status: 'refunded' },
  { id: 'pay4', title: 'Kayısı Arena · 19 Eylül', sub: 'Hizmet bedeli · Kart •••• 2081', amountKurus: 1500, status: 'paid' },
];

export const myLocation = 'Malatya · Battalgazi';
export const pastMatch = { label: 'Salı 21:00 · Kuzey Park', refundKurus: 1500 };

export const myStats = { matches: 18, attendancePct: 96, fairPlay: 4.6, monthsInCity: 3, city: 'Malatya', skills: [4.2, 3.6, 4.5, 4.8] };
