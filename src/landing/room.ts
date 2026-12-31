// What the landing and sign-in pages share: the album light, the covers, the
// song that is on, and the lens you drag.
import { DARK } from '@/lib/theme';
import { makeGlass } from './glass';
import { createLight } from './light';
import { asNumbers, Cover, makeCover, SONGS, tonesOf } from './songs';

export type On = (el: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => void;

const svg = (body: string, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const line = (d: string, size: number, w = 1.7) =>
  svg(
    `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
    size,
  );
const solid = (d: string, size: number) => svg(`<path d="${d}" fill="currentColor"/>`, size);

// The app's own icons (components/icons.tsx).
export const ICON = {
  play: solid('M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z', 26),
  pause: solid(
    'M7.2 4h1.6A1.2 1.2 0 0 1 10 5.2v13.6A1.2 1.2 0 0 1 8.8 20H7.2A1.2 1.2 0 0 1 6 18.8V5.2A1.2 1.2 0 0 1 7.2 4ZM15.2 4h1.6A1.2 1.2 0 0 1 18 5.2v13.6a1.2 1.2 0 0 1-1.2 1.2h-1.6a1.2 1.2 0 0 1-1.2-1.2V5.2A1.2 1.2 0 0 1 15.2 4Z',
    26,
  ),
  nope: line('M7 7l10 10M17 7L7 17', 16, 1.6),
  next: solid('M5 5.5v13a1 1 0 0 0 1.55.83L16 13v5a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v5L6.55 4.67A1 1 0 0 0 5 5.5Z', 19),
  prev: solid('M19 5.5v13a1 1 0 0 1-1.55.83L8 13v5a1 1 0 0 1-2 0V6a1 1 0 0 1 2 0v5l9.45-6.33A1 1 0 0 1 19 5.5Z', 19),
  heart: line('M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z', 19, 1.6),
  quote: line(
    'M4 17c0-5 2-8 6-10M14 17c0-5 2-8 6-10M4 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Zm10 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z',
    17,
  ),
  up: line('M12 19V5M6 11l6-6 6 6', 20, 2),
  back: line('M15 5l-7 7 7 7', 19, 1.6),
  note: solid(
    'M10.9 3.4a1.1 1.1 0 0 1 2.2 0c.3 2.9 5.9 3.6 5.9 8 0 1.6-.6 2.9-1.3 3.8-.4.5-1.1.1-.9-.5.7-2.5-.8-4-3.7-4.5v7.6c0 2.3-2 4-4.4 4-2.1 0-3.7-1.2-3.7-3 0-2.2 2.1-3.8 4.3-3.8.6 0 1.1.1 1.6.3V3.4Z',
    26,
  ),
};

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// The mood bar and the app's other bars: a piece of glass, the choices, and a
// lens lying on top that bends whatever is under it.
export const lensBar = (id: string, label: string, items: string[]) => `
<div class="tp-bar" id="${id}" role="group" aria-label="${label}">
  <div class="tp-bar-glass glass" data-glass="54,7"></div>
  <div class="tp-bar-row">${items.map((h, i) => `<button type="button" data-i="${i}">${h}</button>`).join('')}</div>
  <div class="tp-lens" data-glass="26,0,12,1" aria-hidden="true"></div>
</div>`;

// Tap and the lens slides over. Drag it and it lifts, grows, stretches with
// speed and drops on the nearest choice (the same springs as LensTabBar).
export function createLens(bar: HTMLElement, on: On, pick: (i: number) => void) {
  const lens = bar.querySelector<HTMLElement>('.tp-lens')!;
  const buttons = [...bar.querySelectorAll<HTMLButtonElement>('button')];
  const n = buttons.length;
  const PAD = 5;
  let slot = 0;
  let index = 0;
  let [x, vx, lift, vLift, to, up] = [-1, 0, 0, 0, 0, 0];
  let held = false;
  let moved = false;
  let from = 0;
  let start = 0;
  const centre = (i: number) => PAD + (i + 0.5) * slot;
  const near = (px: number) => Math.max(0, Math.min(n - 1, Math.round((px - PAD) / slot - 0.5)));
  const mark = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
  const measure = () => {
    slot = (bar.clientWidth - PAD * 2) / n;
    lens.style.width = `${slot}px`;
    to = centre(index);
    if (x < 0) x = to;
  };
  const watch = new ResizeObserver(measure);
  watch.observe(bar);
  measure();
  mark();

  const choose = (i: number) => {
    index = i;
    to = centre(i);
    mark();
    pick(i);
  };
  on(bar, 'pointerdown', (e: PointerEvent) => {
    if (e.button) return;
    bar.setPointerCapture(e.pointerId);
    held = true;
    moved = false;
    start = e.clientX;
    from = centre(near(e.clientX - bar.getBoundingClientRect().left));
    to = from;
  });
  on(bar, 'pointermove', (e: PointerEvent) => {
    if (!held) return;
    const d = e.clientX - start;
    if (!moved && Math.abs(d) <= 3) return;
    moved = true;
    up = 1;
    const [lo, hi, v] = [centre(0), centre(n - 1), from + d];
    to = v < lo ? lo - 14 * (1 - Math.exp((v - lo) / 42)) : v > hi ? hi + 14 * (1 - Math.exp((hi - v) / 42)) : v;
  });
  const drop = (e: PointerEvent) => {
    if (!held) return;
    held = false;
    up = 0;
    if (e.type === 'pointercancel') to = centre(index);
    else choose(near(moved ? to + vx * 0.03 : to));
  };
  on(bar, 'pointerup', drop);
  on(bar, 'pointercancel', drop);
  // The keyboard: a press that did not come from a pointer.
  on(bar, 'click', (e: MouseEvent) => {
    const b = (e.target as Element).closest('button');
    if (b && e.detail === 0) choose(Number(b.dataset.i));
  });

  return {
    set(i: number) {
      if (index === i) return;
      index = i;
      if (!held) to = centre(i);
      mark();
    },
    frame(dt: number) {
      const steps = Math.max(1, Math.ceil(dt / 0.012));
      for (let s = 0; s < steps; s++) {
        const h = dt / steps;
        vx += ((to - x) * (held ? 540 : 280) - vx * (held ? 31 : 20.5)) * h;
        x += vx * h;
        vLift += ((up - lift) * (up > lift ? 420 : 280) - vLift * 22) * h;
        lift = Math.max(0, lift + vLift * h);
      }
      const l = Math.min(1.18, lift);
      const speed = Math.min(1, Math.abs(vx) / 1150);
      lens.style.transform = `translate(${x - slot / 2}px,0) scale(${(1 + 0.24 * l) * (1 + speed * 0.22)},${(1 + 0.3 * l) * (1 - speed * 0.1)})`;
      lens.style.setProperty('--lift', l.toFixed(3));
    },
    destroy: () => watch.disconnect(),
  };
}

// The room: the light, and the song whose album fills it.
export function createRoom(root: HTMLElement, on: On, calm: boolean) {
  const light = createLight(root.querySelector<HTMLCanvasElement>('.tp-light')!, () => DARK);
  const covers: Cover[] = [];
  let shown = -1;
  let clock = 0;
  const colours = () => {
    root.dataset.dark = String(DARK);
    const s = SONGS[Math.max(0, shown)];
    root.style.setProperty('--accent', DARK ? s.bright : s.deep);
  };
  colours();
  const offGlass = makeGlass(root);
  on(window, 'resize', () => light?.resize());
  on(root, 'pointermove', (e: PointerEvent) => {
    if (!light || calm) return;
    light.hand.tx = e.clientX / window.innerWidth;
    light.hand.ty = e.clientY / window.innerHeight;
  });
  return {
    covers,
    async ready() {
      covers.push(...(await Promise.all(SONGS.map(makeCover))));
    },
    tones: (i: number) => tonesOf(covers[i]),
    // `x`, `y`: where on the screen the colour starts from.
    show(i: number, x = window.innerWidth / 2, y = window.innerHeight / 2) {
      const first = shown < 0;
      shown = i;
      colours();
      const tones = tonesOf(covers[i]);
      root.style.backgroundColor = tones[5]; // if there is no WebGL
      light?.show(asNumbers(tones), x / window.innerWidth, y / window.innerHeight, first || calm);
    },
    // Light or dark was switched: the same song, in the new colours.
    repaint() {
      colours();
      if (shown >= 0) light?.show(asNumbers(tonesOf(covers[shown])), 0.5, 0.5, true);
    },
    frame(dt: number, beat: number) {
      if (!calm) clock += dt;
      light?.draw(clock, dt, calm ? 0 : beat);
    },
    destroy() {
      offGlass();
      light?.destroy();
      covers.forEach((c) => c.url.startsWith('blob:') && URL.revokeObjectURL(c.url));
    },
  };
}
