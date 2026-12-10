import { TINT_API_URL } from './config';
import type { AiSound } from './sound';
import { MOODS, type MoodId } from './theme';

// Asks Tint's helper server to read a description with a free model.
// With your Spotify, a summary of how you listen and a numbered list of your
// songs go too (this is your own player), so the picks are made for you.

export type AiReading = {
  moods: MoodId[];
  genres: string[];
  artists: string[];
  decade: { from: number; to: number } | null;
  language: string | null;
  sound: AiSound;
  songs: { title: string; artist: string }[];
  yours: number[]; // numbers from your song list that fit, best first
};

export type Personal = { listener: string; library: string };

export const aiAvailable = () => TINT_API_URL.length > 0;

const ids = new Set<string>(MOODS.map((m) => m.id));

export async function askAI(
  text: string,
  moods: MoodId[],
  taste = '',
  ms = 100000,
  personal?: Personal,
  avoid: string[] = [],
): Promise<AiReading | null> {
  if (!aiAvailable() || (!text.trim() && !moods.length)) return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    const res = await fetch(`${TINT_API_URL.replace(/\/$/, '')}/describe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: text.trim().slice(0, 300),
        moods,
        taste: taste.trim().slice(0, 200),
        ...personal,
        avoid: avoid.slice(0, 20),
      }),
      signal: abort.signal,
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const r = (await res.json()) as AiReading;
    return {
      moods: (r.moods ?? []).filter((m) => ids.has(m)),
      genres: r.genres ?? [],
      artists: r.artists ?? [],
      decade: r.decade ?? null,
      language: r.language ?? null,
      sound: r.sound ?? {},
      songs: r.songs ?? [],
      yours: (r.yours ?? []).filter((n) => Number.isInteger(n)),
    };
  } catch (e) {
    if (__DEV__) console.log(`[tint] AI unavailable (${(e as Error).message}); using word lists`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
