import * as SecureStore from 'expo-secure-store';
import { Appearance, Platform, StyleSheet } from 'react-native';

// Design tokens (see design.md). Light: a pale frosted room, soft pastel light
// from the mood or album, white glass, near-black type and dark pills for the
// main action. Dark: a near-black room, the same light glowing deeper, smoky
// glass, soft white type and light pills. Geist, light for big type.

// ---------- Light or dark ----------
// Switching is live: the colours below change in place, every style sheet is
// rebuilt, and the screens are drawn again under a short fade (see _layout).

export type ThemeChoice = 'light' | 'dark' | 'system';
const THEME_KEY = 'tint.theme';

function readChoice(): ThemeChoice {
  try {
    const v = Platform.OS === 'web' ? globalThis.localStorage?.getItem(THEME_KEY) : SecureStore.getItem(THEME_KEY);
    if (v === 'dark' || v === 'system' || v === 'light') return v;
  } catch {}
  return 'light';
}

const resolve = (c: ThemeChoice) => c === 'dark' || (c === 'system' && Appearance.getColorScheme() === 'dark');

// Live bindings: importers always read the current values.
export let themeChoice: ThemeChoice = readChoice();
export let DARK = resolve(themeChoice);
export let blurTint: 'light' | 'dark' = DARK ? 'dark' : 'light';
// True for a moment after switching: things being drawn again start where
// they were (no entrance, same scroll), so only the colours appear to change.
export let redrawing = false;

const pick = <T>(light: T, dark: T) => (DARK ? dark : light);

// Type and lines: near-black on light, soft white on dark.
export const ink = (a: number) => (DARK ? `rgba(242,242,245,${a})` : `rgba(20,20,22,${a})`);
// Frosted surfaces: white glass on light, smoky glass on dark.
export const glass = (a: number) => (DARK ? `rgba(30,30,37,${Math.min(1, a * 1.1)})` : `rgba(255,255,255,${a})`);
// The thin bright edge on glass.
export const rim = (a: number) => (DARK ? `rgba(255,255,255,${(a * 0.11).toFixed(3)})` : `rgba(255,255,255,${a})`);
// The room colour, see-through: fades content into the page.
export const veil = (a: number) => (DARK ? `rgba(15,15,18,${a})` : `rgba(236,236,239,${a})`);

const palette = () => ({
  room: pick('#ECECEF', '#0F0F12'), // the page
  surface: pick('#FFFFFF', '#1D1D22'), // round buttons, chips, fields
  raised: pick('#E2E2E7', '#2A2A31'), // the active tab, pressed things
  cardTop: pick('#FBFBFC', '#1E1E23'),
  cardBottom: pick('#F1F1F4', '#17171B'),
  edge: pick('rgba(255,255,255,0.85)', 'rgba(255,255,255,0.08)'),
  white: pick('#141416', '#F2F2F5'), // the ink: text and the main buttons (the name is older)
  pill: pick('#1C1C1F', '#F2F2F5'), // the main action, the tab lens, picked choices
  onPill: pick('#FFFFFF', '#141416'), // text and icons on it
  pillSoft: pick('#3A3A40', '#D8D8DE'),
  artFallback: pick(['#D6D6DE', '#F3F3F6'], ['#2A2A31', '#3A3A42']) as [string, string],
  copper: ['#FBE3D6', '#F6C2A8', '#EFA287'] as const,
  copperGlow: '#E0896A',
  // Older names, kept so nothing breaks.
  paper: pick('#141416', '#F2F2F5'),
  ink: pick('#ECECEF', '#0F0F12'),
  base: pick('#ECECEF', '#0F0F12'),
  line: ink(0.08),
});
export const colors = palette();

export type Ink = { full: string; normal: string; faint: string; ghost: string; line: string; bg: string; fg: string };

const inks = (): Ink => ({
  full: colors.white,
  normal: ink(0.62),
  faint: ink(0.42),
  ghost: ink(0.16),
  line: ink(0.08),
  bg: colors.room,
  fg: colors.white,
});
// Text in the ink colour, dimmed with opacity.
export const inkOnDark: Ink = inks();
// One theme; the older names point at the same values.
export const inkOnPaper = inkOnDark;
export const dim = inkOnDark;

// Style sheets that follow the theme: made now, made again on every switch.
// Same shape as StyleSheet.create, but takes a function.
const sheets: (() => void)[] = [];
type Styles = Parameters<typeof StyleSheet.create>[0];
export function sheet<S extends Styles>(make: () => S & Styles): Readonly<S> {
  const s = { ...make() } as S;
  sheets.push(() => Object.assign(s, make()));
  return s;
}

