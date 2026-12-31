import { Platform } from 'react-native';
import { COVER_GRID, type Palette } from './aura';
import type { Track } from './taste';

// Pulls three colours out of an album cover: the boldest, a second colour
// with a clearly different hue, and a deep tone. Web only (it reads pixels
// through a canvas); phones fall back to the mood colours for now.

const cache = new Map<string, Palette | null>();

type RGB = [number, number, number];

const toHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  return [h, s, l];
}

function hslToRgb([h, s, l]: [number, number, number]): RGB {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

// Keep colours glowing: enough saturation, mid lightness.
const tune = (c: RGB, minS: number, l: [number, number]) => {
  const [h, s, li] = rgbToHsl(c);
  return toHex(hslToRgb([h, Math.max(s, minS), Math.min(l[1], Math.max(l[0], li))]));
};

const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

// How colourful a colour really looks, 0-1. HSL saturation is no good for this:
// it is high for near-black, so a black cover would come out bright green.
const chromaOf = (c: RGB) => (Math.max(...c) - Math.min(...c)) / 255;

function extract(pixels: Uint8ClampedArray): Palette | null {
  // Bucket colours (4 bits per channel) and count them.
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++;
    e.r += r;
    e.g += g;
    e.b += b;
    buckets.set(key, e);
  }
  const colours = [...buckets.values()].map((e) => {
    const c: RGB = [e.r / e.n, e.g / e.n, e.b / e.n];
    const [h] = rgbToHsl(c);
    // Prefer common AND colourful; black, white and grey hardly count.
    const chroma = chromaOf(c);
    return { c, h, chroma, n: e.n, score: Math.sqrt(e.n) * (0.02 + chroma) };
  });
  if (!colours.length) return null;
  colours.sort((a, b) => b.score - a.score);

  const first = colours[0];
  const second = colours.find((x) => hueGap(x.h, first.h) > 0.08 && x.chroma > 0.12) ?? colours[1] ?? first;
  const common = [...colours].sort((a, b) => b.n - a.n)[0];
  const deep = common.chroma > 0.08 ? common : first;

  // A grey cover still deserves a mood: keep it soft rather than inventing hue.
  const grey = first.chroma < 0.06;
  return [
    tune(first.c, grey ? 0 : 0.55, [0.45, 0.62]),
    tune(second.c, grey ? 0 : 0.45, [0.5, 0.7]),
    tune(deep.c, grey ? 0 : 0.35, [0.18, 0.32]),
  ];
}

// The colour that stands out in each square of the cover (a `size` x `size`
// picture), row by row from the top left.
function regions(pixels: Uint8ClampedArray, size: number): string[] {
  const cell = size / COVER_GRID;
  return Array.from({ length: COVER_GRID * COVER_GRID }, (_, k) => {
    const x0 = (k % COVER_GRID) * cell;
    const y0 = Math.floor(k / COVER_GRID) * cell;
    const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
    for (let y = y0; y < y0 + cell; y++)
      for (let x = x0; x < x0 + cell; x++) {
        const i = (y * size + x) * 4;
        const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
        const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
        const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
        e.n++;
        e.r += r;
        e.g += g;
        e.b += b;
        buckets.set(key, e);
      }
    let best: RGB = [128, 128, 128];
    let top = -1;
    for (const e of buckets.values()) {
      const c: RGB = [e.r / e.n, e.g / e.n, e.b / e.n];
      // A small splash of real colour beats a lot of black or white, but not
      // a stray pixel or two.
      const score = e.n < 3 ? 0 : e.n * (0.02 + Math.pow(chromaOf(c), 1.5));
      if (score > top) {
        top = score;
        best = c;
      }
    }
    return toHex(best);
  });
}

const covers = new Map<string, string[]>();

// Ready once paletteFor(track) has finished.
export function coverColours(track: Track): string[] | null {
  if (track.tint) {
    // Demo covers run from one colour (top left) to the other (bottom right).
    const [a, b] = track.tint.map(hexToRgb);
    return Array.from({ length: COVER_GRID * COVER_GRID }, (_, k) => {
      const t = ((k % COVER_GRID) + Math.floor(k / COVER_GRID)) / (2 * COVER_GRID - 2);
      return toHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    });
  }
  return (track.image && covers.get(track.image)) || null;
}

function loadPixels(url: string): Promise<Uint8ClampedArray> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 32;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return reject(new Error('no canvas'));
      ctx.drawImage(img, 0, 0, size, size);
      resolve(ctx.getImageData(0, 0, size, size).data);
    };
    img.onerror = () => reject(new Error('image failed'));
    img.src = url;
  });
}

export async function paletteFor(track: Track): Promise<Palette | null> {
  // Demo covers are two-colour tiles: use them directly.
  if (track.tint) {
    const [a, b] = track.tint;
    return [tune(hexToRgb(a), 0.5, [0.45, 0.62]), tune(hexToRgb(b), 0.4, [0.45, 0.68]), tune(hexToRgb(b), 0.3, [0.16, 0.28])];
  }
  if (!track.image || Platform.OS !== 'web') return null;
  if (cache.has(track.image)) return cache.get(track.image)!;
  try {
    const pixels = await loadPixels(track.image);
    const p = extract(pixels);
    covers.set(track.image, regions(pixels, 32));
    cache.set(track.image, p);
    return p;
  } catch {
    cache.set(track.image, null);
    return null;
  }
}

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
