// The sign-in page: one screen, in the landing page's style.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { DEFS, link, MARK } from './page';
import { createStage, On, tapeLinks } from './stage';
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

const big = (label: string, act: string) =>
  `<button type="button" class="tl-link" data-act="${act}"><span class="t">${label}</span><span class="tl-tape" aria-hidden="true"><i></i></span></button>`;

const CSS = String.raw`
.ts .tl-page{min-height:100%;display:flex;flex-direction:column;padding:2u 1.4u 1.6u}
.ts-head{display:flex;justify-content:space-between;align-items:flex-start;gap:2u}
.ts-head .tl-logo{width:4.6u;margin:-.4u 0 0 -.8u}
.ts-head .n{display:none}
.ts-head .p{width:19u}
.ts .tl-title{margin:auto 0;padding:4u 0;font-size:15vw;line-height:.82}
.ts-do{display:flex;flex-direction:column;gap:1u;font-size:3.4u;line-height:3.8u;letter-spacing:-.022em}
.ts-do .k{display:none}
.ts-do button{transition:opacity .3s}
.ts-do .t{display:block}
.ts-do [data-act=connect]{margin-bottom:.8u}
.ts-do [data-act=connect] .t{padding:.5u 1.4u .7u;background:#f6f6f3;color:#050607}
.ts-do [data-act=connect] .tl-tape{inset:0}
.ts-do button[disabled]{opacity:.45;cursor:default}
.ts-err{min-height:1.8u;padding-top:1.4u;color:#ff9d8a}
.ts-foot{padding-top:3u;display:grid;grid-template-columns:1fr auto;gap:1.2u 2u;align-items:end}
.ts-foot .look{display:flex;gap:1.2u;flex-wrap:wrap}
.ts-foot .look span{color:#ffffffb3}
.ts-foot .look button{color:#ffffffb3;transition:color .3s}
.ts-foot .look button[aria-pressed=true]{color:#fff;text-decoration:underline;text-decoration-thickness:.16u;text-underline-offset:.32u}
.ts-foot .m{text-align:right}
.ts-foot .q{grid-column:1/-1}
@media (min-width:1024px){
.ts .tl-page{padding:2u 2u 1.8u}
.ts-head,.ts-do>div,.ts-foot{display:grid;grid-template-columns:repeat(12,1fr);column-gap:1u;gap:0 1u}
.ts-head .tl-logo{grid-column:1/span 2;width:9u;margin:-.6u 0 0 -1.6u}
.ts-head .n{display:block;grid-column:3/span 3}
.ts-head .p{grid-column:7/span 4;width:36u}
.ts-head .h{grid-column:11/-1;justify-self:end}
.ts .tl-title{padding:3u 0}
.ts-do{font-size:6.5u;line-height:7.4u;gap:0}
.ts-do .k{display:block;grid-column:1/span 2}
.ts-do .v{grid-column:5/-1}
.ts-err{padding-left:calc((100% + 1u)/12*4)}
.ts-foot{padding-top:2.4u}
.ts-foot .q{grid-column:1/span 4;grid-row:1}
.ts-foot .look{grid-column:5/span 6;grid-row:1}
.ts-foot .m{grid-column:11/-1;grid-row:1}
}
`.replace(/(-?\d*\.?\d+)u(?![a-z\d-])/g, 'calc($1*var(--u))');

const HTML = `${DEFS}
<canvas class="tl-light" aria-hidden="true"></canvas>
<div class="tl-scroll">
<main class="tl-page">
  <div class="ts-head">
    <div class="tl-logo">${MARK}</div>
    <p class="sm n up">Tint<br>Player</p>
    <p class="sm p up">Pick a mood or describe a vibe. Tint plays your music for it, plus new songs that fit.</p>
    <div class="sm h">${link('Back', 'href="/" data-act="home"')}</div>
  </div>
  <h1 class="tl-title" aria-label="Every song has a colour"><span aria-hidden="true">EVERY SONG</span><span aria-hidden="true">HAS A COLOUR</span></h1>
  <div class="ts-do">
    <div><p class="k md up" aria-hidden="true">S:</p><div class="v md up">${big('Connect Spotify', 'connect')}</div></div>
    <div><p class="k md up" aria-hidden="true">D:</p><div class="v md up">${big('Try it with demo music', 'demo')}</div></div>
  </div>
  <p class="ts-err" role="alert"></p>
  <div class="ts-foot sm">
    <p class="q">Needs Spotify Premium to play</p>
    <div class="look" role="group" aria-label="Appearance"><span>The app in</span>${[
      ['light', 'Light'],
      ['dark', 'Dark'],
      ['system', 'Match device'],
    ]
      .map(([v, l]) => `<button type="button" data-look="${v}">${l}</button>`)
      .join('')}</div>
    <p class="m" aria-hidden="true"></p>
  </div>
</main>
</div>`;