// Who wants to know when the theme changes (the root redraws the screens).
let version = 0;
const subs = new Set<() => void>();
export const themeVersion = () => version;
export const onTheme = (l: () => void) => {
  subs.add(l);
  return () => {
    subs.delete(l);
  };
};

function apply(dark: boolean) {
  if (dark === DARK) return;
  DARK = dark;
  blurTint = dark ? 'dark' : 'light';
  Object.assign(colors, palette());
  Object.assign(inkOnDark, inks());
  sheets.forEach((r) => r());
  redrawing = true;
  setTimeout(() => (redrawing = false), 1500);
  version++;
  subs.forEach((l) => l());
}

export function setThemeChoice(v: ThemeChoice) {
  themeChoice = v;
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(THEME_KEY, v);
    else SecureStore.setItem(THEME_KEY, v);
  } catch {}
  apply(resolve(v)); // redraws only when light/dark actually changes
}

// Scroll positions, kept across a redraw.
const scrolls = new Map<string, number>();
export const keepScroll = (id: string, y: number) => scrolls.set(id, y);
export const keptScroll = (id: string) => (redrawing ? (scrolls.get(id) ?? 0) : 0);

// "Match device" follows the phone or computer as it changes.
Appearance.addChangeListener(() => {
  if (themeChoice === 'system') apply(resolve('system'));
});

export const font = {
  light: 'Geist_300Light',
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
};

// Tracking in pixels from em.
export const track = (size: number, em: number) => size * em;

export const ease = {
  out: [0.16, 1, 0.3, 1] as const,
};

export type MoodId = 'chill' | 'happy' | 'focus' | 'energy' | 'mellow' | 'party' | 'latenight';

export type Mood = {
  id: MoodId;
  name: string;
  line: string; // one short line shown under the name
  words: [string, string]; // the featured title, two lines (white, grey)
  color: string; // the mood's light
  deep: string; // darker tone of the same light
  // Substrings matched against an artist's Spotify genres.
  genres: string[];
  // Hours of the day this mood tends to be played (0-23), used as a small boost.
  hours: number[];
};

export const MOODS: Mood[] = [
  {
    id: 'chill',
    words: ['Chill', 'Vibes'],
    name: 'Chill',
    line: 'Slow down. Nothing to prove.',
    color: '#5B8DEF',
    deep: '#1C2A4A',
    genres: [
      'lo-fi',
      'lofi',
      'chill',
      'acoustic',
      'ambient',
      'bedroom',
      'indie folk',
      'soft',
      'bossa',
      'neo soul',
      'dream pop',
      'r&b',
    ],
    hours: [7, 8, 9, 15, 16, 17, 18],
  },
  {
    id: 'happy',
    words: ['Happy', 'Days'],
    name: 'Happy',
    line: 'Windows down, volume up.',
    color: '#FFB547',
    deep: '#4A3417',
    genres: [
      'pop',
      'funk',
      'disco',
      'k-pop',
      'bollywood',
      'filmi',
      'reggae',
      'afrobeats',
      'indie pop',
      'motown',
      'soul',
      'sunshine',
    ],
    hours: [8, 9, 10, 11, 12, 13],
  },
  {
    id: 'focus',
    words: ['Deep', 'Focus'],
    name: 'Focus',
    line: 'Music that stays out of the way.',
    color: '#3FC1A5',
    deep: '#123A33',
    genres: [
      'ambient',
      'classical',
      'instrumental',
      'piano',
      'post-rock',
      'lo-fi',
      'lofi',
      'minimal',
      'soundtrack',
      'electronica',
      'jazz',
      'study',
    ],
    hours: [9, 10, 11, 14, 15, 16],
  },
  {
    id: 'energy',
    words: ['Full', 'Energy'],
    name: 'Energy',
    line: 'For moving fast.',
    color: '#FF5A3C',
    deep: '#4A1A12',
    genres: ['rock', 'metal', 'edm', 'hip hop', 'rap', 'trap', 'drum and bass', 'punk', 'house', 'phonk', 'grime', 'workout'],
    hours: [6, 7, 17, 18, 19],
  },
  {
    id: 'mellow',
    words: ['Mellow', 'Hours'],
    name: 'Mellow',
    line: 'A little heavy, and that is fine.',
    color: '#9A86E8',
    deep: '#2C2547',
    genres: [
      'sad',
      'singer-songwriter',
      'folk',
      'slowcore',
      'emo',
      'acoustic',
      'ballad',
      'indie',
      'piano',
      'ghazal',
      'sufi',
      'chamber',
    ],
    hours: [20, 21, 22, 23],
  },
  {
    id: 'party',
    words: ['Party', 'Mode'],
    name: 'Party',
    line: 'Everyone in the room, at once.',
    color: '#FF4FA3',
    deep: '#4A1530',
    genres: [
      'dance',
      'house',
      'edm',
      'reggaeton',
      'hip hop',
      'pop',
      'disco',
      'techno',
      'afrobeats',
      'punjabi',
      'bhangra',
      'latin',
    ],
    hours: [20, 21, 22, 23, 0, 1],
  },
  {
    id: 'latenight',
    words: ['Late', 'Night'],
    name: 'Late night',
    line: 'After everyone has gone to sleep.',
    color: '#6A5CFF',
    deep: '#1E1A4D',
    genres: [
      'r&b',
      'synthwave',
      'trip hop',
      'darkwave',
      'deep house',
      'jazz',
      'neo soul',
      'downtempo',
      'night',
      'alternative r&b',
      'shoegaze',
      'chillwave',
    ],
    hours: [22, 23, 0, 1, 2, 3],
  },
];

