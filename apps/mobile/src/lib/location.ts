import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

export interface LatLng {
  lat: number;
  lng: number;
}

/** İstanbul (Taksim), the sign-up default city — used when location permission is denied or unavailable. */
export const FALLBACK_CENTER: LatLng = { lat: 41.0369, lng: 28.985 };

/** Great-circle distance in km — mirrors haversine_m() in supabase/migrations/0001_init.sql. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

/**
 * The device's current coordinates, falling back to İstanbul (FALLBACK_CENTER). Permission was already
 * requested on the (auth)/permissions screen, so this only reads whatever the OS already knows.
 */
export function useMyLocation(): LatLng {
  const [loc, setLoc] = useState<LatLng>(FALLBACK_CENTER);

  useEffect(() => {
    let active = true;
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) return;
      const pos = await Location.getLastKnownPositionAsync().catch(() => null);
      const { coords } = pos ?? (await Location.getCurrentPositionAsync().catch(() => ({ coords: null })));
      if (active && coords) setLoc({ lat: coords.latitude, lng: coords.longitude });
    })();
    return () => {
      active = false;
    };
  }, []);

  return loc;
}

/**
 * A position for check-in: a fresh fix within `timeoutMs`, else the last known one if it is under two
 * minutes old (indoor pitches and emulators may never deliver a new fix), else null. The server
 * still checks the distance.
 */
export async function currentPosition(timeoutMs = 10_000): Promise<LatLng | null> {
  const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
  const pos = (await Promise.race([fresh, timeout])) ?? (await Location.getLastKnownPositionAsync({ maxAge: 120_000 }).catch(() => null));
  return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
}
