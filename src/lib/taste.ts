import AsyncStorage from '@react-native-async-storage/async-storage';
import { addPlays } from './history';
import { libraryList, listenerSummary } from './listener';
import { yourPlaylistSongs } from './saved';
import { api, SpotifyError } from './spotify';
import { askAI } from './ai';
import { queriesFor, readDescription } from './describe';
import { examplesFor, learnedBoost, setLearnContext } from './learn';
import {
  artistSongs,
  blendTargets,
  ensureSounds,
  liftFor,
  MOOD_TARGETS,
  nearest,
  orderForFlow,
  soundAvailable,
  soundFit,
  soundOf,
  soundWords,
} from './sound';
import type { Sound } from './sound';
import { MOODS, Mood, MoodId, moodById } from './theme';

export type Track = {
  id: string;
  uri: string;
  name: string;
  artists: { id: string; name: string }[];
  album: string;
  image?: string;
  url?: string;
  durationMs?: number;
  year?: number; // release year
  // Fallback art colours when there is no image (demo mode).
  tint?: [string, string];
};

export type TasteTrack = Track & {
  affinity: number; // how much you play it, 0..~7
  hours: number[]; // hours of day it appeared in recent plays
  savedAt?: string; // ISO date it was liked
  short: boolean; // in top tracks for the last 4 weeks
  long: boolean; // in top tracks for the last year or so
};

export type Artist = { id: string; name: string; image?: string; genres: string[]; rank: number };

export type Profile = {
  displayName: string;
  tracks: TasteTrack[];
  artists: Record<string, Artist>;
  topArtistIds: string[];
  hourCounts: number[]; // 24 buckets from recent plays
  topGenres: { name: string; weight: number }[];
  recentIds?: string[]; // songs you played last, newest first
};

export type MixTrack = Track & { isNew?: boolean; why?: string };

// ---------- Spotify loading ----------

const pickImage = (images?: { url: string; width?: number | null }[]) => {
  if (!images?.length) return undefined;
  // Spotify lists largest first; the middle size (~300px) is plenty for a phone.
  return (images[1] ?? images[0]).url;
};

export const toTrack = (t: any): Track => ({
  id: t.id,
  uri: t.uri,
  name: t.name,
  artists: (t.artists ?? []).map((a: any) => ({ id: a.id, name: a.name })),
  album: t.album?.name ?? '',
  image: pickImage(t.album?.images),
  url: t.external_urls?.spotify,
  durationMs: t.duration_ms,
  year: Number(String(t.album?.release_date ?? '').slice(0, 4)) || undefined,
});

async function pages<T>(path: string, max: number): Promise<T[]> {
  const out: T[] = [];
  let offset = 0;
  while (out.length < max) {
    const sep = path.includes('?') ? '&' : '?';
    const page = await api<{ items: T[]; next: string | null }>(`${path}${sep}limit=50&offset=${offset}`);
    out.push(...page.items);
    if (!page.next || page.items.length === 0) break;
    offset += 50;
  }
  return out.slice(0, max);
}

async function limited<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>) {
  const out: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const item = items[i++];
        try {
          out.push(await fn(item));
        } catch {
          // one failed artist should not sink the whole profile
        }
      }
    }),
  );
  return out;
}

