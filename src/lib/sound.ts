import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { TINT_API_URL } from './config';
import type { Track } from './taste';
import type { MoodId } from './theme';

// How songs actually sound: energy, happiness, danceability, tempo, key...
// Spotify stopped sharing this, so it comes from ReccoBeats (free, no key),
// through Tint's helper server on the web (the browser can't reach it
// directly) or straight from the phone. Only Spotify song ids are sent.

export type Sound = {
  energy: number; // 0..1
  valence: number; // 0..1, musical happiness
  dance: number; // 0..1
  acoustic: number; // 0..1
  instrumental: number; // 0..1, 1 = no vocals
  speech: number; // 0..1
  tempo: number; // BPM
  key: number; // 0..11, -1 unknown
  major: boolean;
};

export type Feature = 'energy' | 'valence' | 'dance' | 'acoustic' | 'instrumental' | 'speech' | 'tempo';

// A target sound: for each feature, the range that fits and how much it matters.
export type Target = Partial<Record<Feature, { min: number; max: number; weight: number }>>;

const log = (msg: string) => {
  if (__DEV__) console.log(`[tint] sound: ${msg}`);
};

// ---------- Remembered sounds (a song's sound never changes) ----------

const CACHE_KEY = 'tint.sound.v1';
const RETRY_MISS_MS = 1000 * 60 * 60 * 24 * 7;
// A Sound, or the time we asked and ReccoBeats didn't know the song.
let cache: Record<string, Sound | number> = {};
let loaded: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function loadCache() {
  loaded ??= AsyncStorage.getItem(CACHE_KEY)
    .then((raw) => {
      if (raw) cache = { ...(JSON.parse(raw) as Record<string, Sound | number>), ...cache };
    })
    .catch(() => {});
  return loaded;
}

function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache)).catch(() => {});
  }, 1500);
}

export function soundOf(id: string): Sound | undefined {
  const s = cache[id];
  return typeof s === 'object' ? s : undefined;
}

// ---------- Fetching ----------

// Where to ask, or null if this platform can't reach ReccoBeats.
function base(): string | null {
  if (TINT_API_URL) return TINT_API_URL.replace(/\/$/, '');
  return Platform.OS === 'web' ? null : 'direct';
}

export const soundAvailable = () => base() !== null;

