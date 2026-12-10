import { CSSProperties, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DEMO_GRID, gridFromLyrics } from '@/lib/beat';
import { positionOf } from '@/lib/clock';
import type { Lyrics } from '@/lib/lyrics';
import type { Track } from '@/lib/taste';
import type { MotionStageProps } from './types';

// Kinetic typography for the song that is playing, like a lyric edit: each
// line is built word by word into a little cluster of mixed sizes and fonts
// (a heavy sans, a serif for small words, handwriting, tall capitals, some
// words turned on their side, one word in colour). A camera glides, zooms and
// turns to follow every new word, and each new line starts somewhere else in
// the world, often turned a quarter or tilted, so the last one slides away.
// Deep navy, soft glow, grain and letterbox bars. The words take the colours
// of the album cover. The song's name is typed in at the start and in long
// breaks. Computer only.

export const MOTION_AVAILABLE = true;

const FONTS =
  'https://fonts.googleapis.com/css2?family=Jost:wght@800;900&family=DM+Serif+Display&family=Caveat:wght@600&family=Bebas+Neue&family=Courier+Prime&display=swap';
const SANS = "'Jost', 'Futura', 'Century Gothic', sans-serif";
const SERIF = "'DM Serif Display', Georgia, serif";
const HAND = "'Caveat', 'Segoe Print', cursive";
const TALL = "'Bebas Neue', 'Arial Narrow', sans-serif";
const MONO = "'Courier Prime', 'Courier New', monospace";

const B = 100; // base word height in world units