export function mountStart(root: HTMLElement, moods: { name: string; color: string }[], actions: () => StartActions) {
  root.innerHTML = `<style>${STYLE}${CSS}</style><div class="tl ts print">${HTML}</div>`;
  const tl = root.querySelector<HTMLElement>('.tl')!;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => tl.querySelector<T>(s)!;
  const $$ = (s: string) => [...tl.querySelectorAll<HTMLElement>(s)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offs: (() => void)[] = [];
  const on: On = (el, type, fn) => {
    el.addEventListener(type, fn);
    offs.push(() => el.removeEventListener(type, fn));
  };

  // As wide as the page, unless the window is too short for two lines of it.
  const title = $('.tl-title');
  const fit = () => {
    title.style.fontSize = '100px';
    const w = Math.max(...[...title.children].map((c) => (c as HTMLElement).offsetWidth));
    title.style.fontSize = `${Math.min((100 * title.clientWidth) / w, window.innerHeight * 0.3)}px`;
  };

  const stage = createStage({
    canvas: $<HTMLCanvasElement>('.tl-light'),
    reel: document.createElement('canvas'),
    title,
    scroller: $('.tl-scroll'),
    base: { x: -0.22, y: 0.1, scale: 2.1, tilt: 0.55, glow: 0.9, spin: 0.5 },
    calm,
    on,
  });
  const blank = { rect: null, bend: 0, colour: 0, on: 0 };
  const tick = (time: number) => stage.frame(time, blank);

  // The light drifts through every mood while you decide.
  let mood = 0;
  const show = () => {
    const m = moods[mood % moods.length];
    $('.ts-foot .m').textContent = m.name;
    stage.paint(m.color, 2.4);
    mood++;
  };
  show();
  const timer = setInterval(show, 3200);

  tapeLinks($$('.tl-link'), on);

  let leaving = false;
  const leave = (then: () => void) => {
    if (leaving) return;
    leaving = true;
    gsap.to(tl, { opacity: 0, duration: 0.5, ease: 'power2.out', onComplete: then });
  };
  on(tl, 'click', (e: MouseEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-act],[data-look]');
    if (!t || t.hasAttribute('disabled') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const a = actions();
    if (t.dataset.look) a.theme(t.dataset.look as 'light');
    // Straight away: the browser only allows the sign-in window during the click.
    else if (t.dataset.act === 'connect') a.connect();
    else if (t.dataset.act === 'demo') leave(a.demo);
    else leave(a.home);
  });

  let width = window.innerWidth;
  let height = window.innerHeight;
  on(window, 'resize', () => {
    stage.resize();
    // A phone's address bar sliding away is not a new size.
    if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 120) return;
    width = window.innerWidth;
    height = window.innerHeight;
    fit();
    stage.redraw();
  });

  // ---------- Arriving ----------
  const splits: SplitText[] = [];
  fit();
  gsap.ticker.add(tick);
  gsap.set($('.tl-scroll'), { opacity: 1 });
  gsap.to($('.tl-light'), { opacity: 1, duration: 1.2, ease: 'power2.out' });
  gsap.from([$('.tl-logo'), $('.ts-head .h'), $('.ts-foot')], { opacity: 0, duration: 1, delay: 0.5, ease: 'power2.out' });
  stage.enter(fit);
  if (!calm) {
    $$('p.up').forEach((p, i) => {
      if (!p.offsetParent) return;
      const s = SplitText.create(p, { type: 'lines', mask: 'lines', linesClass: 'l' });
      splits.push(s);
      gsap.from(s.lines, {
        yPercent: 118,
        duration: 1.4,
        ease: 'expo.out',
        stagger: 0.075,
        delay: 0.3 + i * 0.08,
        // Back to plain text, so it wraps again if the window changes.
        onComplete: () => s.revert(),
      });
    });
    gsap.from($$('.v .t'), {
      clipPath: 'inset(0% 0% 100% 0%)',
      yPercent: 100,
      duration: 1.4,
      ease: 'expo.out',
      stagger: 0.1,
      delay: 0.5,
      clearProps: 'all',
    });
  }

  const connect = $('[data-act=connect]');
  const demo = $('[data-act=demo]');
  return {
    update(s: StartState) {
      const label = connect.querySelector('.t')!;
      const text = s.step ?? 'Connect Spotify';
      if (label.textContent !== text) label.textContent = text;
      connect.toggleAttribute('disabled', !s.canConnect);
      demo.toggleAttribute('disabled', s.busy);
      $('.ts-err').textContent = s.error ?? '';
      for (const b of $$('[data-look]')) b.setAttribute('aria-pressed', String(b.dataset.look === s.theme));
    },
    destroy() {
      offs.forEach((f) => f());
      clearInterval(timer);
      gsap.ticker.remove(tick);
      gsap.killTweensOf([tl, ...$$('*')]);
      stage.destroy();
      root.remove();
    },
  };
}
