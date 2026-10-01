import { useSyncExternalStore } from 'react';

// CreateMatch and its PitchPicker sub-route are separate screens (PitchPicker is pushed on top
// and CreateMatch stays mounted underneath), so the chosen pitch needs to live outside either
// component — same minimal external-store shape as exploreFilters.ts.
let selectedPitchId: string | undefined;
const listeners = new Set<() => void>();

export function setSelectedPitchId(id: string | undefined) {
  selectedPitchId = id;
  listeners.forEach((l) => l());
}

export function useSelectedPitchId(): string | undefined {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => selectedPitchId,
  );
}