async function getJson(url: string, ms = 9000): Promise<any> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    const res = await fetch(url, { signal: abort.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const spotifyIdOf = (href: unknown) => (typeof href === 'string' ? /track\/([A-Za-z0-9]{22})/.exec(href)?.[1] : undefined);
const num = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);

function toSound(r: any): Sound {
  return {
    energy: num(r.energy, 0.5),
    valence: num(r.valence, 0.5),
    dance: num(r.danceability, 0.5),
    acoustic: num(r.acousticness, 0.3),
    instrumental: num(r.instrumentalness),
    speech: num(r.speechiness),
    tempo: num(r.tempo, 110),
    key: Number.isInteger(r.key) ? r.key : -1,
    major: r.mode === 1,
  };
}

async function fetchBatch(ids: string[]) {
  const b = base();
  if (!b) return;
  const url =
    b === 'direct' ? `https://api.reccobeats.com/v1/audio-features?ids=${ids.join(',')}` : `${b}/sound?ids=${ids.join(',')}`;
  const data = await getJson(url);
  const found = new Set<string>();
  for (const r of (data?.content ?? []) as any[]) {
    const id = spotifyIdOf(r.href);
    if (!id) continue;
    cache[id] = toSound(r);
    found.add(id);
  }
  const now = Date.now();
  for (const id of ids) if (!found.has(id)) cache[id] = now;
  saveSoon();
}

// Learn the sound of songs we don't know yet, giving up after `ms`.
export async function ensureSounds(ids: string[], ms: number) {
  if (!soundAvailable()) return;
  await loadCache();
  const now = Date.now();
  const todo = [...new Set(ids)].filter((id) => {
    const c = cache[id];
    return id && (c === undefined || (typeof c === 'number' && now - c > RETRY_MISS_MS));
  });
  if (!todo.length) return;
  const batches: string[][] = [];
  for (let i = 0; i < todo.length; i += 40) batches.push(todo.slice(i, i + 40));
  let next = 0;
  const work = Promise.all(
    Array.from({ length: Math.min(3, batches.length) }, async () => {
      while (next < batches.length) {
        const batch = batches[next++];
        await fetchBatch(batch).catch((e) => log(`batch failed (${(e as Error).message})`));
      }
    }),
  );
  await Promise.race([work, new Promise((r) => setTimeout(r, ms))]);
}

// Songs by these artists (Spotify artist ids) with how each sounds, through
// Tint's helper server. Their sounds are remembered like any other.
export async function artistSongs(artistIds: string[], per = 60): Promise<Track[]> {
  if (!TINT_API_URL || !artistIds.length) return [];
  try {
    const data = await getJson(
      `${TINT_API_URL.replace(/\/$/, '')}/artist-tracks?artists=${artistIds.slice(0, 12).join(',')}&per=${per}`,
      12000,
    );
    const out: Track[] = [];
    for (const r of (data?.tracks ?? []) as any[]) {
      if (!r?.id || !r.sound) continue;
      cache[r.id] = toSound(r.sound);
      out.push({
        id: r.id,
        uri: `spotify:track:${r.id}`,
        name: String(r.name ?? ''),
        artists: ((r.artists ?? []) as any[]).map((a) => ({ id: String(a.id ?? ''), name: String(a.name ?? '') })),
        album: '',
        durationMs: Number(r.durationMs) || undefined,
      });
    }
    saveSoon();
    return out;
  } catch (e) {
    log(`artist songs failed (${(e as Error).message})`);
    return [];
  }
}

// ---------- What each mood sounds like ----------

const R = (min: number, max: number, weight = 1) => ({ min, max, weight });

export const MOOD_TARGETS: Record<MoodId, Target> = {
  chill: {
    energy: R(0.15, 0.5, 1.4),
    valence: R(0.3, 0.75),
    acoustic: R(0.25, 1, 0.6),
    dance: R(0.3, 0.75, 0.4),
    tempo: R(70, 112, 0.6),
    speech: R(0, 0.2, 0.4),
  },
  happy: { energy: R(0.55, 0.9, 1.1), valence: R(0.62, 1, 1.6), dance: R(0.55, 0.92, 0.8), tempo: R(95, 135, 0.5) },
  focus: {
    energy: R(0.08, 0.48, 1.2),
    valence: R(0.15, 0.65, 0.4),
    instrumental: R(0.45, 1, 1.4),
    speech: R(0, 0.08, 0.8),
    tempo: R(60, 125, 0.3),
  },
  energy: { energy: R(0.75, 1, 1.8), tempo: R(115, 175, 0.9), dance: R(0.5, 0.95, 0.5), acoustic: R(0, 0.25, 0.5) },
  mellow: { energy: R(0.08, 0.48, 1.2), valence: R(0, 0.38, 1.6), acoustic: R(0.2, 1, 0.5), tempo: R(60, 115, 0.4) },
  party: { energy: R(0.68, 1, 1.3), valence: R(0.45, 1, 0.8), dance: R(0.68, 1, 1.6), tempo: R(98, 132, 0.8) },
  latenight: {
    energy: R(0.45, 0.82, 1.1),
    valence: R(0.12, 0.62, 0.9),
    dance: R(0.45, 0.85, 0.6),
    acoustic: R(0, 0.35, 0.6),
    tempo: R(85, 140, 0.4),
  },
};

const FEATURES: Feature[] = ['energy', 'valence', 'dance', 'acoustic', 'instrumental', 'speech', 'tempo'];

export type AiSound = Partial<
  Record<'energy' | 'valence' | 'danceability' | 'acousticness' | 'instrumentalness', number | null>
> & {
  tempo?: [number, number] | null;
};

// One target from several moods (the first counts most) and, if there is
// one, the AI's reading of the description (which counts most of all,
// because it is the most specific thing the person said).
export function blendTargets(moods: MoodId[], ai?: AiSound | null): Target {
  const parts: { t: Target; w: number }[] = moods.map((m, i) => ({ t: MOOD_TARGETS[m], w: i === 0 ? 1.4 : 1 }));
  if (ai) {
    const t: Target = {};
    const point = (f: Feature, v: number | null | undefined, spread: number, weight: number) => {
      if (v == null) return;
      t[f] = R(Math.max(0, v - spread), Math.min(1, v + spread), weight);
    };
    point('energy', ai.energy, 0.17, 1.4);
    point('valence', ai.valence, 0.2, 1.2);
    point('dance', ai.danceability, 0.2, 0.7);
    point('acoustic', ai.acousticness, 0.3, 0.3);
    if (ai.instrumentalness != null && ai.instrumentalness >= 0.6) point('instrumental', ai.instrumentalness, 0.4, 1.2);
    if (ai.tempo) t.tempo = R(ai.tempo[0] - 6, ai.tempo[1] + 6, 0.6);
    parts.push({ t, w: moods.length ? 2 * moods.length : 1 });
  }
  const out: Target = {};
  for (const f of FEATURES) {
    const has = parts.filter((p) => p.t[f]);
    if (!has.length) continue;
    const total = has.reduce((s, p) => s + p.w, 0);
    let centre = 0;
    let half = 0;
    let weight = 0;
    for (const p of has) {
      const r = p.t[f]!;
      centre += ((r.min + r.max) / 2) * p.w;
      half += ((r.max - r.min) / 2) * p.w;
      weight += r.weight * p.w;
    }
    centre /= total;
    half /= total;
    // A feature only some moods care about matters less in the blend.
    const share = total / parts.reduce((s, p) => s + p.w, 0);
    out[f] = { min: centre - half, max: centre + half, weight: (weight / total) * share };
  }
  return out;
}

// How well a song's sound fits a target, 0..1. Outside a range costs a lot;
// inside, songs nearer the middle still rank a little higher (1 = dead centre).
export function soundFit(s: Sound, t: Target): number {
  let miss = 0;
  let weights = 0;
  for (const f of FEATURES) {
    const r = t[f];
    if (!r) continue;
    let d: number;
    if (f === 'tempo') {
      // Half-time and double-time feel alike: count the closest.
      d = Math.min(...[s.tempo, s.tempo / 2, s.tempo * 2].map((x) => outside(x, r.min, r.max))) / 35;
    } else {
      d = outside(s[f], r.min, r.max) / 0.25;
    }
    const x = f === 'tempo' ? s.tempo : s[f];
    const half = (r.max - r.min) / 2 || 1;
    const fromCentre = Math.min(1, Math.abs(x - (r.min + r.max) / 2) / half);
    miss += r.weight * (d * d + 0.3 * fromCentre * fromCentre);
    weights += r.weight;
  }
  return weights ? Math.exp(-miss / weights) : 0.5;
}

const outside = (x: number, min: number, max: number) => (x < min ? min - x : x > max ? x - max : 0);

// How close a song sounds to the closest of some examples, 0..1 (1 = the same).
// Used with songs you liked for a mood: they say what that mood means to you
// better than any range can.
export function nearest(s: Sound, examples: Sound[]): number {
  let best = 0;
  for (const e of examples) {
    const tempoGap = Math.min(...[s.tempo, s.tempo / 2, s.tempo * 2].map((x) => Math.abs(x - e.tempo))) / 40;
    const d2 =
      ((s.energy - e.energy) / 0.15) ** 2 +
      ((s.valence - e.valence) / 0.18) ** 2 +
      ((s.dance - e.dance) / 0.2) ** 2 +
      ((s.acoustic - e.acoustic) / 0.3) ** 2 +
      (tempoGap / 0.5) ** 2;
    best = Math.max(best, Math.exp(-d2 / 5));
  }
  return best;
}

// A few plain words for how a song sounds ("calm, acoustic").
export function soundWords(s: Sound): string {
  const w: string[] = [];
  if (s.energy < 0.3) w.push('calm');
  else if (s.energy > 0.8) w.push('high energy');
  if (s.valence > 0.72) w.push('bright');
  else if (s.valence < 0.25) w.push('dark');
  if (s.dance > 0.78) w.push('danceable');
  if (s.acoustic > 0.7) w.push('acoustic');
  if (s.instrumental > 0.6) w.push('no vocals');
  if (w.length < 2) w.push(`${Math.round(s.tempo)} BPM`);
  return w.slice(0, 2).join(', ');
}

// ---------- Flow: order songs like a DJ set ----------

// Camelot wheel number for a key (keys next to each other mix smoothly).
function camelot(s: Sound) {
  if (s.key < 0) return null;
  const k = s.major ? s.key : (s.key + 3) % 12;
  return { n: ((k * 7) % 12) + 1, major: s.major };
}

function transition(a: Sound | undefined, b: Sound | undefined): number {
  if (!a || !b) return 0.35;
  const gap = Math.min(...[b.tempo, b.tempo / 2, b.tempo * 2].map((x) => Math.abs(x - a.tempo)));
  const tempo = Math.min(1, gap / 30);
  const ca = camelot(a);
  const cb = camelot(b);
  let key = 0.3;
  if (ca && cb) {
    const step = Math.min((ca.n - cb.n + 12) % 12, (cb.n - ca.n + 12) % 12);
    key = (step === 0 ? 0 : step === 1 && ca.major === cb.major ? 0.1 : 0.6) + (ca.major === cb.major || step === 0 ? 0 : 0.2);
  }
  const energy = Math.abs(a.energy - b.energy);
  return tempo * 0.8 + key * 0.5 + energy * 1.2;
}

// Puts songs in an order that flows: a gentle start, a build to a peak about
// two thirds in, an easy landing; tempo and key change smoothly between
// songs; the same artist and new songs are spread out. Calm moods keep the
// arc flat. Songs without sound data fill in where they fit least badly.
export function orderForFlow<T extends { id: string; artists: { id: string }[]; isNew?: boolean }>(
  tracks: T[],
  opts: { lift?: number } = {},
): T[] {
  if (tracks.length < 3) return tracks;
  const known = tracks.map((t) => soundOf(t.id)).filter((s): s is Sound => !!s);
  if (known.length < tracks.length * 0.4) return tracks; // not enough to go on
  const energies = known.map((s) => s.energy).sort((a, b) => a - b);
  const lo = energies[Math.floor(energies.length * 0.15)];
  const hi = energies[Math.floor(energies.length * 0.85)];
  const lift = opts.lift ?? 1;
  const n = tracks.length;
  const curve = (i: number) => {
    const x = i / (n - 1);
    const shape = x < 0.66 ? 0.35 + 0.65 * Math.sin((x / 0.66) * (Math.PI / 2)) : 1 - 0.55 * ((x - 0.66) / 0.34);
    const mid = (lo + hi) / 2;
    return mid + (lo + (hi - lo) * shape - mid) * lift;
  };

  const left = [...tracks];
  const out: T[] = [];
  while (left.length) {
    const i = out.length;
    const prev = out[i - 1];
    const prev2 = out[i - 2];
    const ps = prev ? soundOf(prev.id) : undefined;
    let best = 0;
    let bestCost = Infinity;
    left.forEach((t, j) => {
      const s = soundOf(t.id);
      let cost = s ? Math.abs(s.energy - curve(i)) * 2 : 0.45;
      if (prev) cost += transition(ps, s);
      const lead = t.artists[0]?.id;
      if (lead && (prev?.artists[0]?.id === lead || prev2?.artists[0]?.id === lead)) cost += 1.5;
      if (t.isNew && prev?.isNew && prev2?.isNew) cost += 0.6;
      cost += j * 0.004; // keep the builder's ranking as a gentle tie-break
      if (cost < bestCost) {
        bestCost = cost;
        best = j;
      }
    });
    out.push(left.splice(best, 1)[0]);
  }
  return out;
}

// How much of an arc a set of moods wants (focus and chill stay level).
export function liftFor(moods: MoodId[]): number {
  const flat: MoodId[] = ['focus', 'chill', 'mellow'];
  const share = moods.filter((m) => flat.includes(m)).length / Math.max(1, moods.length);
  return 1 - share * 0.7;
}
