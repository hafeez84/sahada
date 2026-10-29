import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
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

/** Keşfet and Maç kur show what is within this radius of where I am now (0055), whatever the city. */
export const NEAR_KM = 25;

/** A real position fix; FALLBACK_CENTER (the very object) means there is none. */
export const hasFix = (loc: LatLng) => loc !== FALLBACK_CENTER;

/** A server distance worth showing: without a fix it was measured from İstanbul, so NaN (formatKm reads ""). */
export const shownKm = (loc: LatLng, km: number) => (hasFix(loc) ? km : NaN);

/**
 * Where the device is now, falling back to İstanbul (FALLBACK_CENTER). Read again every time the
 * screen comes into focus, so lists follow me instead of where the app was opened: the last known
 * position first (instant), then a fresh fix. Moves under 200 m are ignored so GPS drift doesn't refetch.
 * Permission was already asked on (auth)/permissions; this never prompts.
 */
export function useMyLocation(): LatLng {
  const [loc, setLoc] = useState<LatLng>(FALLBACK_CENTER);

  useFocusEffect(useCallback(() => {
    let active = true;
    const put = (c: Location.LocationObjectCoords | undefined | null) => {
      if (!active || !c) return;
      const next = { lat: Math.round(c.latitude * 1000) / 1000, lng: Math.round(c.longitude * 1000) / 1000 };
      setLoc((cur) => (hasFix(cur) && distanceKm(cur, next) < 0.2 ? cur : next));
    };
    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) return;
      put((await Location.getLastKnownPositionAsync().catch(() => null))?.coords);
      put((await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null))?.coords);
    })();
    return () => {
      active = false;
    };
  }, []));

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
