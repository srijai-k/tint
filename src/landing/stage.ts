// What the landing page and the sign-in page share: the light, the giant title
// drawn on it, the pointer that cuts through both, and links with torn tape.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { createLight, LightState, ScreenState, Stroke } from './gl';

gsap.registerPlugin(SplitText);

export const HOME_TINT = '#4f7f8c';
const rgb = (hex: string) =>
  gsap.utils
    .splitColor(hex)
    .slice(0, 3)
    .map((n) => n / 255) as [number, number, number];

export type On = (el: EventTarget, type: string, fn: (e: any) => void) => void;
type Letter = { el: HTMLElement; o: number; y: number; r: number };
type Base = { x: number; y: number; scale: number; tilt: number; glow: number; spin: number };

export function createStage(o: {
  canvas: HTMLCanvasElement;
  reel: HTMLCanvasElement;
  title: HTMLElement;
  scroller: HTMLElement;
  base: Base;
  calm: boolean;
  on: On;
}) {
  const { title, scroller, base, calm, on } = o;
  const light = createLight(o.canvas, o.reel);

  // ---------- Colour ----------
  const tint = { r: 0, g: 0, b: 0 };
  [tint.r, tint.g, tint.b] = rgb(HOME_TINT);
  const paint = (hex: string, duration = 1.2) => {
    const [r, g, b] = rgb(hex);
    gsap.to(tint, { r, g, b, duration, ease: 'power2.out', overwrite: true });
  };

  // ---------- The title, drawn on the light so the pointer can cut it ----------
  // The real heading stays where it is, unseen, for its size and for readers.
  const word = { letters: [] as Letter[], tear: 1, moving: false, on: false };
  const sheet = document.createElement('canvas');
  const pad = () => title.clientWidth * 0.06;
  const drawWord = () => {
    const box = title.getBoundingClientRect();
    const p = pad();
    const k = Math.min(window.devicePixelRatio || 1, 1.5, 3800 / (box.width + p * 2));
    sheet.width = Math.ceil((box.width + p * 2) * k);
    sheet.height = Math.ceil((box.height + p * 2) * k);
    const g = sheet.getContext('2d')!;
    const size = parseFloat(title.style.fontSize);
    g.scale(k, k);
    g.font = `${size}px InterTight_700Bold, Arial, sans-serif`;
    g.fontKerning = 'none';
    g.fillStyle = '#fff';
    const m = g.measureText('T');
    for (const l of word.letters) {
      const r = l.el.getBoundingClientRect();
      const base = r.top - box.top + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
      g.save();
      g.globalAlpha = l.o;
      g.translate(p + r.left - box.left + r.width / 2, p + base - size * 0.36 + l.y * size);
      g.rotate((l.r * Math.PI) / 180);
      g.fillText(l.el.textContent!, -r.width / 2, size * 0.36);
      g.restore();
    }
    light?.setText(sheet);
  };
  // Letters land one by one, torn, and the print settles.
  const enter = (fit: () => void) => {
    if (calm || !light) {
      gsap.set(title, { opacity: 1 });
      return;
    }
    const split = SplitText.create([...title.children], { type: 'chars', charsClass: 'c' });
    fit();
    word.letters = (split.chars as HTMLElement[]).map((el) => ({
      el,
      o: 0,
      y: gsap.utils.random(-0.14, 0.14),
      r: gsap.utils.random(-5, 5),
    }));
    word.on = word.moving = true;
    gsap
      .timeline()
      .to(word.letters, { o: 1, y: 0, r: 0, duration: 1.1, ease: 'expo.out', stagger: { each: 0.055, from: 'random' } })
      .to(word, { tear: 0, duration: 1.8, ease: 'expo.out' }, 0)
      .add(() => {
        drawWord();
        word.moving = false;
      });
  };

  // ---------- The pointer ----------
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0, seen: false };
  const hand = { x: -1, y: -1, speed: 0, far: 0, rest: 0, scroll: 0 };
  on(document.documentElement, 'pointerleave', () => {
    mouse.seen = false;
    hand.x = -1;
  });
  on(window, 'pointermove', (e: PointerEvent) => {
    mouse.seen = true;
    mouse.px = e.clientX;
    mouse.py = e.clientY;
    mouse.x = e.clientX / window.innerWidth - 0.5;
    mouse.y = e.clientY / window.innerHeight - 0.5;
  });
  // How it is moving decides the cut it leaves.
  const stroke = (time: number, dt: number) => {
    const h = window.innerHeight;
    const w = window.innerWidth;
    const scroll = scroller.scrollTop;
    const shift = gsap.utils.clamp(-1, 1, (scroll - hand.scroll) / h);
    hand.scroll = scroll;
    let s: Stroke | null = null;
    if (mouse.seen) {
      const dx = (mouse.px - hand.x) / h;
      const dy = (mouse.py - hand.y) / h;
      const d = Math.hypot(dx, dy);
      if (hand.x >= 0 && d > 0.0005) {
        if (hand.rest > 0.15) hand.far = 0;
        hand.rest = 0;
        hand.far += d;
        hand.speed += (d / dt - hand.speed) * Math.min(1, dt * 12);
        const push = Math.min(1, hand.speed / 1.6);
        s = {
          x0: hand.x / w,
          y0: hand.y / h,
          x1: mouse.px / w,
          y1: mouse.py / h,
          vx: (dx / d) * (0.35 + 0.65 * push),
          vy: (dy / d) * (0.35 + 0.65 * push),
          size: 0.03 + 0.045 * push,
          // A nudge does nothing; it takes a little travel to cut.
          force: Math.min(1, hand.far / 0.05),
        };
      } else hand.rest += dt;
      hand.x = mouse.px;
      hand.y = mouse.py;
    }
    light?.trail(time, dt * 60, shift, s);
  };

  // ---------- One frame ----------
  let slow = 0;
  let last = 0;
  const frame = (time: number, screen: ScreenState) => {
    mouse.sx += (mouse.x - mouse.sx) * 0.05;
    mouse.sy += (mouse.y - mouse.sy) * 0.05;
    const dt = time - last;
    last = time;
    if (dt > 0.03 && dt < 0.2) slow++;
    else slow = Math.max(0, slow - 0.5);
    if (slow > 40) {
      slow = -200;
      light?.soften();
    }
    const s: LightState = {
      x: base.x + mouse.sx * 0.06,
      y: base.y - mouse.sy * 0.06,
      scale: base.scale,
      turn: Math.sin(time * 0.16) * base.spin + mouse.sx * 0.5,
      tilt: base.tilt + Math.sin(time * 0.11) * 0.16,
      glow: base.glow,
      tint: [tint.r, tint.g, tint.b],
    };
    if (!calm) stroke(time, gsap.utils.clamp(0.004, 0.05, dt));
    if (word.moving) drawWord();
    const at = title.getBoundingClientRect();
    const p = pad();
    light?.draw(
      time,
      s,
      screen,
      word.on
        ? {
            x: at.left - p,
            y: at.top - p,
            w: at.width + p * 2,
            h: at.height + p * 2,
            tear: word.tear,
            size: Math.max(0.4, at.width / 1600),
          }
        : null,
    );
  };

  return {
    mouse,
    paint,
    enter,
    frame,
    resize: () => light?.resize(),
    redraw: () => word.on && drawWord(),
    destroy() {
      gsap.killTweensOf([base, tint, word, ...word.letters]);
      light?.destroy();
    },
  };
}

// Links: a strip of torn tape wipes across.
export function tapeLinks(links: HTMLElement[], on: On) {
  for (const a of links) {
    const strip = a.querySelector('.tl-tape i')!;
    const wipe = { duration: 0.5, ease: 'expo.out', overwrite: true };
    on(a, 'pointerenter', (e: PointerEvent) => {
      if (e.pointerType === 'mouse')
        gsap.fromTo(strip, { clipPath: 'inset(0 100% 0 0%)' }, { clipPath: 'inset(0 0% 0 0%)', ...wipe });
    });
    on(a, 'pointerleave', () => gsap.to(strip, { clipPath: 'inset(0 0% 0 100%)', ...wipe }));
  }
}
