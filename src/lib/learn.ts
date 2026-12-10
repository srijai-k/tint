import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { Track } from './taste';
import type { MoodId } from './theme';

// Tint learns from what you do with its playlists, on this device only:
// - skipping a song early counts against it (more so for the moods it was in)
// - letting a song play to the end counts a little in its favour
// - liking or disliking it counts a lot; a disliked song never comes back

type Memory = {
  tracks: Record<string, number>;
  artists: Record<string, number>;
  moods: Partial<Record<MoodId, Record<string, number>>>;
  ratings: Record<string, 1 | -1>;
  liked?: Record<string, { t: Track; at: number }>; // the songs you hearted, for Liked songs
  offVibe?: OffVibe[]; // songs you said did not fit what you asked for, newest first
  rated?: Record<string, number>; // when each like or dislike was last changed (for sync)
};

export type OffVibe = { id: string; name: string; artists: string[]; vibe: string; at: number };

const KEY = 'tint.learn.v1';
let mem: Memory = { tracks: {}, artists: {}, moods: {}, ratings: {} };
let context: MoodId[] = [];
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const subs = new Set<() => void>();

export const loadLearning = AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) mem = { tracks: {}, artists: {}, moods: {}, ratings: {}, ...(JSON.parse(raw) as Partial<Memory>) };
    likedList = Object.values(mem.liked ?? {}).sort((a, b) => b.at - a.at);
    subs.forEach((s) => s());
  })
  .catch(() => {});

// Hearted songs, newest first (kept as one list so screens can subscribe to it).
let likedList: { t: Track; at: number }[] = [];

function changed() {
  likedList = Object.values(mem.liked ?? {}).sort((a, b) => b.at - a.at);
  subs.forEach((s) => s());
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    AsyncStorage.setItem(KEY, JSON.stringify(mem)).catch(() => {});
  }, 1200);
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function bump(t: Track, track: number, artist: number, mood: number) {
  mem.tracks[t.id] = clamp((mem.tracks[t.id] ?? 0) + track, -6, 6);
  for (const a of t.artists.slice(0, 2)) if (a.id) mem.artists[a.id] = clamp((mem.artists[a.id] ?? 0) + artist, -6, 6);
  for (const m of context) {
    const row = (mem.moods[m] ??= {});
    row[t.id] = clamp((row[t.id] ?? 0) + mood, -6, 6);
  }
  changed();
}

// The moods of the playlist that is playing, so feedback is filed under them.
export function setLearnContext(moods: MoodId[]) {
  context = moods;
}

// Someone pressed next. Early skips say "not this", late ones say little.
export function noteSkip(t: Track, fraction: number) {
  if (fraction < 0.35) bump(t, -1, -0.25, -1.2);
}

// A song ended on its own (or was nearly done). Reported once per play.
const recentlyEnded = new Map<string, number>();
export function noteEnded(t: Track, fraction: number) {
  if (fraction < 0.85) return;
  const last = recentlyEnded.get(t.id) ?? 0;
  if (Date.now() - last < 5 * 60 * 1000) return;
  recentlyEnded.set(t.id, Date.now());
  bump(t, 0.35, 0.1, 0.4);
}

// "Not this vibe": the song is fine, just wrong for what you asked. It
// counts strongly against it for these moods (not everywhere), a little
// against the artist, and is kept so the picker hears about it.
export function noteOffVibe(t: Track, vibe: string) {
  bump(t, -0.8, -0.3, -3);
  mem.offVibe = [
    { id: t.id, name: t.name, artists: t.artists.map((a) => a.name), vibe: vibe.slice(0, 80), at: Date.now() },
    ...(mem.offVibe ?? []).filter((x) => x.id !== t.id),
  ].slice(0, 60);
  changed();
}
export const offVibeList = (): OffVibe[] => mem.offVibe ?? [];

