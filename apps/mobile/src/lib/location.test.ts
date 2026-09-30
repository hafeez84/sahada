import { distanceKm } from './location';

describe('distanceKm', () => {
  it('is 0 for the same point', () => {
    expect(distanceKm({ lat: 38.3552, lng: 38.3095 }, { lat: 38.3552, lng: 38.3095 })).toBe(0);
  });
  it('matches haversine_m() in supabase/migrations/0001_init.sql for the two seeded partner pitches', () => {
    // Kayısı Arena -> Kuzey Park, supabase/seed.sql coordinates. Cross-checked against
    // `select public.haversine_m(38.3552, 38.3095, 38.3621, 38.3012)` -> 1055 m.
    expect(distanceKm({ lat: 38.3552, lng: 38.3095 }, { lat: 38.3621, lng: 38.3012 })).toBeCloseTo(1.1, 1);
  });
});
