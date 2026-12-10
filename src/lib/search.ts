import { demoSearch } from './demo';
import { api } from './spotify';
import { toTrack, Track } from './taste';

// Search every song on Spotify. In Spotify's development mode one call
// returns at most 10 songs, so a "page" here is a few calls at once.
const PER_CALL = 10;
const CALLS_PER_PAGE = 3;
export const PAGE_SIZE = PER_CALL * CALLS_PER_PAGE;

export type SearchPage = { tracks: Track[]; more: boolean };

export async function searchSongs(mode: 'demo' | 'spotify', query: string, page = 0): Promise<SearchPage> {
  const q = query.trim();
  if (!q) return { tracks: [], more: false };

  if (mode === 'demo') {
    const all = demoSearch(q);
    const tracks = all.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    return { tracks, more: all.length > (page + 1) * PAGE_SIZE };
  }

  const calls = Array.from({ length: CALLS_PER_PAGE }, (_, i) => {
    const offset = page * PAGE_SIZE + i * PER_CALL;
    if (offset >= 1000) return Promise.resolve(null); // Spotify's search limit
    return api<any>(`/search?type=track&limit=${PER_CALL}&offset=${offset}&q=${encodeURIComponent(q)}`).catch((e) => {
      if (i === 0) throw e; // the first call failing is a real error
      return null;
    });
  });
  const results = await Promise.all(calls);

  const seen = new Set<string>();
  const tracks: Track[] = [];
  let total = 0;
  for (const r of results) {
    if (!r?.tracks) continue;
    total = Math.max(total, r.tracks.total ?? 0);
    for (const item of r.tracks.items ?? []) {
      if (!item?.id || seen.has(item.id) || item.is_playable === false) continue;
      seen.add(item.id);
      tracks.push(toTrack(item));
    }
  }
  const more = tracks.length > 0 && (page + 1) * PAGE_SIZE < Math.min(total, 1000);
  return { tracks, more };
}
