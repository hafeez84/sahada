import { formatTRY, formatTime, formatDayLabel, formatDeadline, formatCountdown, formatDuration, formatKm, seatPriceKurus, publicName, initials, upperTR } from './format';

describe('formatTRY', () => {
  it('formats whole lira without decimals', () => {
    expect(formatTRY(1500)).toBe('15 ₺');
    expect(formatTRY(280000)).toBe('2.800 ₺');
    expect(formatTRY(123456700)).toBe('1.234.567 ₺');
  });
  it('formats kuruş with a comma', () => {
    expect(formatTRY(1250)).toBe('12,50 ₺');
    expect(formatTRY(5)).toBe('0,05 ₺');
  });
});

describe('dates (Europe/Istanbul, UTC+3)', () => {
  const now = new Date('2026-09-26T09:00:00Z'); // Saturday 12:00 in Istanbul
  it('formats time in Istanbul', () => {
    expect(formatTime(new Date('2026-09-26T17:00:00Z'))).toBe('20:00');
  });
  it('labels today, tomorrow, weekday and date', () => {
    expect(formatDayLabel(new Date('2026-09-26T17:00:00Z'), now)).toBe('Bugün');
    expect(formatDayLabel(new Date('2026-09-27T18:00:00Z'), now)).toBe('Yarın');
    expect(formatDayLabel(new Date('2026-10-01T18:00:00Z'), now)).toBe('Perşembe');
    expect(formatDayLabel(new Date('2026-10-10T18:00:00Z'), now)).toBe('10 Ekim');
  });
  it('treats 23:30 UTC as the next Istanbul day', () => {
    expect(formatDayLabel(new Date('2026-09-26T21:30:00Z'), now)).toBe('Yarın');
  });
});

describe('durations', () => {
  it('countdown', () => expect(formatCountdown((1 * 3600 + 47 * 60 + 12) * 1000)).toBe('1:47:12'));
  it('duration', () => {
    expect(formatDuration((4 * 60 + 12) * 60000)).toBe('4 sa 12 dk');
    expect(formatDuration(45 * 60000)).toBe('45 dk');
  });
});

describe('misc', () => {
  it('km', () => expect(formatKm(1.2)).toBe('1,2 km'));
  it('seat price rounds up to 5 ₺', () => {
    expect(seatPriceKurus(280000, 14)).toBe(20000);
    expect(seatPriceKurus(280000, 12)).toBe(23500);
  });
  it('uppercases the Turkish way', () => {
    expect(upperTR('Yakındaki maçlar')).toBe('YAKINDAKİ MAÇLAR');
    expect(upperTR('Yerini ayır')).toBe('YERİNİ AYIR');
  });
  it('qualifies a join deadline that is not today', () => {
    const now = new Date('2026-09-26T09:00:00Z');
    expect(formatDeadline(new Date('2026-09-26T14:00:00Z'), now)).toBe('17:00');
    expect(formatDeadline(new Date('2026-09-27T15:00:00Z'), now)).toBe('yarın 18:00');
  });
  it('public name and initials (Turkish casing)', () => {
    expect(publicName('Mert', 'kaya')).toBe('Mert K.');
    expect(initials('selim', 'çelik')).toBe('SÇ');
    expect(initials('ilker', 'ışık')).toBe('İI');
  });
});
