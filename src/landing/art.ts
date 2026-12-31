// Pictures for the landing page, all drawn here: the full-screen scenes behind
// the features (long-exposure photographs of light, more or less), the three
// records, and the reel.

type Ctx = CanvasRenderingContext2D;
const W = 1600;
const H = 900;

const make = (w = W, h = H) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};
// The same picture every visit.
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

const sky = (g: Ctx, stops: [number, string][]) => {
  const f = g.createLinearGradient(0, 0, 0, H);
  stops.forEach(([at, c]) => f.addColorStop(at, c));
  g.fillStyle = f;
  g.fillRect(0, 0, W, H);
};
const glow = (g: Ctx, x: number, y: number, r: number, c: string, a = 1) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, c);
  f.addColorStop(1, 'transparent');
  g.globalAlpha = a;
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
};

// Move the camera while the shutter is open.
function smear(src: HTMLCanvasElement, dx: number, dy: number, steps = 26, blur = 3) {
  const [c, g] = make(src.width, src.height);
  g.filter = `blur(${blur}px)`;
  // Drawn a little oversize, so moving it never shows an edge.
  const mx = Math.abs(dx) / 2 + blur * 4;
  const my = (mx * src.height) / src.width + Math.abs(dy) / 2;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1) - 0.5;
    g.globalAlpha = 1 / (i + 1);
    g.drawImage(src, dx * t - mx, dy * t - my, src.width + mx * 2, src.height + my * 2);
  }
  return c;
}

function film(c: HTMLCanvasElement, amount = 20) {
  const g = c.getContext('2d')!;
  const [n, ng] = make(256, 256);
  const d = ng.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = amount;
  }
  ng.putImageData(d, 0, 0);
  g.globalCompositeOperation = 'overlay';
  g.fillStyle = g.createPattern(n, 'repeat')!;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