// Prints how long each step took, in the terminal running the app (dev only).
function stopwatch() {
  const t0 = Date.now();
  return (label: string) => {
    if (__DEV__) console.log(`[tint] ${label} after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  };
}

const empty = { items: [] as any[] };

type ArtistMemory = { artists: Record<string, Artist>; blockedUntil: number };
const ARTIST_KEY = 'tint.artists.v1';

async function loadArtistMemory(): Promise<ArtistMemory> {
  try {
    const raw = await AsyncStorage.getItem(ARTIST_KEY);
    if (raw) return { artists: {}, blockedUntil: 0, ...(JSON.parse(raw) as Partial<ArtistMemory>) };
  } catch {}
  return { artists: {}, blockedUntil: 0 };
}

function saveArtistMemory(m: ArtistMemory) {
  AsyncStorage.setItem(ARTIST_KEY, JSON.stringify(m)).catch(() => {});
}

export async function loadSpotifyProfile(onStep?: (s: string) => void): Promise<Profile> {
  const lap = stopwatch();
  onStep?.('Reading your music');
  // Everything that doesn't depend on anything else, all at once. Only the
  // profile itself must succeed; any other part can be missing.
  const soft = <T>(p: Promise<T>, fallback: T, label: string) =>
    p.catch((e) => {
      if (__DEV__) console.log(`[tint] ${label} failed: ${(e as Error).message}`);
      return fallback;
    });
  const [me, short, medium, long, topArtists, recent, saved, listed] = await Promise.all([
    api<any>('/me'),
    soft(api<any>('/me/top/tracks?time_range=short_term&limit=50'), empty, 'top tracks (4 weeks)'),
    soft(api<any>('/me/top/tracks?time_range=medium_term&limit=50'), empty, 'top tracks (6 months)'),
    soft(api<any>('/me/top/tracks?time_range=long_term&limit=50'), empty, 'top tracks (all time)'),
    soft(api<any>('/me/top/artists?time_range=medium_term&limit=50'), empty, 'top artists'),
    soft(api<any>('/me/player/recently-played?limit=50'), empty, 'recent plays'),
    soft(pages<any>('/me/tracks', 200), [] as any[], 'liked songs'),
    // Your own playlists (private ones too), as last read; kept current in the background.
    soft(yourPlaylistSongs(), [] as Track[], 'your playlists'),
  ]);
  lap('library read');

  const pool = new Map<string, TasteTrack>();
  const add = (raw: any) => {
    if (!raw?.id) return undefined;
    let t = pool.get(raw.id);
    if (!t) {
      t = { ...toTrack(raw), affinity: 0, hours: [], short: false, long: false };
      pool.set(raw.id, t);
    }
    return t;
  };

  const rank = (items: any[], weight: number, flag?: 'short' | 'long') =>
    items.forEach((raw, i) => {
      const t = add(raw);
      if (!t) return;
      t.affinity += weight * (1 - i / items.length);
      if (flag) t[flag] = true;
    });
  rank(short.items ?? [], 3, 'short');
  rank(medium.items ?? [], 2);
  rank(long.items ?? [], 1, 'long');

  addPlays(recent.items ?? []);
  const hourCounts = new Array(24).fill(0);
  const recentIds: string[] = [];
  for (const item of recent.items ?? []) {
    if (item.track?.id && !recentIds.includes(item.track.id)) recentIds.push(item.track.id);
    const t = add(item.track);
    if (!t) continue;
    const h = new Date(item.played_at).getHours();
    t.hours.push(h);
    t.affinity += 0.3;
    hourCounts[h]++;
  }

  for (const item of saved) {
    const t = add(item.track);
    if (!t) continue;
    t.savedAt = item.added_at;
    t.affinity += 0.5;
  }

  // A song you put in a playlist yourself says something about your taste,
  // a bit less than one you play a lot. Twice in your playlists counts more.
  for (const song of listed) {
    if (!song?.id) continue;
    let t = pool.get(song.id);
    if (!t) {
      t = { ...song, affinity: 0, hours: [], short: false, long: false };
      pool.set(song.id, t);
    }
    t.affinity += 0.35;
  }

  const artists: Record<string, Artist> = {};
  (topArtists.items ?? []).forEach((a: any, i: number) => {
    artists[a.id] = { id: a.id, name: a.name, image: pickImage(a.images), genres: a.genres ?? [], rank: i };
  });

  // Fill in genres for frequent artists that are not in the top-artists list.
  // Batch artist lookups were removed from the API, so these go one by one.
  const counts = new Map<string, number>();
  for (const t of pool.values()) for (const a of t.artists) counts.set(a.id, (counts.get(a.id) ?? 0) + t.affinity);
  const missing = [...counts.entries()]
    .filter(([id]) => !artists[id])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([id]) => id);
  // Artists looked up before are remembered (genres hardly change), so each
  // launch only asks Spotify about new ones.
  const memory = await loadArtistMemory();
  for (const id of missing) if (memory.artists[id]) artists[id] = { ...memory.artists[id], rank: 999 };
  const unknown = missing.filter((id) => !artists[id]);
  const paused = memory.blockedUntil > Date.now();
  if (unknown.length && !paused) {
    onStep?.('Learning your genres');
    let blocked = 0;
    // Nice to have, not worth waiting for: stop after a few seconds.
    await Promise.race([
      limited(unknown, 6, async (id) => {
        if (blocked) return;
        try {
          const a = await api<any>(`/artists/${id}`);
          artists[id] = { id, name: a.name, image: pickImage(a.images), genres: a.genres ?? [], rank: 999 };
          memory.artists[id] = artists[id];
        } catch (e) {
          // Spotify said "come back later": stop asking until then.
          if (e instanceof SpotifyError && e.status === 429) blocked = Date.now() + (e.retryAfter ?? 60) * 1000;
          throw e;
        }
      }),
      new Promise((r) => setTimeout(r, 6000)),
    ]);
    if (blocked) memory.blockedUntil = blocked;
    saveArtistMemory(memory);
    lap(`genres for ${unknown.filter((id) => artists[id]).length}/${unknown.length} new artists`);
  } else if (paused && __DEV__) {
    console.log(
      `[tint] skipping artist lookups; Spotify asked to wait ${Math.round((memory.blockedUntil - Date.now()) / 60000)} more min`,
    );
  }

  return finishProfile(me.display_name ?? 'you', [...pool.values()], artists, hourCounts, recentIds);
}

export function finishProfile(
  displayName: string,
  tracks: TasteTrack[],
  artists: Record<string, Artist>,
  hourCounts: number[],
  recentIds?: string[],
): Profile {
  const topArtistIds = Object.values(artists)
    .filter((a) => a.rank < 999)
    .sort((a, b) => a.rank - b.rank)
    .map((a) => a.id);

  const genreWeight = new Map<string, number>();
  for (const a of Object.values(artists)) {
    const w = a.rank < 999 ? 1 + (50 - Math.min(a.rank, 50)) / 25 : 0.5;
    for (const g of a.genres) genreWeight.set(g, (genreWeight.get(g) ?? 0) + w);
  }
  const topGenres = [...genreWeight.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, weight]) => ({ name, weight }));

  return { displayName, tracks, artists, topArtistIds, hourCounts, topGenres, recentIds };
}

// ---------- Mood matching (plain rules, no AI) ----------

function genreFit(track: Track, mood: Mood, artists: Record<string, Artist>) {
  const genres = track.artists.flatMap((a) => artists[a.id]?.genres ?? []);
  if (!genres.length) return 0.15; // unknown: neither in nor out
  let hits = 0;
  for (const key of mood.genres) if (genres.some((g) => g.includes(key))) hits++;
  return Math.min(hits, 3) / 3;
}

export function bestMood(track: Track, artists: Record<string, Artist>): MoodId | null {
  let best: MoodId | null = null;
  let score = 0.2;
  for (const m of MOODS) {
    const s = genreFit(track, m, artists);
    if (s > score) {
      score = s;
      best = m.id;
    }
  }
  return best;
}

// The mood of one song: from its artist's genres when they are known, else
// the mood of the mix it came from, else the mood you picked.
export function moodOfTrack(track: Track, p: Profile | null, fallback: MoodId): MoodId {
  return (p && bestMood(track, p.artists)) || fallback;
}

export function moodBreakdown(p: Profile) {
  const top = [...p.tracks].sort((a, b) => b.affinity - a.affinity).slice(0, 60);
  const counts = new Map<MoodId, number>();
  let total = 0;
  for (const t of top) {
    const m = bestMood(t, p.artists);
    if (!m) continue;
    counts.set(m, (counts.get(m) ?? 0) + 1);
    total++;
  }
  return MOODS.map((m) => ({ mood: m, share: total ? (counts.get(m.id) ?? 0) / total : 0 }))
    .filter((x) => x.share > 0)
    .sort((a, b) => b.share - a.share);
}

// The songs you played last, newest first. Without a play history (the demo,
// or an older saved profile) the songs you have been playing most this month.
export function recentSongs(p: Profile, n = 12): TasteTrack[] {
  const byId = new Map(p.tracks.map((t) => [t.id, t]));
  const out = (p.recentIds ?? []).map((id) => byId.get(id)).filter((t): t is TasteTrack => !!t);
  if (out.length >= Math.min(n, 4)) return out.slice(0, n);
  const rest = p.tracks
    .filter((t) => !out.includes(t) && (t.hours.length || t.short))
    .sort((a, b) => b.hours.length - a.hours.length || b.affinity - a.affinity);
  return [...out, ...rest].slice(0, n);
}

// The moods of what you have been playing lately, biggest first.
export function moodLately(p: Profile) {
  const counts = new Map<MoodId, number>();
  let total = 0;
  for (const t of recentSongs(p, 30)) {
    const m = bestMood(t, p.artists);
    if (!m) continue;
    counts.set(m, (counts.get(m) ?? 0) + 1);
    total++;
  }
  return MOODS.map((m) => ({ mood: m, share: total ? (counts.get(m.id) ?? 0) / total : 0 }))
    .filter((x) => x.share > 0)
    .sort((a, b) => b.share - a.share);
}

// ---------- Building a playlist from moods and a description ----------
//
// 1. Understand the request: picked moods, the description read by word lists
//    and (when the helper server is up) by a free AI model, which also gives
//    a target sound and real songs that fit.
// 2. Turn it into one target sound (energy, happiness, tempo...).
// 3. Score your own songs by how they actually sound, what you asked for, how
//    much you play them and what you skipped or liked before.
// 4. Find new songs: the AI's ideas, songs that sound like your best fits,
//    and Spotify search. Every one is checked against the target sound.
//    (ReccoBeats' own sound-alike picks were tried: they ignore genre and
//    language, so they are not used.)
// 5. Order everything so it flows like a DJ set.

export type Recipe = {
  moods: MoodId[];
  text: string;
  taste?: string;
  // Songs you said did not fit this vibe while it played: left out, along
  // with songs like them.
  avoid?: { id: string; name: string; artists: string[] }[];
};
export type MixInfo = { title: string; recipe: Recipe; moods: MoodId[]; heard: string[] };

// Finds new songs for a list of Spotify search strings.
export type FindFn = (queries: string[], exclude: Set<string>) => Promise<Track[]>;

const MIX_SIZE = 24;

// ai/sound: use the helper server and sound data (real Spotify songs only).
// taste: artists the person typed that they love (sent to the AI so its
// picks suit them; typed by them, not read from Spotify).
// size: songs in the mix; yours: share of them from your own artists (1 = no new songs).
export type MixOptions = {
  find?: FindFn;
  ai?: boolean;
  sound?: boolean;
  taste?: string;
  size?: number;
  yours?: number;
  personal?: boolean; // tell the picker how you listen (your own Spotify only)
};

type Candidate = Track & { from: 'ai' | 'search' | 'yours'; prior: number };

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s*[-(\[].*$/, '')
    .replace(/[^\p{L}\p{N} ]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export async function buildMix(
  p: Profile,
  recipe: Recipe,
  opts: MixOptions = {},
): Promise<{ tracks: MixTrack[]; info: MixInfo }> {
  const lap = stopwatch();
  const text = recipe.text.trim().replace(/\s+/g, ' ');
  const reading = readDescription(text, p);
  const useSound = !!opts.sound && soundAvailable();

  // The AI and the sound of your most-played songs, at the same time.
  const likely = [...p.tracks].sort((a, b) => b.affinity - a.affinity).slice(0, 250);
  const mine = opts.ai && opts.personal ? libraryList(p) : null;
  const personal = mine ? { listener: await listenerSummary(p), library: mine.text } : undefined;
  const [ai] = await Promise.all([
    opts.ai
      ? askAI(
          text,
          recipe.moods,
          opts.taste ?? '',
          30000, // the server answers within 25 s
          personal,
          (recipe.avoid ?? []).map((a) => `${a.name} — ${a.artists.join(', ')}`),
        )
      : Promise.resolve(null),
    useSound
      ? ensureSounds(
          likely.map((t) => t.id),
          6000,
        )
      : Promise.resolve(),
  ]);
  lap(`understood the request${ai ? ' (AI)' : ''}; library sounds ready`);

  // What was asked for, from every source.
  let moods = [
    ...new Set([
      ...recipe.moods,
      ...reading.moods,
      ...(recipe.moods.length || reading.moods.length ? [] : (ai?.moods ?? []).slice(0, 1)),
    ]),
  ];
  if (!moods.length) moods = [moodBreakdown(p)[0]?.mood.id ?? 'chill'];
  const parts = moods.map(moodById);
  const genres = [...new Set([...reading.genres, ...(ai?.genres ?? [])])].slice(0, 5);
  const years = reading.years ?? ai?.decade ?? null;
  const lowerText = ` ${text.toLowerCase()} `;
  // Artists the person typed (the AI also suggests others; those are hints).
  const typedArtists = new Set([
    ...reading.artistNames.map((n) => n.toLowerCase()),
    ...(ai?.artists ?? []).map((a) => a.toLowerCase()).filter((a) => a.length > 2 && lowerText.includes(a)),
  ]);
  const hintedArtists = new Set((ai?.artists ?? []).map((a) => a.toLowerCase()));
  const target = blendTargets(moods, ai?.sound);
  // Songs you liked in playlists like this one: what the mood means to you.
  const exampleIds = useSound ? examplesFor(moods) : [];
  if (exampleIds.length) await ensureSounds(exampleIds, 3000);
  const examples = exampleIds.map(soundOf).filter((x): x is Sound => !!x);
  const described = !!text;
  // Your own songs the picker chose for this, best first: they lead the mix.
  const chosenRank = new Map<string, number>();
  if (mine)
    (ai?.yours ?? []).forEach(
      (n, i) => mine.ids[n - 1] && !chosenRank.has(mine.ids[n - 1]) && chosenRank.set(mine.ids[n - 1], i),
    );

  // ----- Who you listen to -----
  // How much you play each artist (songs by them, weighted by how much you
  // play each), 0..1. Your artists come first in every playlist.
  const love = new Map<string, number>();
  for (const t of p.tracks) for (const a of t.artists) if (a.id) love.set(a.id, (love.get(a.id) ?? 0) + t.affinity);
  for (const id of p.topArtistIds.slice(0, 30)) love.set(id, (love.get(id) ?? 0) + 3 * (1 - p.topArtistIds.indexOf(id) / 30));
  const maxLove = Math.max(1, ...love.values());
  const loveOf = (t: Track) => Math.max(0, ...t.artists.map((a) => (love.get(a.id) ?? 0) / maxLove));
  const knownArtists = new Set(p.tracks.flatMap((t) => t.artists.map((a) => a.id)).concat(p.topArtistIds));
  const yourArtistIds = [...love.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id]) => id);

  // ----- Gather: more songs by your artists, the AI's ideas, search -----
  const exclude = new Set(p.tracks.map((t) => t.id));
  const avoidIds = new Set((recipe.avoid ?? []).map((a) => a.id));
  const avoidArtists = new Set((recipe.avoid ?? []).flatMap((a) => a.artists.map((n) => n.toLowerCase())));
  const inLibrary = new Set(p.tracks.map((t) => `${norm(t.artists[0]?.name ?? '')}|${norm(t.name)}`));
  const candidates: Candidate[] = [];
  const addCandidates = (list: (Track | null)[], from: Candidate['from'], prior: number) => {
    for (const t of list) {
      if (!t || exclude.has(t.id) || inLibrary.has(`${norm(t.artists[0]?.name ?? '')}|${norm(t.name)}`)) continue;
      if (candidates.some((c) => c.id === t.id || (norm(c.name) === norm(t.name) && c.artists[0]?.id === t.artists[0]?.id)))
        continue;
      candidates.push({ ...t, from, prior });
    }
  };

  try {
    const jobs: Promise<void>[] = [];
    // Your artists' other songs, with how each sounds.
    // Versions nobody means by "a song" are left out unless asked for.
    const extras = /instrumental|karaoke|bgm|trailer|teaser|theme|reprise|slowed|reverb|sped up|8d|remix|lo-?fi version/i;
    const wantsExtras = extras.test(text);
    if (useSound)
      jobs.push(
        artistSongs(yourArtistIds, 60).then((list) =>
          addCandidates(
            list.filter((t) => wantsExtras || !extras.test(t.name)),
            'yours',
            0.6,
          ),
        ),
      );
    // New songs come from the AI: each idea is checked to exist on Spotify.
    // Its first ideas are usually its best, so they get a small head start.
    if (ai?.songs.length && opts.find) {
      jobs.push(
        limited(
          ai.songs.slice(0, 30).map((s, i) => ({ s, i })),
          5,
          async ({ s, i }) => ({ t: await findOnSpotify(s.title, s.artist), i }),
        ).then((found) => found.sort((a, b) => a.i - b.i).forEach(({ t, i }) => addCandidates([t], 'ai', 1.4 - i * 0.025))),
      );
    }
    // Plain Spotify search only when the AI can't help.
    if (opts.find && !ai?.songs.length) {
      const year = years ? ` year:${years.from}-${years.to}` : '';
      const likedFits = p.topGenres
        .map((g) => g.name)
        .filter((g) => parts.some((m) => m.genres.some((k) => g.includes(k))))
        .slice(0, 2);
      const queries = [
        ...genres.slice(0, 3).map((g) => `genre:"${g}"${year}`),
        ...[...typedArtists].slice(0, 2).map((a) => `artist:"${a}"`),
        ...(ai ? [] : queriesFor(reading)),
        ...(genres.length
          ? []
          : (likedFits.length ? likedFits : parts.map((m) => m.genres[0]).slice(0, 2)).map((g) => `genre:"${g}"${year}`)),
      ];
      const unique = [...new Set(queries)].slice(0, 5);
      jobs.push(opts.find(unique, exclude).then((found) => addCandidates(found, 'search', 0.2)));
    }
    await Promise.all(jobs.map((j) => j.catch((e) => __DEV__ && console.log(`[tint] a source failed: ${(e as Error).message}`))));
    lap(`${candidates.length} candidates`);
    if (useSound) {
      await ensureSounds(
        candidates.map((c) => c.id),
        5000,
      );
      lap('candidate sounds ready');
    }
  } catch (e) {
    if (__DEV__) console.log(`[tint] finding songs failed: ${(e as Error).message}`);
  }

  // ----- Score everything -----
  const maxAffinity = Math.max(1, ...p.tracks.map((t) => t.affinity));
  type Scored = {
    t: Track & { short?: boolean };
    s?: Sound;
    sound: number | null;
    near: number;
    fit: number;
    named: boolean;
    asked: number;
    learned: number;
    score: number;
    kind: 'library' | 'yours' | 'new';
    from?: Candidate['from'];
    chosen: boolean; // picked for this by the picker, from your songs
  };
  const score = (t: Track, kind: Scored['kind'], extra: number, from?: Candidate['from']): Scored => {
    const s = useSound ? soundOf(t.id) : undefined;
    const near = s && examples.length ? nearest(s, examples) : 0;
    // Close to a song you liked for this mood counts as fitting, whatever the range says.
    const sound = s ? Math.max(soundFit(s, target), near) : null;
    const genre = Math.max(...parts.map((m) => genreFit(t, m, p.artists)));
    const asked = genres.length ? genreFit(t, { ...parts[0], genres }, p.artists) : 0;
    const names = t.artists.map((a) => a.name.toLowerCase());
    const named = names.some((n) => typedArtists.has(n));
    const hinted = names.some((n) => hintedArtists.has(n)) ? 1 : 0;
    const titleHit = reading.terms.some((w) => t.name.toLowerCase().includes(w)) ? 1 : 0;
    const learned = learnedBoost(t, moods);
    const rank = chosenRank.get(t.id);
    // An artist whose song you just said missed this vibe drops back.
    const missed = !named && names.some((n) => avoidArtists.has(n)) ? -1.5 : 0;
    const chosen = rank === undefined ? 0 : 4 - Math.min(rank, 40) * 0.05;
    const offYears = years && t.year ? t.year < years.from - 1 || t.year > years.to + 1 : false;
    // How it sounds counts most; genres help when the sound is unknown.
    const fit = sound !== null ? sound * 0.85 + genre * 0.15 : genre * 0.7;
    const total =
      fit * 3.5 +
      near * 1.5 +
      asked * 1.2 +
      (named ? 2.5 : 0) +
      hinted * 0.8 +
      titleHit +
      loveOf(t) * 1.4 +
      learned * 0.6 +
      extra +
      chosen +
      missed +
      (offYears ? -2.5 : 0) +
      Math.random() * 0.3;
    return { t, s, sound, near, fit, named, asked, learned, score: total, kind, from, chosen: rank !== undefined };
  };

  const ok = (x: Scored, min: number) =>
    !avoidIds.has(x.t.id) &&
    x.learned > -Infinity &&
    (x.named || x.chosen || (x.sound === null ? x.kind === 'library' || !useSound : x.sound >= min));
  const yoursPool = [
    ...p.tracks.map((t) => score(t, 'library', (t.affinity / maxAffinity) * 0.6)),
    ...candidates
      .filter((c) => c.from === 'yours' || c.artists.some((a) => knownArtists.has(a.id)))
      .map((c) => score(c, 'yours', c.prior - 0.3, c.from)),
  ]
    .filter((x) => ok(x, x.kind === 'library' ? 0.45 : 0.55))
    .sort((a, b) => b.score - a.score);
  const newPool = candidates
    .filter((c) => c.from !== 'yours' && !c.artists.some((a) => knownArtists.has(a.id)))
    .map((c) => score(c, 'new', c.prior, c.from));

  // ----- Choose: your artists first, then new artists -----
  const perArtist = new Map<string, number>();
  const take = (x: Scored, max: number) => {
    const lead = x.t.artists[0]?.id ?? x.t.id;
    if ((perArtist.get(lead) ?? 0) >= (x.named ? 5 : max)) return false;
    perArtist.set(lead, (perArtist.get(lead) ?? 0) + 1);
    return true;
  };
  const size = opts.size ?? MIX_SIZE;
  const share = opts.yours ?? 2 / 3;
  const yoursTarget = share >= 1 ? size : Math.round(size * (years ? Math.min(share, 0.5) : share));
  const yours: Scored[] = [];
  for (const x of yoursPool) {
    if (yours.length >= yoursTarget) break;
    // Weak matches are better replaced by songs that fit.
    if (yours.length >= 6 && x.fit < 0.5 && !x.named && !x.chosen) continue;
    if (take(x, 4)) yours.push(x);
  }

  // New artists: the AI's picks. Sound data only vetoes the clearly wrong
  // ones (many good songs have no sound data at all). Search results, used
  // when the AI is unavailable, must fit the sound.
  const want = share >= 1 ? 0 : size - yours.length;
  const fresh: Scored[] = [];
  const newRanked = newPool.filter((x) => x.learned > -Infinity && !avoidIds.has(x.t.id)).sort((a, b) => b.score - a.score);
  const passes: ((x: Scored) => boolean)[] = [
    (x) => x.named || (x.from === 'ai' && (x.sound === null || x.sound >= 0.35)),
    (x) => x.sound !== null && x.sound >= 0.5,
    (x) => x.sound === null && !useSound,
  ];
  const chosen = new Set<string>();
  passes.forEach((pass, i) => {
    if (i > 0 && yours.length + fresh.length >= size * 0.75) return;
    for (const x of newRanked)
      if (fresh.length < want && !chosen.has(x.t.id) && pass(x) && take(x, 3)) {
        chosen.add(x.t.id);
        fresh.push(x);
      }
  });
  lap(`${yours.length} from your artists, ${fresh.length} new`);

  // Songs from the catalogue have no cover yet: fetch them from Spotify.
  const needArt = [...yours, ...fresh].filter((x) => !x.t.image && x.kind !== 'library');
  if (needArt.length && opts.find) {
    await Promise.race([
      limited(needArt, 4, async (x) => {
        const full = await api<any>(`/tracks/${x.t.id}`);
        if (full?.id) x.t = { ...toTrack(full), ...('short' in x.t ? { short: x.t.short } : {}) };
      }),
      new Promise((r) => setTimeout(r, 5000)),
    ]);
  }

  const short = text.length > 28 ? `${text.slice(0, 26).trim()}…` : text;
  const label = (x: Scored): string => {
    if (x.named) return 'You asked for them';
    if (x.chosen) return x.t.short ? 'On repeat lately · fits this' : 'From your music · fits this';
    if (x.near >= 0.75 && x.learned < 1)
      return x.kind === 'library' ? 'Like songs you ♥ for this' : 'New · like songs you ♥ for this';
    const sounds = x.sound !== null && x.sound >= 0.7 && x.s ? soundWords(x.s) : '';
    if (x.kind === 'library') {
      if (sounds) return cap(sounds);
      if (x.asked >= 0.33) return 'Matches what you wrote';
      if (x.learned >= 1) return 'You keep this playing';
      return x.t.short ? 'On repeat lately' : 'From your library';
    }
    if (x.kind === 'yours') {
      const lead = x.t.artists.find((a) => knownArtists.has(a.id))?.name ?? x.t.artists[0]?.name;
      return `More from ${lead}${sounds ? ` · ${sounds}` : ''}`;
    }
    if (x.from === 'ai' && described) return `New artist · for “${short}”`;
    return sounds ? `New artist · ${sounds}` : 'New artist';
  };
  const asMix = (x: Scored): MixTrack => {
    const { from: _f, prior: _p, ...t } = x.t as Candidate;
    return { ...t, isNew: x.kind !== 'library', why: label(x) };
  };

  // Your artists first, then new artists; each part flows on its own.
  const lift = liftFor(moods);
  const flow = (list: MixTrack[]) => (useSound ? orderForFlow(list, { lift }) : list);
  const ordered = [...flow(yours.map(asMix)), ...flow(fresh.map(asMix))];

  const heard = [...reading.heard];
  for (const g of ai?.genres ?? []) if (!heard.includes(g)) heard.push(g);
  if (ai?.language && !heard.includes(ai.language)) heard.push(ai.language);
  const title = text
    ? text.length > 42
      ? `${text.slice(0, 40).trim()}…`
      : text
    : parts.map((m) => m.name.toLowerCase()).join(' + ');
  setLearnContext(moods);
  lap('mix ready');
  return { tracks: ordered, info: { title, recipe, moods, heard: heard.slice(0, 8) } };
}

// Finds a song on Spotify by title and artist. Only accepts a result by that
// artist, so a made-up or misremembered suggestion is dropped, not swapped
// for something unrelated.
async function findOnSpotify(name: string, fullArtist: string, id?: string): Promise<Track | null> {
  // "Lauryn Hill featuring D'Angelo" -> "Lauryn Hill"
  const artist = fullArtist.split(/\s+(?:feat\.?|featuring|ft\.?|with|x|&)\s+|,\s*/i)[0].trim() || fullArtist;
  const q = `track:"${name.replace(/"/g, '')}" artist:"${artist.replace(/"/g, '')}"`;
  const r = await api<any>(`/search?type=track&limit=5&market=from_token&q=${encodeURIComponent(q)}`).catch(() => null);
  const items: any[] = (r?.tracks?.items ?? []).filter((t: any) => t?.id && t.is_playable !== false);
  const a = norm(artist);
  const byArtist = items.filter((t) =>
    t.artists?.some((x: any) => norm(x.name ?? '') === a || norm(x.name ?? '').includes(a) || a.includes(norm(x.name ?? ''))),
  );
  // The title must match too (one contains the other), so an invented title
  // is dropped instead of being swapped for some other song by the artist.
  const want = norm(name);
  const titled = byArtist.filter((t) => {
    const got = norm(t.name ?? '');
    return got && want && (got === want || got.startsWith(want) || want.startsWith(got));
  });
  const best = (id && titled.find((t) => t.id === id)) || titled.find((t) => norm(t.name) === want) || titled[0];
  return best ? toTrack(best) : null;
}

// Spotify search; one call per query (10 songs each in Development Mode).
export const spotifyFind: FindFn = async (queries, exclude) => {
  const results = await Promise.all(
    queries.map((q) => {
      const broad = q.startsWith('genre:');
      const offset = broad ? Math.floor(Math.random() * 30) : 0;
      return api<any>(`/search?type=track&limit=10&offset=${offset}&q=${encodeURIComponent(q)}`).catch(() => null);
    }),
  );
  // Take songs from each query in turn so one query doesn't fill the mix.
  const lists = results.map((r) => ((r?.tracks?.items ?? []) as any[]).filter((t) => t?.id && !exclude.has(t.id)).map(toTrack));
  lists.forEach((l) => l.sort(() => Math.random() - 0.5));
  const out: Track[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
};

// ---------- Rediscover ----------

export type Rediscovery = TasteTrack & { reason: string };

export function rediscover(p: Profile): Rediscovery[] {
  const sixMonthsAgo = Date.now() - 1000 * 60 * 60 * 24 * 182;
  const out: Rediscovery[] = [];
  for (const t of p.tracks) {
    if (t.short || t.hours.length) continue; // you still play it
    if (t.long) {
      out.push({ ...t, reason: 'You used to play this a lot' });
    } else if (t.savedAt && new Date(t.savedAt).getTime() < sixMonthsAgo) {
      const d = new Date(t.savedAt);
      out.push({ ...t, reason: `Liked in ${d.toLocaleString('en', { month: 'short' })} ${d.getFullYear()}` });
    }
  }
  return out.sort((a, b) => b.affinity - a.affinity).slice(0, 40);
}

// ---------- Your songs for a mood (the home screen's discs) ----------

// The songs from your library that best fit a mood: by how they sound when
// that is known, otherwise by their artists' genres. Cheap: no network.
export function songsForMood(p: Profile, mood: MoodId, n = 5): TasteTrack[] {
  const target = MOOD_TARGETS[mood];
  const m = moodById(mood);
  const maxAffinity = Math.max(1, ...p.tracks.map((t) => t.affinity));
  return p.tracks
    .filter((t) => t.image || t.tint)
    .map((t) => {
      const s = soundOf(t.id);
      const fit = s ? soundFit(s, target) : genreFit(t, m, p.artists) * 0.8;
      return { t, score: fit * 2 + (t.affinity / maxAffinity) * 0.8 };
    })
    .sort((a, b) => b.score - a.score)
    .filter((x, i, a) => a.findIndex((y) => y.t.artists[0]?.id === x.t.artists[0]?.id) === i)
    .slice(0, n)
    .map((x) => x.t);
}
