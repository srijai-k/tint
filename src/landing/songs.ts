// The seven songs on the landing page, one for each mood. The artists are the
// made-up ones from Tint's demo; their covers are drawn here.
import { bold } from '@/components/Aura';
import type { MoodId } from '@/lib/theme';
import type { Tones } from './light';

type Ctx = CanvasRenderingContext2D;
const S = 720;

export type Song = {
  mood: MoodId;
  name: string;
  by: string;
  time: number; // seconds
  deep: string; // for words on a light page
  bright: string; // for words on a dark page
  lyrics: string[];
  paint: (g: Ctx) => void;
};

const down = (g: Ctx, ...stops: [number, string][]) => {
  const f = g.createLinearGradient(0, 0, 0, S);
  stops.forEach(([a, c]) => f.addColorStop(a, c));
  g.fillStyle = f;
  g.fillRect(0, 0, S, S);
};
const glow = (g: Ctx, x: number, y: number, r: number, c: string) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, c);
  f.addColorStop(1, c + '00');
  g.fillStyle = f;
  g.fillRect(0, 0, S, S);
};
const ball = (g: Ctx, x: number, y: number, r: number, c: string | CanvasGradient) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const ridge = (g: Ctx, pts: [number, number][], c: string) => {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, S);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.lineTo(S, S);
  g.fill();
};

