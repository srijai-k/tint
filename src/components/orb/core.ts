// The morphing orb's motion, shared by the web (WebGL) and phone (Skia)
// renderers. Up to 16 soft blobs follow a shape; each rides a spring to its
// target so any shape melts into any other. Colour is a four-stop heat ramp:
// glow, body, hot, core.

export const N = 16; // blobs; must match the shaders

export const ORB_SHAPES = [
  'eclipse',
  'amoeba',
  'mitosis',
  'dots',
  'infinity',
  'bloom',
  'swarm',
  'wave',
  'lava',
  'knot',
  'atom',
  'helix',
  'galaxy',
  'ripple',
] as const;
export const ORB_STATES = ['idle', 'thinking', 'listening', 'speaking', 'success', 'error'] as const;
export type OrbShape = (typeof ORB_SHAPES)[number];
export type OrbState = (typeof ORB_STATES)[number];
/** Heat ramp, coldest to hottest: glow, body, hot, core. Hex `#rrggbb`. */
export type OrbColors = readonly [string, string, string, string];

export type OrbProps = {
  shape?: OrbShape;
  state?: OrbState;
  /** Four ramp stops; `orbRamp(hex)` builds one from a single colour. */
  colors?: OrbColors;
  speed?: number;
  /** Halo size, 0–1. */
  glow?: number;
  /** Film grain, 0–1. */
  grain?: number;
  /** Side of the square, px. */
  size?: number;
};

export const ORB_PALETTES = {
  ember: ['#6d28ff', '#ff3d9a', '#ff8a3d', '#fff3e0'],
  plasma: ['#4c1d95', '#2563eb', '#22d3ee', '#f0fdfa'],
  aurora: ['#0d9488', '#22d3ee', '#a3e635', '#f7fee7'],
  sunset: ['#b91c1c', '#f97316', '#facc15', '#fffbeb'],
  orchid: ['#7c3aed', '#c084fc', '#f0abfc', '#fdf4ff'],
} satisfies Record<string, OrbColors>;

type Put = (i: number, x: number, y: number, r: number, w: number) => void;
type Path = (s: number) => [number, number];
type ShapeFn = (t: number, e: number, put: Put) => void;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// A head with a tapering tail along a curve. Weight is scaled by spacing so bunched-up blobs don't blow out to white.
function trail(put: Put, i0: number, n: number, path: Path, head: number, span: number, r: number, taper: number) {
  const step = span / (n - 1);
  for (let j = 0; j < n; j++) {
    const k = j / (n - 1);
    const [x, y] = path(head - step * j);
    const [x2, y2] = path(head - step * (j + 1));
    const rr = r * (1 - taper * k);
    // the head runs hot and the tail cools, so a trail spans the whole ramp
    put(i0 + j, x, y, rr, (1.5 - 1.1 * k) * Math.min(1, Math.hypot(x - x2, y - y2) / (rr * 1.77)));
  }
}

const ring: Path = (s) => [0.4 * Math.cos(s), 0.4 * Math.sin(s)];
const eight: Path = (s) => {
  const d = 1 + Math.sin(s) ** 2;
  return [(0.52 * Math.cos(s)) / d, (0.52 * Math.sin(s) * Math.cos(s)) / d];
};
const trefoil: Path = (s) => [((Math.sin(s) + 2 * Math.sin(2 * s)) / 3) * 0.5, ((Math.cos(s) - 2 * Math.cos(2 * s)) / 3) * 0.5];