const SMALL = /^(the|a|an|to|in|of|and|on|my|i|it|is|for|at|me|we|so|but|or|by|with|you|your|oh|just|that|this|be|im|i'm)$/i;

// ---------- colours from the album ----------

type HSL = [number, number, number];
function toHsl(hex: string): HSL {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0x5b8def;
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
const css = ([h, s, l]: HSL) => `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

// Bright versions of the cover's colours for the coloured words, and whites
// tinted with it for the rest.
function inks(palette: readonly string[]) {
  const hs = (palette.length ? palette : ['#5B8DEF', '#9A86E8', '#1C2A4A']).map(toHsl);
  const colours: string[] = [];
  const hues: number[] = [];
  for (const [h, s] of hs) {
    if (hues.some((x) => Math.min(Math.abs(x - h), 1 - Math.abs(x - h)) < 0.06)) continue;
    hues.push(h);
    colours.push(css([h, Math.max(0.6, s), 0.66]));
  }
  if (colours.length < 2) colours.push(css([hs[0][0], Math.max(0.5, hs[0][1]), 0.8]));
  const [h0, s0] = hs[0];
  return {
    white: css([h0, Math.min(0.3, s0), 0.94]),
    soft: css([hs[1]?.[0] ?? h0, Math.min(0.3, hs[1]?.[1] ?? s0), 0.76]),
    colours,
  };
}
type Inks = ReturnType<typeof inks>;

type Enter = 'pop' | 'drop' | 'slide' | 'type' | 'spin';
type Piece = {
  text: string;
  start: number;
  font: string;
  size: number;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vertical: boolean;
  enter: Enter;
};
type Shape = { start: number; pieces: Piece[]; w: number; h: number; minX: number };
type Block = Shape & { x: number; y: number; angle: number; tilt: number };
type Scene = { kind: 'line'; start: number; block: number } | { kind: 'title'; start: number; text: string };
type Words = { text: string; start: number }[];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const clean = (w: string) => w.replace(/^["'(¿¡]+|[.,!?;:"')]+$/g, '').trim();
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

// Rough letter widths (as a share of the font size) for laying words out without measuring.
const WIDTH: Record<string, number> = { [SANS]: 0.6, [SERIF]: 0.5, [HAND]: 0.42, [TALL]: 0.42, [MONO]: 0.6 };

// One line as a cluster of words: big words on their own rows, small words
// tucked beside them, sometimes the first small words standing on their side.
function layout(words: Words, seed: number, colour: string, ink: Inks): Shape {
  let r = seed || 1;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const longest = words.reduce((m, w, i) => (w.text.length > words[m].text.length && !SMALL.test(w.text) ? i : m), 0);
  const enters: Enter[] = ['pop', 'drop', 'slide', 'type', 'spin'];
  const pieces: Piece[] = [];

  // Some lines start with their small words turned up the left side.
  let lead = 0;
  if (rand() < 0.35) while (lead < 2 && lead < words.length - 1 && SMALL.test(words[lead].text)) lead++;

  let y = 0;
  let rowH = 0;
  let rowW = 0;
  let maxX = 0;
  words.forEach((w, i) => {
    if (i < lead) return;
    const small = SMALL.test(w.text);
    const hero = i === longest;
    let font = SANS;
    let size = B * Math.max(0.72, Math.min(1.1, 6 / Math.max(3, w.text.length)));
    let text = cap(w.text);
    let color = ink.white;
    if (small) {
      const hand = rand() < 0.35;
      font = hand ? HAND : SERIF;
      size = B * (hand ? 0.72 : 0.6);
      text = w.text.toLowerCase();
      color = rand() < 0.5 ? ink.soft : ink.white;
    } else if (hero) {
      size = B * 1.45;
      color = colour;
      if (w.text.length <= 6 && rand() < 0.4) {
        font = TALL;
        size = B * 1.7;
        text = w.text.toUpperCase();
      }
    }
    const wd = text.length * WIDTH[font] * size;
    // Small words sit beside the row when there is room; others start a row.
    if (small && rowW > 0 && rowW + wd < B * 5.5) {
      pieces.push({
        text,
        start: w.start,
        font,
        size,
        color,
        x: rowW + size * 0.22,
        y: y + (rowH - size) * 0.85,
        w: wd,
        h: size,
        vertical: false,
        enter: 'type',
      });
      rowW += size * 0.22 + wd;
    } else {
      y += rowH ? rowH * 0.9 : 0;
      const indent = rowH ? rand() * B * 0.7 : 0;
      pieces.push({
        text,
        start: w.start,
        font,
        size,
        color,
        x: indent,
        y,
        w: wd,
        h: size,
        vertical: false,
        enter: enters[Math.floor(rand() * enters.length)],
      });
      rowH = size;
      rowW = indent + wd;
    }
    maxX = Math.max(maxX, rowW);
  });
  const height = y + rowH;

  // The turned words stand in a column to the left, reading upwards.
  let minX = 0;
  if (lead) {
    let at = height;
    const size = B * 0.62;
    for (let i = 0; i < lead; i++) {
      const text = words[i].text.toLowerCase();
      const len = text.length * WIDTH[SERIF] * size;
      pieces.push({
        text,
        start: words[i].start,
        font: SERIF,
        size,
        color: ink.soft,
        x: -size * 1.05 * (lead - i),
        y: at - len,
        w: size,
        h: len,
        vertical: true,
        enter: 'slide',
      });
      at -= len * 0.2;
    }
    minX = -size * 1.05 * lead;
  }
  pieces.sort((a, b) => a.start - b.start);
  return { start: words[0]?.start ?? 0, pieces, w: maxX - minX, h: height, minX };
}

// Lines (and title cards) from the lyrics, each block placed after the last
// in a new direction.
function build(lyrics: Lyrics | null, track: Track, durationMs: number, ink: Inks) {
  const blocks: Block[] = [];
  const scenes: Scene[] = [{ kind: 'title', start: 0, text: track.name }];
  const lines: { start: number; end: number; words: Words }[] = [];

  if (lyrics?.kind === 'synced' && lyrics.lines.length) {
    lyrics.lines.forEach((l, i) => {
      const next = lyrics.lines[i + 1];
      const end = l.end > l.start ? l.end : (next?.start ?? l.start + 4000);
      let words: Words;
      if (lyrics.wordTimed && l.words.length)
        words = l.words.map((w) => ({ text: clean(w.text), start: w.start })).filter((w) => w.text);
      else {
        const parts = l.text.split(/\s+/).map(clean).filter(Boolean);
        const spread = Math.min((end - l.start) * 0.8, parts.length * 380);
        words = parts.map((text, k) => ({ text, start: l.start + (spread * k) / Math.max(1, parts.length) }));
      }
      if (words.length) lines.push({ start: l.start, end, words });
    });
  } else {
    // No synced lyrics: the artist and the song, in turn.
    const artist = track.artists.map((a) => a.name).join(' & ');
    const total = durationMs || 10 * 60 * 1000;
    for (let t = 4000, i = 0; t < total; t += 4200, i++) {
      const parts = (i % 2 ? track.name : artist).split(/\s+/).map(clean).filter(Boolean);
      lines.push({ start: t, end: t + 4000, words: parts.map((p, k) => ({ text: p, start: t + 260 * k })) });
    }
  }

  lines.forEach((l, i) => {
    const seed = hash(l.words.map((w) => w.text).join(' ') + i);
    const shape = layout(l.words, seed, ink.colours[i % ink.colours.length], ink);
    let x = 0;
    let y = 0;
    let angle = 0;
    const prev = blocks[blocks.length - 1];
    if (prev) {
      const turns = [0, 0, 90, -90, 0, 14, -14];
      const turn = turns[seed % turns.length];
      // Below the last block, or beside it when the camera turns a corner.
      const local = turn === 90 || turn === -90 ? { x: prev.minX + prev.w + B * 1.2, y: 0 } : { x: 0, y: prev.h + B * 1.3 };
      const a = (prev.angle * Math.PI) / 180;
      x = prev.x + local.x * Math.cos(a) - local.y * Math.sin(a);
      y = prev.y + local.x * Math.sin(a) + local.y * Math.cos(a);
      angle = prev.angle + turn;
    }
    blocks.push({ ...shape, x, y, angle, tilt: ((seed >> 3) % 9) - 4 });
    scenes.push({ kind: 'line', start: l.start, block: blocks.length - 1 });
    // A long break before the next line: type the song's name again.
    const next = lines[i + 1];
    if (next && next.start - l.end > 7000) scenes.push({ kind: 'title', start: l.end + 800, text: track.name });
  });
  return { blocks, scenes };
}

// Where the camera looks: the part of the block sung so far, leaning towards
// the newest word so the camera travels with the singing.
function focus(b: Block, shown: number) {
  const seen = b.pieces.slice(0, Math.max(1, shown));
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of seen) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x + p.w);
    y1 = Math.max(y1, p.y + p.h);
  }
  const last = seen[seen.length - 1];
  const cx = ((x0 + x1) / 2) * 0.6 + (last.x + last.w / 2) * 0.4;
  const cy = ((y0 + y1) / 2) * 0.6 + (last.y + last.h / 2) * 0.4;
  const a = (b.angle * Math.PI) / 180;
  return { x: b.x + cx * Math.cos(a) - cy * Math.sin(a), y: b.y + cx * Math.sin(a) + cy * Math.cos(a) };
}

const CSS = `
.k-world { transition: transform 700ms cubic-bezier(.22,.9,.24,1); transform-origin: 0 0; will-change: transform; }
.k-word { position: absolute; white-space: nowrap; line-height: 1; text-shadow: 0 0 22px rgba(255,255,255,.22), 0 0 2px rgba(255,255,255,.25); }
.k-hide { visibility: hidden; }
@keyframes k-pop { 0% { opacity: 0; transform: scale(.2); filter: blur(6px); } 65% { opacity: 1; transform: scale(1.08); filter: blur(0); } 100% { transform: scale(1); } }
@keyframes k-drop { 0% { opacity: 0; transform: translateY(-.7em); filter: blur(5px); } 100% { opacity: 1; transform: none; filter: none; } }
@keyframes k-slide { 0% { opacity: 0; transform: translateX(-.9em); filter: blur(5px); } 100% { opacity: 1; transform: none; filter: none; } }
@keyframes k-spin { 0% { opacity: 0; transform: rotate(-80deg); } 100% { opacity: 1; transform: none; } }
@keyframes k-type { 0% { clip-path: inset(0 100% 0 0); } 100% { clip-path: inset(0 0 0 0); } }
.k-pop { animation: k-pop 300ms cubic-bezier(.2,.9,.25,1) both; transform-origin: 50% 60%; }
.k-drop { animation: k-drop 260ms cubic-bezier(.2,.9,.25,1) both; }
.k-slide { animation: k-slide 260ms cubic-bezier(.2,.9,.25,1) both; }
.k-spin { animation: k-spin 320ms cubic-bezier(.2,.9,.25,1) both; transform-origin: 0 100%; }
.k-type { animation: k-type 240ms steps(8) both; }
.k-vert.k-slide, .k-vert.k-pop, .k-vert.k-drop, .k-vert.k-spin { animation-name: k-type; }
@keyframes k-caret { 50% { opacity: 0; } }
.k-caret { animation: k-caret 1s steps(1) infinite; }
.k-ui { transition: opacity .35s ease; }
.k-btn { display: inline-flex; align-items: center; justify-content: center; cursor: pointer; border: 0; color: #fff; background: transparent; border-radius: 999px; width: 40px; height: 40px; padding: 0; }
.k-btn:hover { background: rgba(255,255,255,.12); }
.k-btn.k-main { width: 48px; height: 48px; background: #fff; color: #111; }
.k-btn.k-main:hover { background: #e9e9e9; }
.k-bar { position: relative; height: 18px; flex: 1; cursor: pointer; display: flex; align-items: center; touch-action: none; }
.k-bar::before { content: ''; position: absolute; left: 0; right: 0; height: 4px; border-radius: 4px; background: rgba(255,255,255,.18); }
.k-fill { position: absolute; left: 0; height: 4px; border-radius: 4px; background: #fff; }
.k-knob { position: absolute; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: #fff; opacity: 0; transition: opacity .2s; }
.k-bar:hover .k-knob { opacity: 1; }
.k-time { font: 500 12px/1 system-ui, sans-serif; color: rgba(255,255,255,.7); font-variant-numeric: tabular-nums; min-width: 34px; }
`;

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.5'/></svg>\")";

const fill: CSSProperties = { position: 'absolute', inset: 0 };
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

const Icon = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d={d} />
  </svg>
);
const PREV = 'M6 5h2v14H6zM20 5v14L9.5 12z';
const NEXT = 'M16 5h2v14h-2zM4 5v14l10.5-7z';
const PLAY = 'M7 4.5v15l13-7.5z';
const PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';
const CLOSE = 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z';

export function MotionStage({
  track,
  lyrics,
  clock,
  playing,
  palette,
  demo,
  onToggle,
  onClose,
  onPrev,
  onNext,
  onSeek,
}: MotionStageProps) {
  const [size, setSize] = useState(() => ({ vw: window.innerWidth, vh: window.innerHeight }));
  const [at, setAt] = useState({ scene: 0, shown: 0, typed: 0 });
  const [idle, setIdle] = useState(false);
  const pulse = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const nowRef = useRef<HTMLSpanElement>(null);
  const durRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<number | null>(null);
  const clockRef = useRef(clock);
  const actions = useRef({ onToggle, onClose, onPrev, onNext, onSeek });
  useEffect(() => {
    clockRef.current = clock;
    actions.current = { onToggle, onClose, onPrev, onNext, onSeek };
  });

  const ink = useMemo(() => inks(palette), [palette]);
  const { blocks, scenes } = useMemo(() => build(lyrics, track, clock.durationMs, ink), [lyrics, track, clock.durationMs, ink]);
  const grid = useMemo(() => gridFromLyrics(lyrics) ?? (demo ? DEMO_GRID : null), [lyrics, demo]);

  useEffect(() => {
    if (document.getElementById('tint-kinetic-fonts')) return;
    const link = document.createElement('link');
    link.id = 'tint-kinetic-fonts';
    link.rel = 'stylesheet';
    link.href = FONTS;
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    const onResize = () => setSize({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Follow the song: the scene, how many of its words are sung, the beat and the timeline.
  useEffect(() => {
    let raf = 0;
    let last = { scene: -1, shown: -1, typed: -1 };
    let lastSec = -1;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const c = clockRef.current;
      const pos = positionOf(c);
      let i = 0;
      while (i + 1 < scenes.length && scenes[i + 1].start <= pos) i++;
      const s = scenes[i];
      const shown = s?.kind === 'line' ? blocks[s.block].pieces.filter((p) => p.start <= pos).length : 0;
      const typed = s?.kind === 'title' ? Math.min(200, Math.floor(Math.max(0, pos - s.start) / 70)) : 0;
      if (i !== last.scene || shown !== last.shown || typed !== last.typed) {
        last = { scene: i, shown, typed };
        setAt(last);
      }
      const el = pulse.current;
      if (el) {
        const k = grid && c.playing ? Math.exp(-((((pos - grid.phase) % grid.period) + grid.period) % grid.period) / 110) : 0;
        el.style.transform = `scale(${(1 + k * 0.012).toFixed(4)})`;
      }
      const dur = c.durationMs;
      const p = drag.current ?? (dur ? Math.min(1, pos / dur) : 0);
      if (fillRef.current) fillRef.current.style.width = `${(p * 100).toFixed(2)}%`;
      if (knobRef.current) knobRef.current.style.left = `${(p * 100).toFixed(2)}%`;
      const sec = Math.floor((drag.current != null ? drag.current * dur : pos) / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        if (nowRef.current) nowRef.current.textContent = fmt(sec * 1000);
        if (durRef.current) durRef.current.textContent = fmt(dur);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [scenes, blocks, grid]);

  // Esc closes, space plays or pauses; the controls hide when the mouse rests.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), 2500);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') actions.current.onClose();
      else if (e.key === ' ') {
        e.preventDefault();
        actions.current.onToggle();
      }
      wake();
    };
    wake();
    window.addEventListener('mousemove', wake);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const scene = scenes[at.scene];
  const current = scene?.kind === 'line' ? scene.block : -1;
  // During a title card the camera stays on the last line it showed.
  let lastBlock = current;
  for (let i = at.scene; lastBlock < 0 && i >= 0; i--) {
    const s = scenes[i];
    if (s?.kind === 'line') lastBlock = s.block;
  }
  lastBlock = Math.max(0, lastBlock);
  const b = blocks[lastBlock];

  // Motion blur while the camera swings to a new line.
  useEffect(() => {
    mover.current?.animate?.([{ filter: 'blur(7px)' }, { filter: 'blur(0px)' }], { duration: 480, easing: 'ease-out' });
  }, [lastBlock]);

  // The camera: centred on the words sung so far, turned with the block, zoomed to fit it.
  let world = 'none';
  if (b) {
    const f = focus(b, current >= 0 ? at.shown : b.pieces.length);
    const zoom = Math.max(
      0.2,
      Math.min(2.2, Math.min((size.vw * 0.6) / Math.max(b.w, B * 2), (size.vh * 0.52) / Math.max(b.h, B))),
    );
    world = `translate(${size.vw / 2}px, ${size.vh / 2}px) scale(${zoom.toFixed(4)}) rotate(${(-(b.angle + b.tilt)).toFixed(2)}deg) translate(${(-f.x).toFixed(1)}px, ${(-f.y).toFixed(1)}px)`;
  }
  const bar = Math.max(64, size.vh * 0.085);
  const hidden = idle && playing;

  const seekAt = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
  };

  return createPortal(
    <div
      role="dialog"
      aria-label={`Motion graphics for ${track.name}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        overflow: 'hidden',
        cursor: hidden ? 'none' : 'default',
        background: 'radial-gradient(ellipse at 50% 45%, #111a40 0%, #080c22 55%, #020309 100%)',
      }}
    >
      <style>{CSS}</style>

      {/* The words, in a world the camera moves through */}
      <div ref={pulse} style={{ ...fill, opacity: scene?.kind === 'title' ? 0 : 1, transition: 'opacity .4s ease' }}>
        <div ref={mover} style={fill}>
          <div className="k-world" style={{ position: 'absolute', left: 0, top: 0, transform: world }}>
            {blocks.map((blk, i) => {
              if (i < lastBlock - 3 || i > lastBlock) return null;
              const age = lastBlock - i;
              return (
                <div
                  key={i}
                  style={{
                    position: 'absolute',
                    left: blk.x,
                    top: blk.y,
                    transform: `rotate(${blk.angle}deg)`,
                    transformOrigin: '0 0',
                    opacity: [1, 0.75, 0.35, 0.12][age],
                    transition: 'opacity .6s ease',
                  }}
                >
                  {blk.pieces.map((p, k) => {
                    const on = i < lastBlock || current < 0 || k < at.shown;
                    const fresh = i === current && on;
                    return (
                      <span
                        key={k}
                        className={`k-word${p.vertical ? ' k-vert' : ''}${on ? (fresh ? ` k-${p.enter}` : '') : ' k-hide'}`}
                        style={{
                          left: p.x,
                          top: p.vertical ? p.y + p.h : p.y,
                          fontFamily: p.font,
                          fontWeight: p.font === SANS ? 900 : 400,
                          fontSize: p.size,
                          color: p.color,
                          transform: p.vertical ? 'rotate(-90deg)' : undefined,
                          transformOrigin: p.vertical ? '0 0' : undefined,
                          letterSpacing: p.font === SANS ? '-0.02em' : undefined,
                        }}
                      >
                        {p.text}
                      </span>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* The song's name, typed */}
      {scene?.kind === 'title' && (
        <div style={{ ...fill, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              fontFamily: MONO,
              fontSize: Math.max(16, size.vw * 0.018),
              color: ink.white,
              letterSpacing: '0.04em',
              textShadow: '0 0 12px rgba(255,255,255,.25)',
            }}
          >
            {scene.text.slice(0, at.typed)}
            <span className="k-caret">▍</span>
          </div>
        </div>
      )}

      {/* Grain, kept still: an animated full-screen blend was the heaviest thing to draw */}
      <div style={{ ...fill, backgroundImage: GRAIN, opacity: 0.12, pointerEvents: 'none' }} />
      <div
        style={{
          ...fill,
          background: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,.55) 100%)',
          pointerEvents: 'none',
        }}
      />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: bar, background: '#000' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bar, background: '#000' }} />

      {/* The player */}
      <div className="k-ui" style={{ opacity: hidden ? 0 : 1, pointerEvents: hidden ? 'none' : 'auto' }}>
        <button
          className="k-btn"
          onClick={() => actions.current.onClose()}
          aria-label="Close motion graphics"
          style={{ position: 'absolute', top: (bar - 40) / 2, right: 20 }}
        >
          <Icon d={CLOSE} />
        </button>
        <div
          style={{
            position: 'absolute',
            left: 24,
            right: 24,
            bottom: 0,
            height: bar,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            color: '#fff',
          }}
        >
          <div style={{ width: 220, minWidth: 0, font: '600 14px/1.3 system-ui, sans-serif' }}>
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.name}</div>
            <div style={{ opacity: 0.55, fontWeight: 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {track.artists.map((a) => a.name).join(', ')}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="k-btn" aria-label="Previous song" onClick={() => actions.current.onPrev()}>
              <Icon d={PREV} />
            </button>
            <button className="k-btn k-main" aria-label={playing ? 'Pause' : 'Play'} onClick={() => actions.current.onToggle()}>
              <Icon d={playing ? PAUSE : PLAY} size={20} />
            </button>
            <button className="k-btn" aria-label="Next song" onClick={() => actions.current.onNext()}>
              <Icon d={NEXT} />
            </button>
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, maxWidth: 640 }}>
            <span ref={nowRef} className="k-time" style={{ textAlign: 'right' }}>
              0:00
            </span>
            <div
              className="k-bar"
              role="slider"
              aria-label="Song position"
              aria-valuemin={0}
              aria-valuemax={100}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = seekAt(e);
              }}
              onPointerMove={(e) => {
                if (drag.current != null) drag.current = seekAt(e);
              }}
              onPointerUp={(e) => {
                const f = seekAt(e);
                drag.current = null;
                actions.current.onSeek(f * clockRef.current.durationMs);
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
            >
              <div ref={fillRef} className="k-fill" />
              <div ref={knobRef} className="k-knob" />
            </div>
            <span ref={durRef} className="k-time">
              0:00
            </span>
          </div>
          <div style={{ width: 60 }} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
