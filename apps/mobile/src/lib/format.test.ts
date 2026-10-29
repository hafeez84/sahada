import { formatSeat, inTR, maskPhone, maskPhones, formatPhone, istanbulDateAt, formatTRY, formatTime, formatDayLabel, formatDeadline, formatCountdown, formatDuration, formatKm, pitchRating, seatPriceKurus, publicName, initials, upperTR, pitchNameQuery, timeRange, formatMonthYear, monthGrid, monthOffsetOf, dayOffsetOf, istanbulDateKey, formatDayChip } from './format';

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
  it('builds an Istanbul wall-clock time from day offset + hour', () => {
    expect(istanbulDateAt(1, 21, now).toISOString()).toBe('2026-09-27T18:00:00.000Z');
    // 01:30 Istanbul is still the previous UTC day — must count from the Istanbul date.
    expect(istanbulDateAt(0, 8, new Date('2026-09-25T22:30:00Z')).toISOString()).toBe('2026-09-26T05:00:00.000Z');
  });
  it('builds a Monday-first month grid of day offsets', () => {
    const sep = monthGrid(0, now); // 1 Sep 2026 is a Tuesday
    expect(sep.title).toBe('Eylül 2026');
    expect(sep.cells[0]).toBeNull();
    expect(sep.cells[1]).toEqual({ day: 1, offset: -25 });
    expect(sep.cells.at(-1)).toEqual({ day: 30, offset: 4 });
    const oct = monthGrid(1, now); // 1 Oct is a Thursday
    expect(oct.cells.slice(0, 4)).toEqual([null, null, null, { day: 1, offset: 5 }]);
    expect([monthOffsetOf(4, now), monthOffsetOf(5, now)]).toEqual([0, 1]);
    // 01:30 on 1 Oct in Istanbul is still 30 Sep in UTC: the grid starts in October.
    expect(monthGrid(0, new Date('2026-09-30T22:30:00Z')).cells[3]).toEqual({ day: 1, offset: 0 });
  });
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
  it('km without a fix', () => expect(formatKm(NaN)).toBe(''));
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

describe('formatSeat', () => {
  it('shows free pitches as Ücretsiz', () => {
    expect(formatSeat(0)).toBe('Ücretsiz');
    expect(formatSeat(20000)).toBe('200 ₺');
  });
});

describe('maskPhone', () => {
  it('keeps the operator prefix and last two digits', () => {
    expect(maskPhone('905321234567')).toBe('+90 532 ••• •• 67');
    expect(maskPhone('+90 532 000 00 47')).toBe('+90 532 ••• •• 47');
  });
});

describe('formatPhone', () => {
  it('groups a Turkish number, leaves anything else alone', () => {
    expect(formatPhone('+904220000001')).toBe('+90 422 000 00 01');
    expect(formatPhone('+4930123456')).toBe('+4930123456');
  });
});

describe('maskPhones', () => {
  it('masks every mobile number in text, whatever its prefix and spacing', () => {
    expect(maskPhones('To: +905321234567, from 0532 123 45 68 or 5321234569.'))
      .toBe('To: +90 532 ••• •• 67, from +90 532 ••• •• 68 or +90 532 ••• •• 69.');
    expect(maskPhones('{"phone":"905320000002"}')).toBe('{"phone":"+90 532 ••• •• 02"}');
  });
  it('leaves ids, timestamps and longer digit runs alone', () => {
    const text = '11111111-1111-4111-8111-000000000002 1760187600.123 53212345678 x5321234567 kuruş 15000';
    expect(maskPhones(text)).toBe(text);
  });
});

describe('inTR', () => {
  it('applies vowel harmony and hardening', () => {
    expect(inTR('Malatya')).toBe("Malatya'da");
    expect(inTR('İzmir')).toBe("İzmir'de");
    expect(inTR('Muş')).toBe("Muş'ta");
    expect(inTR('Elazığ')).toBe("Elazığ'da");
    expect(inTR('Tekirdağ')).toBe("Tekirdağ'da");
    expect(inTR('Kahramanmaraş')).toBe("Kahramanmaraş'ta");
  });
});

describe('pitchNameQuery', () => {
  it('keeps the distinctive words only', () => {
    expect(pitchNameQuery('Yıldız Halı Saha')).toBe('yıldız');
    expect(pitchNameQuery('KAYISI ARENA HALI SAHASI')).toBe('kayısı arena');
    expect(pitchNameQuery('Kapalı Halı Saha ve Spor Tesisi')).toBe('');
    expect(pitchNameQuery('Ab')).toBe('');
  });
});

describe('timeRange', () => {
  it('spans the chosen duration, past midnight too', () => {
    expect(timeRange(21)).toBe('21:00–22:00');
    expect(timeRange(21, 90)).toBe('21:00–22:30');
    expect(timeRange(23, 120)).toBe('23:00–01:00');
  });
});

describe('formatMonthYear', () => {
  it('uses Istanbul time', () => {
    expect(formatMonthYear(new Date('2026-10-31T22:30:00Z'))).toBe('Kasım 2026');
  });
});

describe('pitchRating', () => {
  it('prefers our players, falls back to Google, else none', () => {
    expect(pitchRating({ ratingAvg: 4.25, ratingCount: 3, googleRating: 4.4, googleRatingCount: 59 })).toEqual({ avg: 4.25, text: '4,3', count: 3, google: false });
    expect(pitchRating({ ratingAvg: null, ratingCount: 0, googleRating: 4.4, googleRatingCount: 59 })).toEqual({ avg: 4.4, text: '4,4', count: 59, google: true });
    expect(pitchRating({ ratingCount: 0, googleRating: null, googleRatingCount: 0 })).toBeNull();
  });
});

describe('owner day helpers', () => {
  // Wed 28 Oct 2026, 23:30 in Istanbul (20:30 UTC): Istanbul is already a day ahead of UTC midnight edge cases.
  const now = new Date('2026-10-28T20:30:00Z');
  it('counts Istanbul days', () => {
    expect(dayOffsetOf(new Date('2026-10-28T21:30:00Z'), now)).toBe(1); // 00:30 Thursday in Istanbul
    expect(dayOffsetOf(new Date('2026-10-28T05:00:00Z'), now)).toBe(0);
  });
  it('keys and chips', () => {
    expect(istanbulDateKey(new Date('2026-10-28T21:30:00Z'))).toBe('2026-10-29');
    expect(formatDayChip(0, now)).toEqual({ day: 'Bugün', date: '28' });
    expect(formatDayChip(3, now)).toEqual({ day: 'Cmt', date: '31' });
  });
});
