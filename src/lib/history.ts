import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './spotify';

// Everything you play on Spotify, with when you played it, kept on this
// device. Spotify only ever shows the last 50 plays, so Tint copies them
// down often (at launch and every 15 minutes while open) and the history
// grows from then on. It is how Tint knows what you play at which time.

export type Play = {
  id: string;
  name: string;
  artists: string[];
  at: number; // when it was played (ms)
  ms?: number; // how long the song is
  img?: string; // a small cover
};

const KEY = 'tint.history.v1';
const MAX = 10000; // about a year of heavy listening; fits in a browser's storage

let log: Play[] = []; // newest first
export const historyLoaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) log = JSON.parse(raw) as Play[];
  })
  .catch(() => {});

let saving: ReturnType<typeof setTimeout> | null = null;
const save = () => {
  if (saving) clearTimeout(saving);
  saving = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(log)).catch(() => {}), 800);
};

// Adds Spotify "recently played" items ({ track, played_at }).
export function addPlays(items: any[]) {
  const seen = new Set(log.map((p) => `${p.id}@${p.at}`));
  const fresh: Play[] = [];
  for (const it of items ?? []) {
    const t = it?.track;
    const at = Date.parse(it?.played_at ?? '');
    if (!t?.id || !Number.isFinite(at) || seen.has(`${t.id}@${at}`)) continue;
    seen.add(`${t.id}@${at}`);
    const imgs: { url: string; width?: number }[] = t.album?.images ?? [];
    const img =
      [...imgs].sort((a, b) => (a.width ?? 0) - (b.width ?? 0)).find((x) => (x.width ?? 300) >= 200)?.url ?? imgs[0]?.url;
    fresh.push({
      id: t.id,
      name: String(t.name ?? ''),
      artists: (t.artists ?? []).map((a: any) => String(a.name)),
      at,
      ms: Number(t.duration_ms) || undefined,
      img,
    });
  }
  if (!fresh.length) return;
  log = [...fresh, ...log].sort((a, b) => b.at - a.at).slice(0, MAX);
  save();
}

// Copies down what you played since last time.
export async function recordRecent() {
  await historyLoaded;
  const after = log[0]?.at;
  const r = await api<any>(`/me/player/recently-played?limit=50${after ? `&after=${after}` : ''}`).catch(() => null);
  addPlays(r?.items ?? []);
}

export const getHistory = () => log;

// Plays another device recorded (from sync). Returns how many were new.
export function addSynced(plays: Play[]) {
  const seen = new Set(log.map((p) => `${p.id}@${p.at}`));
  const fresh = plays
    .filter((p) => p?.id && Number.isFinite(p.at) && !seen.has(`${p.id}@${p.at}`))
    .map(({ id, name, artists, at, ms, img }) => ({ id, name, artists, at, ms, img }));
  if (!fresh.length) return 0;
  log = [...fresh, ...log].sort((a, b) => b.at - a.at).slice(0, MAX);
  save();
  return fresh.length;
}
