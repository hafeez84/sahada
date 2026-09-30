import { useSyncExternalStore } from 'react';
import type { MatchFilters } from './queries';

// Explore and the Filters sheet are separate routes (expo-router keeps Explore mounted
// underneath the sheet), so the chosen filters need to live outside either component. A plain
// module-level store is the smallest thing that works — no new state-management dependency for
// one shared value.
let state: MatchFilters = {};
const listeners = new Set<() => void>();

export function setExploreFilters(next: MatchFilters) {
  state = next;
  listeners.forEach((l) => l());
}

export function useExploreFilters(): MatchFilters {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => state,
  );
}
