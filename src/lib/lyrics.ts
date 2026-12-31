import { useEffect, useState } from 'react';
import { TINT_API_URL } from './config';
import { Track } from './taste';

// Lyrics come from LRCLIB (lrclib.net), a free, open lyrics database with
// timestamps. Spotify's API has no lyrics. Only the song title, artist,
// album and length are sent.

export type Word = { text: string; start: number };
export type Line = { start: number; end: number; text: string; words: Word[] };
export type Lyrics =
  | { kind: 'synced'; lines: Line[]; wordTimed: boolean }
  | { kind: 'plain'; text: string }
  | { kind: 'instrumental' }
  | { kind: 'none' };

const cache = new Map<string, Lyrics>();

// ---------- Parsing ----------

const unquote = (v: string) => {
  v = v.trim();
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  if (v.startsWith('"') && v.endsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {
      return v.slice(1, -1);
    }
  }
  return v;
};

// Word-timed lyrics arrive as a small YAML document. This reads just the
// fields needed (lines → text/start_ms/end_ms, words → text/start_ms).
function parseLyricsFile(doc: string): Line[] {
  const lines: Line[] = [];
  let line: Line | null = null;
  let word: Word | null = null;
  let inLines = false;
  for (const raw of doc.split('\n')) {
    if (/^lines:/.test(raw)) {
      inLines = true;
      continue;
    }
    if (!inLines) continue;
    let m: RegExpMatchArray | null;
    if ((m = raw.match(/^- text: ?(.*)$/))) {
      line = { start: 0, end: 0, text: unquote(m[1]), words: [] };
      lines.push(line);
      word = null;
    } else if (line && (m = raw.match(/^ {2}start_ms: (\d+)/))) line.start = +m[1];
    else if (line && (m = raw.match(/^ {2}end_ms: (\d+)/))) line.end = +m[1];
    else if (line && (m = raw.match(/^ {2}- text: ?(.*)$/))) {
      word = { text: unquote(m[1]), start: line.start };
      line.words.push(word);
    } else if (word && (m = raw.match(/^ {4}start_ms: (\d+)/))) word.start = +m[1];
  }
  return lines.filter((l) => l.text.trim());
}

// Plain LRC: "[01:23.45] a line". Word times are estimated by word length.
function parseLrc(lrc: string): Line[] {
  const out: Line[] = [];
  for (const raw of lrc.split('\n')) {
    const m = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)$/);
    if (!m) continue;
    out.push({ start: (+m[1] * 60 + +m[2]) * 1000, end: 0, text: m[3], words: [] });
  }
  // An empty timestamp marks where the singing stops: it ends the line before.
  out.forEach((l, i) => {
    const next = out[i + 1];
    if (l.text.trim() && next && !next.text.trim()) l.end = next.start;
  });
  return out.filter((l) => l.text.trim());
}

// Word-timed lyrics give words (or syllables) without their spaces. Put
// back a space wherever the full line has one, so words never run together.
function spaced(l: Line): Word[] {
  let at = 0;
  return l.words.map((w) => {
    const t = w.text.trim();
    const found = l.text.indexOf(t, at);
    if (found < 0) return { ...w, text: /\s$/.test(w.text) ? w.text : w.text + ' ' };
    at = found + t.length;
    return { ...w, text: t + (/\s/.test(l.text[at] ?? ' ') ? ' ' : '') };
  });
}

// Fill in missing ends and word timings so every line can animate.
function finish(lines: Line[], durationMs: number): Line[] {
  return lines.map((l, i) => {
    const nextStart = lines[i + 1]?.start ?? Math.max(l.start + 4000, durationMs);
    const end = l.end > l.start ? l.end : Math.min(nextStart, l.start + 6000);
    if (l.words.length) return { ...l, end, words: spaced(l) };
    const parts = l.text
      .split(/(\s+)/)
      .filter((p) => p.trim())
      .map((p) => p + ' ');
    const total = parts.reduce((n, p) => n + p.length, 0) || 1;
    // Sing across ~85% of the gap, so the last word is not left hanging.
    const span = (end - l.start) * 0.85;
    let t = l.start;
    const words = parts.map((p) => {
      const w = { text: p, start: Math.round(t) };
      t += (p.length / total) * span;
      return w;
    });
    return { ...l, end, words };
  });
}

// ---------- Fetching ----------

