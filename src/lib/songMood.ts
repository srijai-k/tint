import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { TINT_API_URL } from './config';
import type { Track } from './taste';
import { MOODS, type MoodId } from './theme';

// A song's real mood, looked up once by Tint's helper server (it checks what the
// song is actually like) and kept on this device. Until the answer arrives, or
// if it cannot be had, Tint's own guess from the sound is used.

type Found = { mood: MoodId; why: string };
const KEY = 'tint.songmood.v1';
const ids = new Set<string>(MOODS.map((m) => m.id));

let known: Record<string, Found> = {};
const unsent = new Set<string>(); // found on this device, not yet synced
const asking = new Set<string>();
const failed = new Set<string>();
const subs = new Set<() => void>();
const tell = () => subs.forEach((l) => l());

const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) known = { ...(JSON.parse(raw) as Record<string, Found>), ...known };
    tell();
  })
  .catch(() => {});

let saving: ReturnType<typeof setTimeout> | null = null;
const save = () => {
  if (saving) clearTimeout(saving);
  saving = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(known)).catch(() => {}), 500);
};

// Demo songs are made up: nothing to look up.
const askable = (t: Track) => !!TINT_API_URL && !t.uri.startsWith('demo:') && !failed.has(t.id);

async function lookUp(track: Track) {
  const id = track.id;
  if (!askable(track) || known[id] || asking.has(id)) return;
  asking.add(id);
  try {
    await loaded;
    if (known[id]) return;
    const q = new URLSearchParams({ title: track.name, artists: track.artists.map((a) => a.name).join(', ') });
    const res = await fetch(`${TINT_API_URL.replace(/\/$/, '')}/song-mood?${q}`);
    if (!res.ok) throw new Error(String(res.status));
    const r = (await res.json()) as { mood?: string; why?: string };
    if (!r.mood || !ids.has(r.mood)) throw new Error('no mood');
    known = { ...known, [id]: { mood: r.mood as MoodId, why: r.why ?? '' } };
    unsent.add(id);
    save();
    tell();
  } catch {
    failed.add(id); // not again this session
    tell();
  } finally {
    asking.delete(id);
  }
}

// Many songs at once (for recaps): 25 per request, one request at a time.
// onProgress gets how many are still unknown.
let batching = false;
export async function lookUpMany(songs: { id: string; name: string; artists: string[] }[], onProgress?: (left: number) => void) {
  await loaded;
  if (!TINT_API_URL || batching) return;
  batching = true;
  try {
    const todo = songs.filter((s, i, a) => !known[s.id] && !failed.has(s.id) && a.findIndex((x) => x.id === s.id) === i);
    for (let i = 0; i < todo.length; i += 25) {
      onProgress?.(todo.length - i);
      const part = todo.slice(i, i + 25);
      const res = await fetch(`${TINT_API_URL.replace(/\/$/, '')}/song-moods`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ songs: part.map((s) => ({ title: s.name, artists: s.artists.join(', ') })) }),
      }).catch(() => null);
      const r = res?.ok ? ((await res.json()) as { moods: ({ mood?: string; why?: string } | null)[] }) : null;
      if (!r) break; // try again another time
      part.forEach((s, k) => {
        const m = r.moods[k];
        if (m?.mood && ids.has(m.mood)) {
          known = { ...known, [s.id]: { mood: m.mood as MoodId, why: m.why ?? '' } };
          unsent.add(s.id);
        }
      });
      save();
      tell();
    }
  } finally {
    batching = false;
    onProgress?.(0);
  }
}

// What is known so far about a song's mood (no lookup).
export const knownMood = (id: string): MoodId | null => known[id]?.mood ?? null;

// Changes whenever a mood becomes known, so screens can recount.
export function useMoodsVersion() {
  return useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => known,
    () => known,
  );
}

// Look up songs before they play (the next few in the playlist), so their
// mood is ready the moment they start.
export function prefetchMoods(tracks: Track[]) {
  for (const t of tracks) if (!known[t.id]) lookUp(t);
}

// The looked-up mood for this song; 'pending' while it is being looked up;
// null when it cannot be (demo songs, or the lookup failed).
export function useSongMood(track: Track | undefined): Found | 'pending' | null {
  const found = useSyncExternalStore<Found | 'pending' | null>(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => (track ? (known[track.id] ?? (askable(track) ? 'pending' : null)) : null),
    () => null,
  );
  useEffect(() => {
    if (track && found === 'pending') lookUp(track);
  }, [track, found]);
  return found;
}

// ---- Sync: a mood found on one device is known on all of them ----
export async function moodsForSync(all: boolean): Promise<Record<string, Found>> {
  await loaded;
  const list = all ? Object.keys(known) : [...unsent];
  unsent.clear();
  return Object.fromEntries(list.map((id) => [id, known[id]]));
}
export function addSyncedMoods(remote: Record<string, { mood: string; why?: string }>) {
  let any = false;
  for (const [id, m] of Object.entries(remote ?? {})) {
    if (known[id] || !m?.mood || !ids.has(m.mood)) continue;
    known = { ...known, [id]: { mood: m.mood as MoodId, why: m.why ?? '' } };
    any = true;
  }
  if (any) {
    save();
    tell();
  }
}