// t = phase (already scaled by speed), e = energy 0 (idle) … 1 (thinking)
const SHAPES: Record<OrbShape, ShapeFn> = {
  eclipse(t, e, put) {
    put(0, 0, 0, 0.15, 0.85);
    trail(put, 1, 15, ring, t * 1.3, mix(1.4, 4.6, e), 0.11, 0.15);
  },
  mitosis(t, e, put) {
    const d = mix(0.25 + 0.02 * Math.sin(t * 1.3), 0.26 * (0.5 + 0.5 * Math.sin(t * 1.5)), e);
    const x = Math.cos(t * 0.35) * d;
    const y = Math.sin(t * 0.35) * d;
    put(0, x, y, 0.19, 1);
    put(1, -x, -y, 0.19, mix(0.5, 1, e));
  },
  infinity(t, e, put) {
    const span = mix(0.5, 1.5, e);
    trail(put, 0, 8, eight, t, span, 0.12, 0.4);
    trail(put, 8, 8, eight, t + Math.PI, span, 0.12, 0.4);
  },
  bloom(t, e, put) {
    put(0, 0, 0, 0.13, 0.8);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + t * 0.25;
      const open = 0.5 + 0.5 * Math.sin(t * 1.1 - k * 1.047 * e);
      const d = 0.14 + 0.26 * open;
      put(1 + 2 * k, Math.cos(a) * d * 0.55, Math.sin(a) * d * 0.55, 0.11, 0.7);
      put(2 + 2 * k, Math.cos(a) * d, Math.sin(a) * d, 0.09, 0.5 + 0.5 * open);
    }
  },
  swarm(t, e, put) {
    const gather = e * (0.5 + 0.5 * Math.sin(t * 0.9));
    for (let k = 0; k < 14; k++) {
      const a = k * 2.399;
      const R = (0.2 + 0.3 * ((k * 0.618) % 1)) * (1 - gather);
      put(
        k,
        R * Math.cos(t * (0.5 + 0.07 * k) + a),
        R * Math.sin(t * (0.4 + 0.09 * k) + a * 1.7),
        0.075,
        0.7 * (1 - 0.8 * gather),
      );
    }
  },
  wave(t, e, put) {
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 0.17;
      const p = t * 2.2 - k * 0.75;
      const y = mix(0.07, 0.24, e) * Math.sin(p);
      put(2 * k, x, y, 0.085, 0.75 + 0.25 * Math.sin(p));
      put(2 * k + 1, x, y * 0.45, 0.07, 0.45);
    }
  },
  lava(t, e, put) {
    put(0, 0, -0.5, 0.24, 0.75);
    put(1, 0, 0.5, 0.18, 0.55);
    for (let k = 0; k < 6; k++) {
      const y = 0.44 * Math.sin(t * (0.45 + 0.11 * k) + k * 1.7) * mix(0.7, 1, e);
      put(2 + k, 0.16 * Math.sin(k * 2.4 + t * 0.3), y, 0.12 + 0.04 * Math.sin(k * 1.3 + t * 0.7), 0.8);
    }
  },
  knot(t, e, put) {
    trail(put, 0, 16, trefoil, t * 1.2, mix(1.2, 2.6, e), 0.1, 0.35);
  },
  amoeba(t, e, put) {
    put(0, 0, 0, 0.2, 0.5);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + t * 0.3;
      const d = 0.13 + 0.07 * Math.sin(t * 1.3 + k * 2.1) * (0.5 + e);
      put(1 + k, Math.cos(a) * d, Math.sin(a) * d, 0.14, 0.4);
    }
  },
  dots(t, e, put) {
    for (let k = 0; k < 3; k++) {
      const hop = Math.max(0, Math.sin(t * 3 - k * 0.9)) ** 2;
      put(k, (k - 1) * 0.26, hop * mix(0.08, 0.2, e), 0.1, 0.6 + 0.4 * hop);
    }
  },
  atom(t, e, put) {
    put(0, 0, 0, 0.14, 0.9);
    for (let k = 0; k < 3; k++) {
      const c = Math.cos((k * Math.PI) / 3);
      const s = Math.sin((k * Math.PI) / 3);
      // a flat ellipse tilted by k·60° reads as an orbit seen at an angle
      const orbit: Path = (a) => [
        0.46 * Math.cos(a) * c - 0.16 * Math.sin(a) * s,
        0.46 * Math.cos(a) * s + 0.16 * Math.sin(a) * c,
      ];
      trail(put, 1 + k * 5, 5, orbit, t * (1.5 + 0.25 * k) + k * 2.1, mix(0.35, 0.9, e), 0.08, 0.3);
    }
  },
  helix(t, e, put) {
    for (let j = 0; j < 7; j++) {
      const p = t * 1.6 + j * mix(0.55, 0.9, e);
      const x = 0.24 * Math.sin(p);
      const z = Math.cos(p);
      const y = (j - 3) * 0.15;
      // size and heat follow depth, so the strands appear to pass in front of each other
      put(2 * j, x, y, 0.075 * (1 + 0.3 * z), 0.65 + 0.35 * z);
      put(2 * j + 1, -x, y, 0.075 * (1 - 0.3 * z), 0.65 - 0.35 * z);
    }
  },
  galaxy(t, e, put) {
    put(0, 0, 0, 0.14, 1);
    for (let arm = 0; arm < 2; arm++) {
      for (let j = 0; j < 7; j++) {
        const a = t * 0.8 + arm * Math.PI + j * mix(0.35, 0.6, e);
        const R = 0.12 + 0.065 * j;
        put(1 + arm * 7 + j, R * Math.cos(a), R * Math.sin(a), 0.095 - 0.007 * j, 0.85 - 0.09 * j);
      }
    }
  },
  ripple(t, _e, put) {
    const u = (t * 0.35) % 1;
    const R = 0.1 + 0.42 * u;
    put(0, 0, 0, 0.12, 0.7 + 0.5 * (1 - u) ** 3);
    for (let k = 0; k < 15; k++) {
      const a = (k / 15) * Math.PI * 2;
      put(1 + k, R * Math.cos(a), R * Math.sin(a), 0.085, 0.9 * (1 - u) * Math.min(1, (R * 0.419) / 0.15));
    }
  },
};

const KEYS = ['speed', 'energy', 'gain', 'collapse', 'react'] as const;
type Params = Record<(typeof KEYS)[number], number>;
// collapse pulls every blob to the centre; react is how much the voice level drives scale and heat
const STATES: Record<OrbState, Params> = {
  idle: { speed: 0.45, energy: 0, gain: 0.85, collapse: 0, react: 0.15 },
  thinking: { speed: 1.6, energy: 1, gain: 1.1, collapse: 0, react: 0.15 },
  listening: { speed: 0.6, energy: 0.25, gain: 1, collapse: 0.15, react: 1 },
  speaking: { speed: 1, energy: 0.6, gain: 1.05, collapse: 0, react: 1 },
  success: { speed: 0.3, energy: 0, gain: 1.25, collapse: 0.8, react: 0 },
  error: { speed: 0.2, energy: 0, gain: 0.6, collapse: 0.45, react: 0 },
};

