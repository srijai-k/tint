import { useSyncExternalStore } from 'react';

// The living light behind every screen. One palette of three colours
// (from the album art when something plays, otherwise from the mood) and
// whether the room is lit (paper) or dark (the player).

export type Palette = [string, string, string];
type AuraState = { palette: Palette; dark: boolean; source: 'mood' | 'art' };

let state: AuraState = { palette: ['#5B8DEF', '#1C2A4A', '#9A86E8'], dark: false, source: 'mood' };
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

let moodPalette: Palette = state.palette;
let artPalette: Palette | null = null;

function apply() {
  const palette = artPalette ?? moodPalette;
  const source = artPalette ? 'art' : 'mood';
  if (palette.join() === state.palette.join() && source === state.source) return;
  state = { ...state, palette, source };
  emit();
}

export function setMoodPalette(p: Palette) {
  moodPalette = p;
  apply();
}

// null when nothing is playing: the light goes back to the mood.
export function setArtPalette(p: Palette | null) {
  artPalette = p;
  apply();
}

export function setDark(dark: boolean) {
  if (dark === state.dark) return;
  state = { ...state, dark };
  emit();
}

export const useAura = () =>
  useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => state,
    () => state,
  );