export const SONGS: Song[] = [
  {
    mood: 'chill',
    name: 'Low Sun',
    by: 'Neon Harbor',
    time: 214,
    deep: '#1d3f86',
    bright: '#a9ccff',
    lyrics: [
      'Leave the window open',
      'let the evening in',
      'There is nowhere to be',
      'and the light is on our side',
      'Hold it a little longer',
      'before it goes',
    ],
    paint(g) {
      down(g, [0, '#3f7fe0'], [0.34, '#8fb8f5'], [0.56, '#ffc7b0'], [0.62, '#ff9f86'], [0.621, '#4b6fc4'], [1, '#152c66']);
      glow(g, 360, 400, 420, '#ffe3b8');
      ball(g, 360, 372, 118, '#fff1d2');
      g.fillStyle = '#3a5fb6';
      g.fillRect(0, 447, S, 60);
      g.fillStyle = '#ffd9b4';
      for (let i = 0; i < 9; i++) {
        const w = 250 - i * 21 + (i % 3) * 34;
        g.globalAlpha = 0.9 - i * 0.08;
        g.beginPath();
        g.roundRect(360 - w / 2 + Math.sin(i * 2.3) * 16, 462 + i * 25, w, 9, 5);
        g.fill();
      }
      g.globalAlpha = 1;
    },
  },
  {
    mood: 'happy',
    name: 'Lemonade',
    by: 'The Tall Grass',
    time: 187,
    deep: '#8a3b06',
    bright: '#ffe08a',
    lyrics: [
      'Windows down',
      'the whole road is yellow',
      'Somebody sing the wrong words',
      'I will sing them too',
      'Good day, good day',
      'stay as long as you like',
    ],
    paint(g) {
      down(g, [0, '#8edcff'], [0.4, '#ffe680'], [1, '#ffb01f']);
      const slice = (x: number, y: number, r: number, turn: number, rind: string, flesh: string) => {
        ball(g, x, y, r, rind);
        ball(g, x, y, r * 0.9, '#fff6cf');
        g.fillStyle = flesh;
        for (let i = 0; i < 9; i++) {
          const a = turn + (i / 9) * Math.PI * 2;
          g.beginPath();
          g.moveTo(x + Math.cos(a + 0.35) * r * 0.1, y + Math.sin(a + 0.35) * r * 0.1);
          g.arc(x, y, r * 0.82, a + 0.05, a + 0.64);
          g.closePath();
          g.fill();
        }
      };
      slice(470, 470, 330, 0.2, '#ff9d00', '#ffc62e');
      slice(170, 190, 150, 0.7, '#5fae3a', '#b9e05a');
    },
  },
  {
    mood: 'focus',
    name: 'Ascent',
    by: 'Glass Mountain',
    time: 262,
    deep: '#0b4a44',
    bright: '#9ff0db',
    lyrics: [
      'One step',
      'and then the next one',
      'The noise stays in the valley',
      'The air gets thin and clear',
      'Every colour slower',
      'than the last',
    ],
    paint(g) {
      down(g, [0, '#eafff4'], [0.5, '#8fe3cf'], [1, '#2a8f86']);
      ball(g, 540, 170, 62, '#ffffff');
      ridge(
        g,
        [
          [0, 420],
          [130, 330],
          [250, 400],
          [410, 190],
          [560, 360],
          [640, 300],
          [S, 380],
        ],
        '#58bfae',
      );
      ridge(
        g,
        [
          [0, 520],
          [180, 380],
          [300, 490],
          [470, 330],
          [S, 540],
        ],
        '#23877f',
      );
      ridge(
        g,
        [
          [0, 640],
          [150, 520],
          [330, 640],
          [520, 480],
          [S, 600],
        ],
        '#0f5a5a',
      );
      ridge(
        g,
        [
          [0, 690],
          [260, 620],
          [430, 690],
          [S, 640],
        ],
        '#062f36',
      );
    },
  },
  {
    mood: 'energy',
    name: 'No Brakes',
    by: 'Iron Orchard',
    time: 171,
    deep: '#6d0c0c',
    bright: '#ffb59a',
    lyrics: [
      'We were loud',
      'and then we were the room',
      'Turn it up',
      'the night is listening',
      'No brakes, no brakes',
      'only the next green light',
    ],
    paint(g) {
      down(g, [0, '#ff7a2f'], [0.5, '#f0281e'], [1, '#5c0712']);
      g.save();
      g.translate(430, 330);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2 + Math.sin(i * 5) * 0.06;
        const w = 0.016 + ((i * 7) % 5) * 0.009;
        g.fillStyle = ['#ffd08a', '#ff9d4d', '#3a0309', '#ff5436', '#ffe9c4'][i % 5];
        g.globalAlpha = 0.85;
        g.beginPath();
        g.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
        g.lineTo(Math.cos(a - w) * 900, Math.sin(a - w) * 900);
        g.lineTo(Math.cos(a + w) * 900, Math.sin(a + w) * 900);
        g.fill();
      }
      g.globalAlpha = 1;
      g.restore();
      ball(g, 430, 330, 104, '#fff0d0');
    },
  },
  {
    mood: 'mellow',
    name: 'Window Seat',
    by: 'Kavya Rao',
    time: 236,
    deep: '#3b2a78',
    bright: '#d5c8ff',
    lyrics: [
      'I kept the window',
      'open just in case',
      'Your letters came in blue',
      'and stayed there',
      'Some things are quiet',
      'and still say everything',
    ],
    paint(g) {
      down(g, [0, '#5b4aa0'], [0.6, '#9a86e8'], [1, '#3a2c6e']);
      g.fillStyle = '#ffd3c2';
      g.beginPath();
      g.roundRect(196, 96, 330, 430, 165);
      g.fill();
      g.save();
      g.clip();
      down(g, [0.1, '#b7c9ff'], [0.45, '#ffcfd0'], [0.72, '#ff9fa8']);
      ball(g, 430, 300, 52, '#fff4e4');
      ridge(
        g,
        [
          [0, 420],
          [240, 390],
          [360, 430],
          [520, 380],
          [S, 420],
        ],
        '#7a5fb8',
      );
      ridge(
        g,
        [
          [0, 480],
          [260, 460],
          [420, 490],
          [S, 450],
        ],
        '#4d3a8c',
      );
      g.restore();
      g.fillStyle = '#ffd3c2';
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(150, 720);
      g.lineTo(236, 584);
      g.lineTo(486, 584);
      g.lineTo(610, 720);
      g.fill();
      g.globalAlpha = 1;
    },
  },
  {
    mood: 'party',
    name: 'Dhol Night',
    by: 'Saffron Club',
    time: 199,
    deep: '#7a0b4c',
    bright: '#ffb3dc',
    lyrics: [
      'Everybody in',
      'nobody by the wall',
      'The floor remembers',
      'every pair of shoes',
      'Again, again',
      'until the lights come on',
    ],
    paint(g) {
      down(g, [0, '#ff5fae'], [1, '#6a1b9a']);
      g.globalCompositeOperation = 'multiply';
      ball(g, 250, 270, 230, '#ffb02e');
      ball(g, 480, 300, 220, '#ff4f8b');
      ball(g, 360, 500, 230, '#b56bff');
      g.globalCompositeOperation = 'source-over';
      g.lineWidth = 16;
      g.strokeStyle = '#fff3d6';
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(360, 360, 70 + i * 92, -0.7 + i, 1.9 + i * 1.4);
        g.stroke();
      }
      ball(g, 360, 360, 30, '#fff3d6');
    },
  },
  {
    mood: 'latenight',
    name: '2 AM Call',
    by: 'Juno Vale',
    time: 228,
    deep: '#2a1f86',
    bright: '#c3bbff',
    lyrics: [
      'Some songs',
      'only work at two a.m.',
      'Streetlights',
      'going out one at a time',
      'Say my name slower',
      'the city is asleep',
    ],
    paint(g) {
      down(g, [0, '#141043'], [0.55, '#4438b8'], [1, '#d06bb8']);
      glow(g, 520, 190, 320, '#a99cff');
      ball(g, 520, 190, 78, '#f4f0ff');
      ball(g, 552, 172, 70, '#5b4fd0');
      let r = 5;
      const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 9; i++) {
        const w = 60 + rnd() * 40;
        const h = 160 + rnd() * 300;
        const x = i * 84 - 20;
        g.fillStyle = i % 2 ? '#0d0a2e' : '#1a1450';
        g.fillRect(x, S - h, w + 26, h);
        for (let y = S - h + 24; y < S - 20; y += 34)
          for (let k = 0; k < 3; k++)
            if (rnd() > 0.7) {
              g.fillStyle = rnd() > 0.4 ? '#ffd98a' : '#ff9fd0';
              g.fillRect(x + 14 + k * 28, y, 13, 17);
            }
      }
    },
  },
];

