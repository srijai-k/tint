import type { Lyrics } from './lyrics';

export type BeatGrid = { period: number; phase: number; strength: number };

// Guesses a song's beat from when its words are sung. Singers land on the
// beat (or half-beats), so word start times cluster on a regular grid. For
// each candidate tempo, measure how tightly the words line up with it
// ("vector strength") and keep the best one.
export function gridFromLyrics(lyrics: Lyrics | null): BeatGrid | null {
  if (!lyrics || lyrics.kind !== 'synced') return null;
  const onsets = lyrics.wordTimed ? lyrics.lines.flatMap((l) => l.words.map((w) => w.start)) : lyrics.lines.map((l) => l.start);
  if (onsets.length < 16) return null;

  let best: BeatGrid | null = null;
  let bestScore = 0;
  // 180 BPM down to 70 BPM.
  for (let period = 333; period <= 857; period += 3) {
    let x = 0;
    let y = 0;
    for (const t of onsets) {
      const a = (2 * Math.PI * (t % period)) / period;
      x += Math.cos(a);
      y += Math.sin(a);
    }
    const strength = Math.hypot(x, y) / onsets.length;
    // Gentle preference for common tempos around 100-120 BPM.
    const bpm = 60000 / period;
    const score = strength * Math.exp(-(((bpm - 112) / 60) ** 2));
    if (score > bestScore) {
      bestScore = score;
      const phase = ((Math.atan2(y, x) / (2 * Math.PI)) * period + period) % period;
      best = { period, phase, strength };
    }
  }
  if (!best || best.strength < (lyrics.wordTimed ? 0.22 : 0.35)) return null;
  // Very fast grids are usually half-beats: pulse on every other one.
  if (best.period < 420) best = { ...best, period: best.period * 2 };
  return best;
}

// Demo songs: a steady 96 BPM.
export const DEMO_GRID: BeatGrid = { period: 625, phase: 0, strength: 1 };
