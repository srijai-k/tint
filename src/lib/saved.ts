import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { ratingOf } from './learn';
import { api, SpotifyError } from './spotify';
import { Track, toTrack } from './taste';
import type { MoodId } from './theme';

// Playlists you saved, for the Library. Every save is kept on this device
// (so it works in demo mode too). With Spotify, the playlists Tint saved to
// your account before are picked up as well, and so are your own playlists
// (private ones too: ones you made or collaborate on). Their songs are read
// when you open one.

export type SavedPlaylist = {
  id: string; // 'local:<time>' or 'spotify:<playlist id>'
  title: string;
  savedAt: number;
  moods: MoodId[];
  tracks: Track[]; // empty for a Spotify playlist not opened yet
  count: number;
  image?: string;
  url?: string;
  spotifyId?: string;
  yours?: boolean; // one of your own Spotify playlists, not made with Tint
  snap?: string; // Spotify's version of the playlist: it changes when songs do
};

const KEY = 'tint.saved.v1';
const SPOTIFY_KEY = 'tint.saved.spotify.v1'; // your Spotify playlists as last read, shown while Spotify is busy
const MADE_WITH = 'Made with Tint';

let mine: SavedPlaylist[] = [];
let fromSpotify: SavedPlaylist[] = [];
let list: SavedPlaylist[] = [];
const subs = new Set<() => void>();

function changed() {
  // A playlist saved here and also found on Spotify shows once.
  const known = new Set(mine.map((p) => p.spotifyId).filter(Boolean));
  list = [...mine, ...fromSpotify.filter((p) => !known.has(p.spotifyId))].sort((a, b) => b.savedAt - a.savedAt);
  subs.forEach((s) => s());
}

const loaded = Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(SPOTIFY_KEY)])
  .then(([raw, last]) => {
    if (raw) mine = JSON.parse(raw) as SavedPlaylist[];
    if (last && !fromSpotify.length) fromSpotify = JSON.parse(last) as SavedPlaylist[];
    changed();
  })
  .catch(() => {});

const keepSpotify = () => AsyncStorage.setItem(SPOTIFY_KEY, JSON.stringify(fromSpotify)).catch(() => {});

// Why your Spotify playlists could not be read just now (null when fine).
let problem: string | null = null;
const setProblem = (p: string | null) => {
  if (p === problem) return;
  problem = p;
  subs.forEach((s) => s());
};
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function persist() {
  AsyncStorage.setItem(KEY, JSON.stringify(mine)).catch(() => {});
}

export async function savePlaylist(p: Omit<SavedPlaylist, 'id' | 'savedAt' | 'count'>) {
  await loaded;
  const entry: SavedPlaylist = { ...p, id: `local:${Date.now()}`, savedAt: Date.now(), count: p.tracks.length };
  mine = [entry, ...mine];
  persist();
  changed();
  return entry;
}

export function removePlaylist(id: string) {
  mine = mine.filter((p) => p.id !== id);
  fromSpotify = fromSpotify.filter((p) => p.id !== id);
  persist();
  changed();
}

// The playlists in your Spotify account: the ones Tint made, and your own.
// Read once per launch. Only playlists you own or collaborate on: Spotify
// does not let apps like this read the songs of other people's playlists.
let asked: Promise<void> | null = null;
export function loadSpotifyPlaylists() {
  asked ??= (async () => {
    const found: SavedPlaylist[] = [];
    const me = await api<{ id: string }>('/me');
    for (let offset = 0; offset < 200; offset += 50) {
      const page = await api<{ items: any[]; next: string | null }>(`/me/playlists?limit=50&offset=${offset}`);
      for (const pl of page.items ?? []) {
        if (!pl) continue;
        if (!String(pl.description ?? '').includes(MADE_WITH)) {
          if (pl.owner?.id !== me.id && !pl.collaborative) continue;
          found.push({
            id: `spotify:${pl.id}`,
            spotifyId: pl.id,
            title: String(pl.name ?? 'Playlist'),
            savedAt: 0,
            moods: [],
            tracks: [],
            count: pl.items?.total ?? pl.tracks?.total ?? 0,
            image: pl.images?.[0]?.url,
            url: pl.external_urls?.spotify,
            yours: true,
            snap: pl.snapshot_id,
          });
          continue;
        }
        const [title, day] = String(pl.name ?? 'Playlist').split(' · ');
        const when = day ? Date.parse(`${day} ${new Date().getFullYear()}`) : NaN;
        found.push({
          id: `spotify:${pl.id}`,
          spotifyId: pl.id,
          title: title || 'Playlist',
          savedAt: Number.isFinite(when) ? Math.min(when, Date.now()) : 0,
          moods: [],
          tracks: [],
          count: pl.items?.total ?? pl.tracks?.total ?? 0,
          image: pl.images?.[0]?.url,
          url: pl.external_urls?.spotify,
        });
      }
      if (!page.next) break;
    }
    // Songs already read for a playlist are kept.
    const had = new Map(fromSpotify.map((p) => [p.id, p.tracks]));
    fromSpotify = found.map((p) => ({ ...p, tracks: had.get(p.id) ?? [] }));
    keepSpotify();
    setProblem(null);
    changed();
  })().catch((e) => {
    asked = null; // try again next time the Library opens
    const wait = e instanceof SpotifyError && e.status === 429 ? (e.retryAfter ?? 60) : 0;
    if (__DEV__) console.log(`[tint] could not read your Spotify playlists: ${(e as Error).message}`);
    setProblem(
      wait
        ? `Spotify is limiting requests, so your playlists could not be read. Trying again in ${wait < 90 ? `${Math.ceil(wait)} seconds` : `${Math.ceil(wait / 60)} minutes`}.`
        : `Your Spotify playlists could not be read (${(e as Error).message}).`,
    );
    // Try again by itself once Spotify says it is fine to.
    if (wait && wait < 3600) {
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(() => loadSpotifyPlaylists(), wait * 1000 + 500);
    }
  });
  return asked;
}