const hex = (d: ArrayLike<number>, i: number) => '#' + [0, 1, 2].map((k) => d[i + k].toString(16).padStart(2, '0')).join('');

function toRgb(hsl: string): number[] {
  const [h, s, l] = hsl.match(/[\d.]+/g)!.map(Number);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

export type Cover = { url: string; cells: string[] };

// Draws a cover, and reads its sixteen colours back off it, corner by corner.
export async function makeCover(song: Song): Promise<Cover> {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  song.paint(g);
  const small = document.createElement('canvas');
  small.width = small.height = 4;
  const sg = small.getContext('2d', { willReadFrequently: true })!;
  sg.imageSmoothingQuality = 'high';
  // Halve it down so every dot counts towards its cell.
  let from: HTMLCanvasElement = c;
  for (let n = 360; n > 8; n = Math.floor(n / 2)) {
    const h = document.createElement('canvas');
    h.width = h.height = n;
    h.getContext('2d')!.drawImage(from, 0, 0, n, n);
    from = h;
  }
  sg.drawImage(from, 0, 0, 4, 4);
  const d = sg.getImageData(0, 0, 4, 4).data;
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
  return { url: blob ? URL.createObjectURL(blob) : c.toDataURL(), cells: Array.from({ length: 16 }, (_, i) => hex(d, i * 4)) };
}

// The same light the player uses for a real album.
export const tonesOf = (cover: Cover) => bold(cover.cells);
export const asNumbers = (tones: string[]): Tones => tones.flatMap(toRgb);
