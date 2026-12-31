import { useSyncExternalStore } from 'react';

// The living light behind every screen. One palette of three colours
// (from the album art when something plays, otherwise from the mood) and
// whether the room is lit (paper) or dark (the player).

export type Palette = [string, string, string];
// `cover`: a small map of the album cover, COVER_GRID x COVER_GRID colours in
// rows from the top left. Null when the cover is not read.
export const COVER_GRID = 4;
type AuraState = { palette: Palette; cover: string[] | null; dark: boolean; source: 'mood' | 'art' };

let state: AuraState = { palette: ['#5B8DEF', '#1C2A4A', '#9A86E8'], cover: null, dark: false, source: 'mood' };
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

let moodPalette: Palette = state.palette;
let artPalette: Palette | null = null;
let artCover: string[] | null = null;

function apply() {
  const palette = artPalette ?? moodPalette;
  const source = artPalette ? 'art' : 'mood';
  const cover = artPalette ? artCover : null;
  if (palette.join() === state.palette.join() && source === state.source && cover?.join() === state.cover?.join()) return;
  state = { ...state, palette, cover, source };
  emit();
}

export function setMoodPalette(p: Palette) {
  moodPalette = p;
  apply();
}

// null when nothing is playing: the light goes back to the mood.
export function setArtPalette(p: Palette | null, cover: string[] | null = null) {
  artPalette = p;
  artCover = cover;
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