// ---------- The songs in all your playlists ----------
// Read once and kept on this device; a playlist is read again only when it
// changes (Spotify gives each version a new snapshot id). Up to 40
// playlists, 300 songs each.
// Kept lean (browsers only allow a few MB): id, title and artists.
type Lean = [id: string, name: string, artists: [id: string, name: string][]];
type Cached = { snap: string; name: string; songs: Lean[] };
const lean = (t: Track): Lean => [t.id, t.name.slice(0, 80), t.artists.slice(0, 3).map((a) => [a.id, a.name])];
const full = ([id, name, artists]: Lean): Track => ({
  id,
  uri: `spotify:track:${id}`,
  name,
  artists: artists.map(([aid, aname]) => ({ id: aid, name: aname })),
  album: '',
});
const SONGS_KEY = 'tint.plsongs.v2';
let songCache: Record<string, Cached> = {};
const songsLoaded = AsyncStorage.getItem(SONGS_KEY)
  .then((raw) => {
    if (raw) songCache = JSON.parse(raw) as Record<string, Cached>;
  })
  .catch(() => {});
const keepSongs = () => AsyncStorage.setItem(SONGS_KEY, JSON.stringify(songCache)).catch(() => {});

async function readAll(id: string, max = 500): Promise<Track[]> {
  const out: Track[] = [];
  for (let offset = 0; offset < max; offset += 100) {
    const page = await api<{ items: any[]; next: string | null }>(`/playlists/${id}/items?limit=100&offset=${offset}`);
    for (const it of page.items ?? []) {
      const t = it?.item ?? it?.track;
      if (t?.id && (t.type === 'track' || t.uri?.startsWith('spotify:track:'))) out.push(toTrack(t));
    }
    if (!page.next) break;
  }
  return out;
}

let refreshing: Promise<void> | null = null;
export function refreshPlaylistSongs() {
  refreshing ??= (async () => {
    await Promise.all([songsLoaded, loadSpotifyPlaylists()]);
    const mine = fromSpotify.filter((p) => p.yours && p.spotifyId && p.count).slice(0, 40);
    const keep = new Set(mine.map((p) => p.spotifyId!));
    for (const id of Object.keys(songCache)) if (!keep.has(id)) delete songCache[id];
    // One at a time, gently: Spotify limits how fast apps may ask.
    for (const p of mine) {
      const id = p.spotifyId!;
      if (songCache[id]?.snap === p.snap) continue;
      try {
        songCache[id] = { snap: p.snap ?? '', name: p.title, songs: (await readAll(id, 300)).map(lean) };
        keepSongs();
      } catch {
        break; // probably rate limited: carry on next time
      }
    }
    keepSongs();
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// Every playlist of yours with its songs, as far as read so far.
export async function yourPlaylists(): Promise<{ name: string; tracks: Track[] }[]> {
  await songsLoaded;
  return Object.values(songCache).map((c) => ({ name: c.name, tracks: (c.songs ?? []).map(full) }));
}

// The songs from all your playlists, for learning your taste.
export async function yourPlaylistSongs(): Promise<Track[]> {
  return (await yourPlaylists()).flatMap((p) => p.tracks);
}

// The songs of a saved playlist, reading them from Spotify the first time.
export async function playlistTracks(p: SavedPlaylist): Promise<Track[]> {
  if (p.tracks.length || !p.spotifyId) return p.tracks;
  const out: Track[] = [];
  for (let offset = 0; offset < 300; offset += 100) {
    const page = await api<{ items: any[]; next: string | null }>(`/playlists/${p.spotifyId}/items?limit=100&offset=${offset}`);
    for (const it of page.items ?? []) {
      const t = it?.item ?? it?.track;
      if (t?.type === 'track' || t?.uri?.startsWith('spotify:track:')) out.push(toTrack(t));
    }
    if (!page.next) break;
  }
  fromSpotify = fromSpotify.map((x) => (x.id === p.id ? { ...x, tracks: out, count: out.length } : x));
  keepSpotify();
  changed();
  return out;
}

const subscribe = (l: () => void) => {
  subs.add(l);
  return () => {
    subs.delete(l);
  };
};
export const useSavedPlaylists = () =>
  useSyncExternalStore(
    subscribe,
    () => list,
    () => list,
  );
export const savedById = (id: string) => list.find((p) => p.id === id);
export const useSpotifyProblem = () =>
  useSyncExternalStore(
    subscribe,
    () => problem,
    () => problem,
  );

// Liked songs: the ones you hearted in Tint first, then your Spotify liked
// songs, newest first. A song you disliked in Tint is left out.
export function likedSongs(hearted: { t: Track }[], library: (Track & { savedAt?: string })[]): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const { t } of hearted) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  const spotify = library.filter((t) => t.savedAt).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''));
  for (const t of spotify) {
    if (seen.has(t.id) || ratingOf(t.id) === -1) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}