const scenes: Record<string, () => HTMLCanvasElement> = {
  // An album cover standing in a dark room, its colours spilling on the floor.
  colour() {
    const [c, g] = make();
    sky(g, [
      [0, '#140a12'],
      [0.62, '#3a1420'],
      [0.64, '#1a0a12'],
      [1, '#050306'],
    ]);
    glow(g, 1060, 420, 760, '#ff6a3c', 0.55);
    glow(g, 640, 640, 620, '#ff3f8e', 0.35);
    const f = g.createLinearGradient(820, 160, 1320, 640);
    f.addColorStop(0, '#ffc46b');
    f.addColorStop(0.45, '#ff5a3c');
    f.addColorStop(1, '#5a1030');
    g.fillStyle = f;
    g.fillRect(850, 150, 430, 430);
    g.save();
    g.translate(0, 1165);
    g.scale(1, -1);
    g.globalAlpha = 0.5;
    g.fillRect(850, 150, 430, 430);
    g.restore();
    // Someone standing in front of it.
    g.fillStyle = '#080406';
    g.beginPath();
    g.ellipse(690, 330, 70, 92, 0.08, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(655, 390);
    g.lineTo(652, 452);
    g.bezierCurveTo(600, 486, 520, 490, 496, 570);
    g.bezierCurveTo(476, 660, 470, 780, 462, 920);
    g.lineTo(920, 920);
    g.bezierCurveTo(916, 780, 908, 660, 884, 570);
    g.bezierCurveTo(856, 490, 780, 486, 732, 452);
    g.lineTo(728, 390);
    g.fill();
    const ghost = smear(c, 190, 0, 44, 4);
    g.globalAlpha = 0.72;
    g.drawImage(ghost, 0, 0);
    g.globalAlpha = 1;
    return smear(c, 34, 4, 16, 3);
  },
  // Words, sung too fast for the shutter.
  lyrics() {
    const [c, g] = make();
    sky(g, [
      [0, '#24406e'],
      [0.5, '#8a86b8'],
      [0.78, '#f0b48c'],
      [1, '#3b2434'],
    ]);
    g.fillStyle = '#fff4e2';
    g.textBaseline = 'middle';
    ['turn it up', 'the night', 'is listening'].forEach((t, i) => {
      g.font = '700 250px InterTight_700Bold, sans-serif';
      g.globalAlpha = [0.5, 1, 0.5][i];
      g.fillText(t, [260, 120, 420][i], 330 + i * 220);
    });
    const ghost = smear(c, 260, 10, 50, 2);
    g.globalAlpha = 0.66;
    g.drawImage(ghost, 0, 0);
    g.globalAlpha = 1;
    return smear(c, 26, 0, 12, 2);
  },
  // Seven lights over a dark field, one for each mood.
  moods() {
    const [c, g] = make();
    sky(g, [
      [0, '#0c0f2a'],
      [0.55, '#2b2352'],
      [0.72, '#7c4a6c'],
      [0.735, '#0b0a14'],
      [1, '#040408'],
    ]);
    const tones = ['#5B8DEF', '#FFB547', '#3FC1A5', '#FF5A3C', '#9A86E8', '#FF4FA3', '#6A5CFF'];
    tones.forEach((t, i) => {
      const x = 170 + i * 212;
      const y = 470 + Math.sin(i * 1.9) * 110;
      glow(g, x, y, 250, t, 0.75);
      g.fillStyle = t;
      g.beginPath();
      g.arc(x, y, 46, 0, 7);
      g.fill();
      g.globalAlpha = 0.35;
      g.fillRect(x - 34, 680, 68, 170);
      g.globalAlpha = 1;
    });
    return smear(c, 26, 120, 30, 6);
  },
  // Rings travelling out through water.
  science() {
    const [c, g] = make();
    sky(g, [
      [0, '#0d2d33'],
      [0.5, '#1f7a70'],
      [1, '#071418'],
    ]);
    glow(g, 1080, 380, 700, '#bff7dc', 0.55);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = i % 2 ? '#e8fff4' : '#04211f';
      g.globalAlpha = 0.55 * (1 - i / 28);
      g.lineWidth = 10 + i * 0.8;
      g.beginPath();
      g.ellipse(1080, 470, 40 + i * 48, 16 + i * 22, -0.08, 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    return smear(c, 40, 6, 18, 4);
  },
  // A year of listening as a skyline at dawn.
  recap() {
    const [c, g] = make();
    sky(g, [
      [0, '#3e4f86'],
      [0.42, '#c98fa6'],
      [0.7, '#ffc98a'],
      [1, '#ffe7c2'],
    ]);
    glow(g, 420, 620, 520, '#fff2d2', 0.9);
    const r = seeded(11);
    for (let layer = 0; layer < 3; layer++) {
      g.fillStyle = ['#a5708a', '#5b3b5c', '#1b1226'][layer];
      for (let x = -40; x < W; x += 58 + layer * 12) {
        const h = (120 + r() * 330) * (0.75 + layer * 0.22) * (0.6 + 0.5 * Math.sin(x / 210 + layer));
        g.fillRect(x, H - Math.abs(h) - 40, 40 + layer * 10, 900);
      }
    }
    return smear(c, 64, 0, 24, 3);
  },
  // An old record, found again.
  library() {
    const [c, g] = make();
    sky(g, [
      [0, '#1d3324'],
      [0.5, '#6f8a4e'],
      [1, '#141c12'],
    ]);
    glow(g, 300, 160, 720, '#ecf3b8', 0.6);
    disc(g, 1080, 520, 470, '#d9692f', '#0c0d0b');
    return smear(c, 60, 34, 26, 4);
  },
};

function disc(g: Ctx, x: number, y: number, r: number, label: string, body: string) {
  g.fillStyle = body;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.lineWidth = 1.5;
  for (let i = 0; i < 34; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.03 + (i % 5 === 0 ? 0.08 : 0)})`;
    g.beginPath();
    g.arc(x, y, r * (0.38 + (i / 34) * 0.6), 0, 7);
    g.stroke();
  }
  // Light catching the grooves.
  const s = g.createConicGradient(0.6, x, y);
  [0, 0.09, 0.18, 0.5, 0.59, 0.68, 1].forEach((at, i) =>
    s.addColorStop(at, i % 3 === 1 ? 'rgba(255,255,255,.42)' : 'rgba(255,255,255,0)'),
  );
  g.fillStyle = s;
  g.beginPath();
  g.arc(x, y, r * 0.98, 0, 7);
  g.fill();
  g.fillStyle = label;
  g.beginPath();
  g.arc(x, y, r * 0.34, 0, 7);
  g.fill();
  g.fillStyle = body;
  g.beginPath();
  g.arc(x, y, r * 0.03, 0, 7);
  g.fill();
}

export const scene = (name: string) => film(scenes[name](), 34);

// One of the three records: black and white, ghosted sideways.
export function record(i: number) {
  const [c, g] = make(900, 1300);
  const [x, y, r] = [
    [430, 560, 400],
    [450, 640, 420],
    [470, 540, 400],
  ][i];
  g.save();
  g.translate(x, y);
  g.rotate([-0.5, 0.3, 1.1][i]);
  g.scale(1, [0.94, 1, 0.9][i]);
  disc(g, 0, 0, r, ['#e9e9e9', '#8d8d8d', '#f6f6f6'][i], '#0b0b0b');
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, r, 0, 7);
  g.stroke();
  g.restore();
  const ghost = smear(c, 170, 0, 36, 3);
  const [o, og] = make(900, 1300);
  og.globalAlpha = 0.8;
  og.drawImage(ghost, 60, 0);
  og.globalAlpha = 0.62;
  og.drawImage(c, 0, 0);
  return o;
}

// ---------- The reel ----------
// Real screens from Tint, slowly pushing in, with a few words between.
export const REEL_SECONDS = 30;
type Shot = { image?: HTMLImageElement; words?: string[]; from?: [number, number, number]; to?: [number, number, number] };

export function reelShots(img: Record<string, HTMLImageElement>): Shot[] {
  return [
    { words: ['Every song', 'has a colour.'] },
    { image: img['p-energy'], from: [0.5, 0.5, 1], to: [0.48, 0.42, 1.18] },
    { image: img['p-focus'], from: [0.48, 0.4, 1.5], to: [0.5, 0.5, 1.05] },
    { image: img['p-party'], from: [0.8, 0.45, 1.9], to: [0.78, 0.55, 1.6] },
    { words: ['Tell it how you feel.', 'We pick the songs.'] },
    { image: img.home, from: [0.72, 0.3, 1.7], to: [0.6, 0.45, 1.15] },
    { image: img['p-happy'], from: [0.82, 0.5, 1.8], to: [0.5, 0.5, 1] },
    { image: img.recap, from: [0.45, 0.25, 1.7], to: [0.5, 0.5, 1.05] },
    { image: img.library, from: [0.4, 0.7, 1.6], to: [0.5, 0.5, 1.05] },
    { words: ['Play something.'] },
  ];
}

export function drawReel(g: Ctx, shots: Shot[], t: number) {
  const { width: w, height: h } = g.canvas;
  const each = REEL_SECONDS / shots.length;
  const at = ((t % REEL_SECONDS) + REEL_SECONDS) % REEL_SECONDS;
  const i = Math.floor(at / each);
  const p = at / each - i;
  const s = shots[i];
  const room = g.createLinearGradient(w * p * 0.4, 0, w, h);
  ['#2f4d8f', '#c2607f', '#f0a262'].forEach((c, n) => room.addColorStop(n / 2, c));
  g.fillStyle = room;
  g.fillRect(0, 0, w, h);
  if (s.image?.naturalWidth && s.from && s.to) {
    const k = 1 - Math.pow(1 - p, 2);
    const [x, y, z] = s.from.map((a, j) => a + (s.to![j] - a) * k);
    const sw = s.image.naturalWidth / z;
    const sh = s.image.naturalHeight / z;
    const sx = Math.min(Math.max(x * s.image.naturalWidth - sw / 2, 0), s.image.naturalWidth - sw);
    const sy = Math.min(Math.max(y * s.image.naturalHeight - sh / 2, 0), s.image.naturalHeight - sh);
    g.drawImage(s.image, sx, sy, sw, sh, 0, 0, w, h);
  }
  if (s.words) {
    g.fillStyle = '#f4f4f2';
    g.font = `600 ${Math.round(h * 0.13)}px InterTight_600SemiBold, sans-serif`;
    g.textBaseline = 'middle';
    // Letter by letter, as if typed.
    let shown = Math.floor(Math.min(1, p * 1.6) * s.words.join('').length);
    s.words.forEach((line, n) => {
      g.globalAlpha = n ? 0.6 : 1;
      g.fillText(line.slice(0, Math.max(0, shown)), w * 0.08, h * (0.5 + (n - (s.words!.length - 1) / 2) * 0.155));
      shown -= line.length;
    });
    g.globalAlpha = 1;
  }
}
