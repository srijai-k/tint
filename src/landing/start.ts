// The web's sign-in page: the same room, with the cover and one pane of glass.
import { DARK } from '@/lib/theme';
import { createLens, createRoom, ICON, lensBar, On } from './room';
import { SONGS } from './songs';
import { STYLE } from './style';

export type StartState = {
  step: string | null;
  busy: boolean;
  canConnect: boolean;
  error: string | null;
  theme: string;
};
export type StartActions = {
  connect: () => void;
  demo: () => void;
  home: () => void;
  theme: (v: 'light' | 'dark' | 'system') => void;
};

const LOOKS = ['light', 'dark', 'system'] as const;

const HTML = `
<canvas class="tp-light" aria-hidden="true"></canvas>
<div class="tp-scroll"><main class="ts-page">
  <div class="tp-art" aria-hidden="true" data-up></div>
  <div class="ts-panel glass" data-glass="64,9" data-up style="--d:1">
    <h1>Every song has a colour.</h1>
    <button type="button" class="go a" data-act="connect">Connect Spotify</button>
    <button type="button" class="go b" data-act="demo">Try it with demo music</button>
    <p class="ts-err" role="alert"></p>
    <p class="soft">Playing needs Spotify Premium.</p>
  </div>
  ${lensBar('ts-look', 'Appearance', ['Light', 'Dark', 'Match device'])}
</main></div>
<header class="tp-head"><a class="tp-mark glass" data-glass="44,5" href="/" data-act="home" aria-label="Back to the front page">${ICON.back}Tint</a></header>`;

export function mountStart(root: HTMLElement, actions: () => StartActions) {
  root.innerHTML = `<style>${STYLE}</style><div class="tp ts">${HTML}</div>`;
  const tp = root.querySelector<HTMLElement>('.tp')!;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => tp.querySelector<T>(s)!;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offs: (() => void)[] = [];
  const on: On = (el, type, fn, opts) => {
    el.addEventListener(type, fn, opts);
    offs.push(() => el.removeEventListener(type, fn, opts));
  };
  const room = createRoom(tp, on, calm);
  const look = createLens($('#ts-look'), on, (i) => actions().theme(LOOKS[i]));
  let gone = false;
  let dark = DARK;
  let raf = 0;
  let timer = 0;

  // The records change while you decide.
  let song = Math.floor(Math.random() * SONGS.length);
  const show = () => {
    const art = $('.tp-art');
    const r = art.getBoundingClientRect();
    const b = document.createElement('b');
    b.style.backgroundImage = `url(${room.covers[song].url})`;
    art.append(b);
    if (art.children.length > 1) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' });
    while (art.children.length > 2) art.firstChild!.remove();
    room.show(song, r.left + r.width / 2, r.top + r.height / 2);
    song = (song + 1) % SONGS.length;
  };
  let last = performance.now();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    room.frame(dt, 0);
    look.frame(dt);
  };
  room.ready().then(() => {
    if (gone) return;
    show();
    if (!calm) timer = window.setInterval(show, 6000);
    tp.querySelectorAll('[data-up]').forEach((el) => el.classList.add('in'));
    raf = requestAnimationFrame(frame);
  });

  on(tp, 'click', (e: MouseEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!t || t.hasAttribute('disabled') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    // Straight away: the browser only allows the sign-in window during the click.
    actions()[t.dataset.act as 'connect' | 'demo' | 'home']();
  });

  const connect = $('[data-act=connect]');
  return {
    update(s: StartState) {
      const text = s.step ?? 'Connect Spotify';
      if (connect.textContent !== text) connect.textContent = text;
      connect.toggleAttribute('disabled', !s.canConnect);
      $('[data-act=demo]').toggleAttribute('disabled', s.busy);
      $('.ts-err').textContent = s.error ?? '';
      look.set(LOOKS.indexOf(s.theme as 'light'));
      if (dark !== DARK) {
        dark = DARK;
        room.repaint();
      }
    },
    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      clearInterval(timer);
      offs.forEach((f) => f());
      look.destroy();
      room.destroy();
      root.remove();
    },
  };
}
