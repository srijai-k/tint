// Where a song is right now, without asking Spotify every frame:
// remember a position and when it was measured, then count forward.
export type Clock = { positionMs: number; at: number; playing: boolean; durationMs: number };

export const STOPPED: Clock = { positionMs: 0, at: 0, playing: false, durationMs: 0 };

export function positionOf(c: Clock) {
  if (!c.playing) return c.positionMs;
  const p = c.positionMs + (Date.now() - c.at);
  return c.durationMs ? Math.min(p, c.durationMs) : p;
}

export const startClock = (durationMs = 0, positionMs = 0): Clock => ({
  positionMs,
  at: Date.now(),
  playing: true,
  durationMs,
});

export const pauseClock = (c: Clock): Clock => ({ ...c, positionMs: positionOf(c), at: Date.now(), playing: false });
export const resumeClock = (c: Clock): Clock => ({ ...c, at: Date.now(), playing: true });