export function rate(t: Track, r: 1 | -1 | 0) {
  const before = mem.ratings[t.id] ?? 0;
  if (before === r) return;
  // Undo the old rating before applying the new one.
  const d = r - before;
  bump(t, d * 3, d * 0.8, d * 1.5);
  if (r) mem.ratings[t.id] = r;
  else delete mem.ratings[t.id];
  mem.liked ??= {};
  if (r === 1) {
    const { id, uri, name, artists, album, image, url, durationMs, year, tint } = t;
    mem.liked[t.id] = { t: { id, uri, name, artists, album, image, url, durationMs, year, tint }, at: Date.now() };
  } else delete mem.liked[t.id];
  (mem.rated ??= {})[t.id] = Date.now();
  changed();
}

// Songs you said no to, newest knowledge first (for telling the picker).
export const dislikedIds = () => Object.keys(mem.ratings).filter((id) => mem.ratings[id] === -1);
export const ratingOf = (id: string): 1 | -1 | 0 => mem.ratings[id] ?? 0;

export function useRating(id: string | undefined): 1 | -1 | 0 {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => (id ? ratingOf(id) : 0),
    () => 0,
  );
}

export function useHearted() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => likedList,
    () => likedList,
  );
}

// How much what you did should move a song up (+) or down (-) for these moods.
// Roughly -4..+3; a disliked song is -Infinity.
export function learnedBoost(t: Track, moods: MoodId[]): number {
  if (mem.ratings[t.id] === -1) return -Infinity;
  const track = mem.tracks[t.id] ?? 0;
  const artist = t.artists.reduce((s, a) => s + (mem.artists[a.id] ?? 0), 0) / Math.max(1, t.artists.length);
  const mood = moods.reduce((s, m) => s + (mem.moods[m]?.[t.id] ?? 0), 0) / Math.max(1, moods.length);
  return clamp(track * 0.35 + artist * 0.25 + mood * 0.45, -4, 3);
}

// Songs you liked (or kept playing) in playlists for these moods: examples of
// what the mood sounds like to you.
export function examplesFor(moods: MoodId[]): string[] {
  const ids = new Set<string>();
  for (const m of moods) for (const [id, v] of Object.entries(mem.moods[m] ?? {})) if (v >= 1.2) ids.add(id);
  for (const id of [...ids]) if (mem.ratings[id] === -1) ids.delete(id);
  return [...ids];
}

// ---- Sync: the same likes, dislikes and "not this vibe" songs on every device ----

export type SyncedRating = { r: 1 | -1 | 0; at: number; t?: Track };

export const watchLearning = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export function ratingsForSync(): Record<string, SyncedRating> {
  const out: Record<string, SyncedRating> = {};
  for (const [id, at] of Object.entries(mem.rated ?? {})) out[id] = { r: mem.ratings[id] ?? 0, at, t: mem.liked?.[id]?.t };
  return out;
}

// Changes made on another device, where they are newer than this one's.
export function applySyncedRatings(remote: Record<string, SyncedRating>) {
  let any = false;
  for (const [id, x] of Object.entries(remote ?? {})) {
    if (!x || (mem.rated?.[id] ?? 0) >= x.at) continue;
    const t = x.t ?? ({ id, uri: `spotify:track:${id}`, name: '', artists: [] } as unknown as Track);
    rate(t, x.r);
    mem.rated![id] = x.at;
    if (x.r === 1 && mem.liked?.[id]) mem.liked[id].at = x.at;
    any = true;
  }
  if (any) changed();
}

export function applySyncedOffVibe(list: OffVibe[]) {
  if (!Array.isArray(list) || !list.length) return;
  const all = [...list, ...(mem.offVibe ?? [])].sort((a, b) => b.at - a.at);
  const merged = all.filter((x, i) => all.findIndex((y) => y.id === x.id) === i).slice(0, 60);
  if (JSON.stringify(merged) === JSON.stringify(mem.offVibe ?? [])) return;
  mem.offVibe = merged;
  changed();
}
