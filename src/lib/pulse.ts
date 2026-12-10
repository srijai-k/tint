import { useSyncExternalStore } from 'react';
import { Animated, Platform } from 'react-native';
import type { BeatGrid } from './beat';

// The app's heartbeat. Two values anything can move with:
// - energy: smooth, 0..1, how much is going on (light, size, glow)
// - beat:   sharp, 0..1, jumps on each beat and falls away (hits, flashes)
//
// Spotify's audio is copy-protected, so the stream itself cannot be
// analysed. Where the beat comes from, best first:
// 1. the microphone, if turned on: real onsets from the room (bass and drums)
// 2. a beat grid guessed from when the lyrics' words are sung (see beat.ts)
// 3. kicks on every new lyric word and line
// plus a slow breath whenever music plays.

export const energy = new Animated.Value(0);
export const beat = new Animated.Value(0);

let playing = false;
let clockReader: (() => number) | null = null;
let grid: BeatGrid | null = null;
let kickEnv = 0;
let micBeatEnv = 0;
let micLevel = 0;
let shownEnergy = 0;
let shownBeat = 0;
let frame: number | null = null;
let last = 0;

type MicState = 'off' | 'starting' | 'on' | 'denied' | 'unsupported';
let mic: MicState = Platform.OS === 'web' ? 'off' : 'unsupported';
const micSubs = new Set<() => void>();
let stream: MediaStream | null = null;
let audio: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;
let prevBins: Float32Array | null = null;
let fluxAvg = 0;
let levelPeak = 0.05;
let lastOnset = 0;

const raf = (cb: (t: number) => void) =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(cb)
    : (setTimeout(() => cb(Date.now()), 16) as unknown as number);

// Spectral flux on the low end: how much louder the bass got since last frame.
function readMic(t: number) {
  if (!analyser || !bins || !prevBins) return;
  analyser.getByteFrequencyData(bins);
  let flux = 0;
  let level = 0;
  for (let i = 1; i < 12; i++) {
    const v = bins[i] / 255;
    flux += Math.max(0, v - prevBins[i]);
    level += v;
    prevBins[i] = v;
  }
  level /= 11;
  levelPeak = Math.max(level, levelPeak * 0.998, 0.05);
  micLevel = Math.min(1, level / levelPeak);
  fluxAvg = fluxAvg * 0.95 + flux * 0.05;
  if (flux > fluxAvg * 1.6 + 0.04 && t - lastOnset > 170) {
    lastOnset = t;
    micBeatEnv = Math.min(1, 0.6 + flux * 2);
  }
}

function tick(t: number) {
  const dt = Math.min(64, t - (last || t));
  last = t;
  const f = dt / 16;

  kickEnv *= Math.pow(0.86, f);
  micBeatEnv *= Math.pow(0.84, f);

  let gridEnv = 0;
  const micOn = mic === 'on';
  if (micOn) readMic(t);
  else micLevel = 0;

  if (playing && grid && clockReader && !micOn) {
    const pos = clockReader();
    const n = Math.floor((pos - grid.phase) / grid.period);
    const since = pos - grid.phase - n * grid.period;
    // Strong on the first beat of each bar, softer on the others.
    const accent = ((n % 4) + 4) % 4 === 0 ? 1 : 0.62;
    gridEnv = Math.exp(-since / 170) * accent * Math.min(1, 0.55 + grid.strength);
  }

  const beatTarget = playing ? Math.min(1, Math.max(gridEnv, micBeatEnv, kickEnv)) : 0;
  const breath = playing ? 0.2 + 0.08 * Math.sin((t / 1000) * Math.PI * 0.45) : 0;
  const energyTarget = playing ? Math.min(1, breath + beatTarget * 0.45 + micLevel * 0.4) : 0;

  // Beat: snap up, fall fast. Energy: rise quickly, settle slowly (like light).
  shownBeat += (beatTarget - shownBeat) * (beatTarget > shownBeat ? 0.85 : 0.25);
  shownEnergy += (energyTarget - shownEnergy) * (energyTarget > shownEnergy ? 0.3 : 0.06);
  beat.setValue(shownBeat);
  energy.setValue(shownEnergy);

  if (playing || shownEnergy > 0.002 || shownBeat > 0.002) frame = raf(tick);
  else {
    frame = null;
    shownEnergy = shownBeat = 0;
    energy.setValue(0);
    beat.setValue(0);
  }
}

function ensureLoop() {
  if (frame === null) {
    last = 0;
    frame = raf(tick);
  }
}

export function setPlaying(p: boolean) {
  playing = p;
  ensureLoop();
}

export function setClockReader(fn: (() => number) | null) {
  clockReader = fn;
}

export function setBeatGrid(g: BeatGrid | null) {
  grid = g;
}

export function kick(amount = 0.5) {
  if (!playing) return;
  kickEnv = Math.min(1, kickEnv + amount);
  ensureLoop();
}

// ---------- Microphone ----------

const setMic = (m: MicState) => {
  mic = m;
  micSubs.forEach((s) => s());
};

export const useMic = () =>
  useSyncExternalStore(
    (l) => {
      micSubs.add(l);
      return () => micSubs.delete(l);
    },
    () => mic,
    () => mic,
  );

export async function startMic() {
  if (Platform.OS !== 'web' || !navigator.mediaDevices?.getUserMedia) return setMic('unsupported');
  setMic('starting');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    audio = new AudioContext();
    const source = audio.createMediaStreamSource(stream);
    analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.35;
    source.connect(analyser);
    bins = new Uint8Array(analyser.frequencyBinCount);
    prevBins = new Float32Array(analyser.frequencyBinCount);
    setMic('on');
    ensureLoop();
  } catch {
    setMic('denied');
  }
}

export function stopMic() {
  stream?.getTracks().forEach((t) => t.stop());
  audio?.close().catch(() => {});
  stream = null;
  audio = null;
  analyser = null;
  bins = null;
  prevBins = null;
  if (mic !== 'unsupported') setMic('off');
}