const hex2 = (v: number) =>
  Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, '0');
function hslHex(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    return hex2(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Builds a four-stop ramp around one colour: a deeper, cooler glow below it, a warmer hot stop and a pale core above. */
export function orbRamp(hex: string): OrbColors {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = d ? 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0;
  const tone = (shift: number, sat: number, light: number) => hslHex(h + shift, s < 0.08 ? 0 : sat, light); // greys stay grey
  return [
    tone(-28, Math.max(s, 0.6), Math.min(0.45, Math.max(0.2, l * 0.62))),
    hex,
    tone(28, s, Math.min(0.74, l + 0.14)),
    tone(40, s * 0.9, 0.95),
  ];
}

/** 4 × rgb in 0–1. */
export function parseColors(colors: OrbColors, into: Float32Array) {
  colors.forEach((hex, i) => {
    for (let c = 0; c < 3; c++) into[i * 3 + c] = parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16) / 255;
  });
}

/**
 * The orb's motion. Call `step` once a frame: it returns N × (x, y, radius,
 * weight) in −1…1 and the eased colours, ready for a shader.
 */
export function makeOrbSim() {
  const tgt = new Float32Array(N * 4);
  const cur = new Float32Array(N * 4);
  const vel = new Float32Array(N * 4);
  const blobs = new Float32Array(N * 4);
  const colT = new Float32Array(12);
  const col = new Float32Array(12);
  let colSrc: OrbColors | null = null;
  let p: Params | null = null;
  let prevState: OrbState | null = null;
  let ph = 0;
  let lv = 0;
  let pulse = 0;
  let shake = 0;
  let first = true;

  const put: Put = (i, x, y, r, w) => {
    tgt[i * 4] = x;
    tgt[i * 4 + 1] = y;
    tgt[i * 4 + 2] = r;
    tgt[i * 4 + 3] = w;
  };

  const step = (dtIn: number, T: number, o: Required<Pick<OrbProps, 'shape' | 'state' | 'colors' | 'speed'>>) => {
    const dt = Math.min(0.05, dtIn);
    const ease = (rate: number) => (first ? 1 : 1 - Math.exp(-dt * rate));
    p ??= { ...STATES[o.state] };
    for (const key of KEYS) p[key] += (STATES[o.state][key] - p[key]) * ease(5);
    if (o.state !== prevState) {
      if (prevState && o.state === 'success') pulse = 1;
      if (prevState && o.state === 'error') shake = 1;
      prevState = o.state;
    }
    pulse *= Math.exp(-dt * 3);
    shake *= Math.exp(-dt * 4);
    const voice = o.state === 'speaking' ? Math.abs(Math.sin(T * 9) * Math.sin(T * 2.3)) : 0.5 + 0.5 * Math.sin(T * 2);
    lv += (voice - lv) * ease(12);
    ph += dt * p.speed * o.speed;

    tgt.fill(0);
    SHAPES[o.shape](ph, p.energy, put);
    // Stiffness varies per blob so they arrive one after another instead of as a block.
    for (let i = 0; i < N * 4; i++) {
      if (first) cur[i] = tgt[i];
      const k = 90 + 70 * ((i >> 2) / N);
      vel[i] += (k * (tgt[i] - cur[i]) - 1.3 * Math.sqrt(k) * vel[i]) * dt;
      cur[i] += vel[i] * dt;
    }

    if (o.colors !== colSrc) {
      colSrc = o.colors;
      parseColors(o.colors, colT);
    }
    for (let i = 0; i < 12; i++) col[i] += (colT[i] - col[i]) * ease(6);

    let total = 0;
    for (let i = 0; i < N; i++) total += Math.max(0, cur[i * 4 + 3]);
    // collapsed blobs stack up, so cap their combined heat
    const squash = mix(1, Math.min(1, 2.2 / Math.max(total, 0.001)), p.collapse);
    const scale = 1 + p.react * lv * 0.22 + pulse * 0.2;
    const gain = (p.gain + p.react * lv * 0.35 + pulse * 0.5) * squash;
    const jitter = Math.sin(T * 50) * 0.06 * shake;
    for (let i = 0; i < N; i++) {
      const j = i * 4;
      blobs[j] = cur[j] * (1 - p.collapse) * scale + jitter;
      blobs[j + 1] = cur[j + 1] * (1 - p.collapse) * scale;
      blobs[j + 2] = Math.max(0.001, cur[j + 2] * scale * (1 + p.collapse * 0.4));
      blobs[j + 3] = Math.max(0, cur[j + 3]) * gain; // a spring can undershoot zero
    }
    first = false;
    return { blobs, colors: col };
  };
  return { step };
}