export const moodById = (id: MoodId) => MOODS.find((m) => m.id === id) ?? MOODS[0];

export const withAlpha = (hex: string, alpha: number) => {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
};

// ---------- Mood colour sets ----------
// Every mood has a colour. These are the sets you can pick from; the chosen
// one is written into MOODS so everything that reads a mood's colour follows.

export type MoodSetId = 'classic' | 'pastel' | 'earth' | 'neon';
type Tones = Record<MoodId, [string, string]>; // colour, deep

export const MOOD_SETS: { id: MoodSetId; name: string; line: string; tones: Tones }[] = [
  {
    id: 'classic',
    name: 'Classic',
    line: 'Clear, bright colours.',
    tones: {
      chill: ['#5B8DEF', '#1C2A4A'],
      happy: ['#FFB547', '#4A3417'],
      focus: ['#3FC1A5', '#123A33'],
      energy: ['#FF5A3C', '#4A1A12'],
      mellow: ['#9A86E8', '#2C2547'],
      party: ['#FF4FA3', '#4A1530'],
      latenight: ['#6A5CFF', '#1E1A4D'],
    },
  },
  {
    id: 'pastel',
    name: 'Pastel',
    line: 'Soft and light.',
    tones: {
      chill: ['#8FB8F2', '#2B3A55'],
      happy: ['#FFD27F', '#55432A'],
      focus: ['#86D9C4', '#1E4A40'],
      energy: ['#FF9177', '#55281F'],
      mellow: ['#C1B3F2', '#3A3357'],
      party: ['#FF9CCB', '#552A3E'],
      latenight: ['#9C93FF', '#2A2659'],
    },
  },
  {
    id: 'earth',
    name: 'Earth',
    line: 'Muted, natural tones.',
    tones: {
      chill: ['#6E9C9F', '#1F3233'],
      happy: ['#E3A857', '#4A3418'],
      focus: ['#7FA36B', '#243320'],
      energy: ['#C8553D', '#3F1A12'],
      mellow: ['#A38BA8', '#342A36'],
      party: ['#D9725E', '#45221C'],
      latenight: ['#4E5D8C', '#1A1F33'],
    },
  },
  {
    id: 'neon',
    name: 'Neon',
    line: 'Loud and electric.',
    tones: {
      chill: ['#00B4F0', '#002B3A'],
      happy: ['#FFD400', '#403A00'],
      focus: ['#00E39A', '#003D27'],
      energy: ['#FF2E2E', '#400B0B'],
      mellow: ['#B266FF', '#2B1840'],
      party: ['#FF00C8', '#400033'],
      latenight: ['#5A2EFF', '#170B40'],
    },
  },
];

export function applyMoodSet(id: MoodSetId) {
  const set = MOOD_SETS.find((s) => s.id === id) ?? MOOD_SETS[0];
  for (const m of MOODS) [m.color, m.deep] = set.tones[m.id];
}

// The "Describe a vibe" card: pastel on light, the mood glowing deep on dark.
export const vibeColours = (m: { color: string; deep: string }): [string, string, string] =>
  DARK ? [m.color, m.deep, '#141418'] : [m.color, '#F7A8C4', '#FFC58A'];