const clean = (s: string) => s.replace(/\s*[-(\[].*?(remaster|version|edit|live|mono|stereo).*$/i, '').trim();

async function fetchLyrics(track: Track): Promise<Lyrics> {
  const artist = track.artists[0]?.name ?? '';
  const params = new URLSearchParams({ track_name: clean(track.name), artist_name: artist });
  if (track.album) params.set('album_name', track.album);
  if (track.durationMs) params.set('duration', String(Math.round(track.durationMs / 1000)));

  let found: any = null;
  const exact = await fetch(`https://lrclib.net/api/get?${params}`);
  if (exact.ok) found = await exact.json();
  else {
    // Loose search when the exact match fails (different album name, etc.).
    const q = new URLSearchParams({ track_name: clean(track.name), artist_name: artist });
    const res = await fetch(`https://lrclib.net/api/search?${q}`);
    const list: any[] = res.ok ? await res.json() : [];
    found = list.find((x) => x.syncedLyrics) ?? list[0] ?? null;
  }
  if (!found) return { kind: 'none' };
  if (found.instrumental) return { kind: 'instrumental' };

  const duration = track.durationMs ?? (found.duration ?? 0) * 1000;
  if (found.lyricsfile && found.hasWordSync) {
    const lines = parseLyricsFile(found.lyricsfile);
    if (lines.length) return { kind: 'synced', lines: finish(lines, duration), wordTimed: true };
  }
  if (found.syncedLyrics) {
    const lines = parseLrc(found.syncedLyrics);
    if (lines.length) return { kind: 'synced', lines: finish(lines, duration), wordTimed: false };
  }
  if (found.plainLyrics) return { kind: 'plain', text: found.plainLyrics };
  return { kind: 'none' };
}

// Demo songs are made up, so they get made-up lines (written for this app).
const DEMO_LINES = [
  'The kettle hums a song it never learned',
  'Streetlights blinking out one at a time',
  'I kept the window open just in case',
  'You said the city sounds like the sea',
  'Every colour slower than the last',
  'Hold this moment like a warm cup',
  'Nothing here is asking to be fixed',
  'We were loud, and then we were the room',
  'Turn it up, the night is listening',
  'Paper boats on a river made of light',
  'Some songs only work at two a.m.',
  'And this is one of them',
];

function demoLyrics(track: Track): Lyrics {
  const seed = [...track.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const lines: Line[] = [];
  let t = 2500;
  for (let i = 0; i < 40; i++) {
    const text = DEMO_LINES[(seed + i) % DEMO_LINES.length];
    lines.push({ start: t, end: 0, text, words: [] });
    t += 3200 + ((seed * (i + 3)) % 1400);
  }
  return { kind: 'synced', lines: finish(lines, 180000), wordTimed: false };
}

// ---------- English letters ----------

// True when the lyrics use letters from another script (Tamil, Hindi, Korean...).
// (Plain ranges: Greek to Indic, Thai, Georgian..., then kana, CJK and Hangul.)
const otherScript = /[Ͱ-᷿぀-ヿ㐀-鿿가-힯]/;
export function hasOtherScript(l: Lyrics | null): boolean {
  if (!l) return false;
  if (l.kind === 'synced') return l.lines.some((x) => otherScript.test(x.text));
  if (l.kind === 'plain') return otherScript.test(l.text);
  return false;
}

const lettersCache = new Map<string, Lyrics>();

// The same lyrics, written in English letters by Tint's helper server.
// Only the lyric lines are sent. Timings stay; word timings are re-spread.
async function toEnglishLetters(l: Lyrics, durationMs: number): Promise<Lyrics> {
  const texts = l.kind === 'synced' ? l.lines.map((x) => x.text) : l.kind === 'plain' ? l.text.split('\n') : [];
  if (!texts.length || !TINT_API_URL) return l;
  const res = await fetch(`${TINT_API_URL.replace(/\/$/, '')}/romanize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lines: texts }),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  const out: string[] = (await res.json()).lines ?? [];
  const at = (i: number) => out[i] ?? texts[i];
  if (l.kind === 'plain') return { kind: 'plain', text: texts.map((_, i) => at(i)).join('\n') };
  if (l.kind !== 'synced') return l;
  const lines = l.lines.map((x, i) => ({ start: x.start, end: x.end, text: at(i), words: [] as Word[] }));
  return { kind: 'synced', lines: finish(lines, durationMs), wordTimed: false };
}

// Gives back the lyrics in English letters when `on` and they need it;
// otherwise the lyrics as they are. `busy` while the letters are on the way.
export function useEnglishLetters(track: Track | null | undefined, lyrics: Lyrics | null, on: boolean) {
  const key = track?.uri ?? '';
  const needed = on && hasOtherScript(lyrics);
  const [state, setState] = useState<{ key: string; lyrics: Lyrics | null; failed: boolean }>({
    key: '',
    lyrics: null,
    failed: false,
  });

  useEffect(() => {
    if (!needed || !lyrics || !track) return;
    let alive = true;
    const t = setTimeout(async () => {
      const hit = lettersCache.get(key);
      if (hit) return setState({ key, lyrics: hit, failed: false });
      try {
        const r = await toEnglishLetters(lyrics, track.durationMs ?? 0);
        lettersCache.set(key, r);
        if (alive) setState({ key, lyrics: r, failed: false });
      } catch {
        if (alive) setState({ key, lyrics: null, failed: true });
      }
    }, 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [needed, lyrics, track, key]);

  const ready = needed && state.key === key && state.lyrics;
  return {
    lyrics: ready ? state.lyrics : lyrics,
    busy: needed && state.key !== key,
    failed: needed && state.key === key && state.failed,
    available: hasOtherScript(lyrics),
  };
}

export function useLyrics(track: Track | null | undefined, enabled: boolean) {
  const key = track ? track.uri : '';
  const [state, setState] = useState<{ key: string; lyrics: Lyrics | null; loading: boolean }>({
    key: '',
    lyrics: null,
    loading: false,
  });

  useEffect(() => {
    if (!enabled || !track) return;
    let alive = true;
    const hit = cache.get(key);
    const run = async () => {
      if (hit) return setState({ key, lyrics: hit, loading: false });
      setState({ key, lyrics: null, loading: true });
      let result: Lyrics;
      try {
        result = track.uri.startsWith('demo:') ? demoLyrics(track) : await fetchLyrics(track);
      } catch {
        result = { kind: 'none' };
      }
      cache.set(key, result);
      if (alive) setState({ key, lyrics: result, loading: false });
    };
    const t = setTimeout(run, 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [key, enabled, track]);

  const current = state.key === key ? state : { lyrics: null, loading: enabled && !!track };
  return { lyrics: current.lyrics, loading: current.loading };
}
