// Brings the landing page to life: smooth scrolling, the counter, text that
// rises out of its lines, sections that sink as the next one slides over, and
// the light behind it all.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { drawReel, REEL_SECONDS, record, reelShots, scene } from './art';
import { createLight, LightState } from './gl';
import { FEATURES, PAGE, SHOTS } from './page';
import { STYLE } from './style';

gsap.registerPlugin(ScrollTrigger, SplitText);

const HOME_TINT = '#4f7f8c';
const rgb = (hex: string) =>
  gsap.utils
    .splitColor(hex)
    .slice(0, 3)
    .map((n) => n / 255) as [number, number, number];
const sink = (p: number) => (t: number) => 1 - (1 - t) ** p;
const clock = (s: number) => `00:${String(Math.floor(s)).padStart(2, '0')}`;

export function mountLanding(root: HTMLElement, shots: Record<string, string>, onEnter: () => void) {
  root.innerHTML = `<style>${STYLE}</style><div class="tl">${PAGE}</div>`;
  const tl = root.querySelector<HTMLElement>('.tl')!;
  const $ = <T extends Element = HTMLElement>(s: string, from: Element = tl) => from.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string, from: Element = tl) => [...from.querySelectorAll<T>(s)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offs: (() => void)[] = [];
  const on = (el: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    el.addEventListener(type, fn, opts);
    offs.push(() => el.removeEventListener(type, fn, opts));
  };
  let dead = false;

  const scroller = $('.tl-scroll');
  const page = $('.tl-page');
  ScrollTrigger.defaults({ scroller });

  // ---------- Smooth scrolling ----------
  const lenis = new Lenis({ wrapper: scroller, content: page, lerp: calm ? 1 : 0.1, smoothWheel: !calm });
  lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);

  // ---------- The big title always fills the page exactly ----------
  const fit = () => {
    for (const t of $$('.tl-title')) {
      const s = t.firstElementChild as HTMLElement;
      t.style.fontSize = '100px';
      t.style.fontSize = `${(100 * t.clientWidth) / s.offsetWidth}px`;
    }
  };

  // ---------- Light ----------
  const reel = document.createElement('canvas');
  reel.width = 960;
  reel.height = 540;
  const reelCtx = reel.getContext('2d')!;
  let film: ReturnType<typeof reelShots> = [];
  const canvas = $<HTMLCanvasElement>('.tl-light');
  const light = createLight(canvas, reel);
  const narrow = () => window.innerWidth < 1024;
  const base = { x: 0.1, y: 0.04, scale: 2.3, tilt: -0.5, glow: 1, spin: 0.55 };
  const tint = { r: 0, g: 0, b: 0 };
  [tint.r, tint.g, tint.b] = rgb(HOME_TINT);
  const paint = (hex: string, duration = 1.2) => {
    const [r, g, b] = rgb(hex);
    gsap.to(tint, { r, g, b, duration, ease: 'power2.out', overwrite: true });
  };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0 };
  on(window, 'pointermove', (e: PointerEvent) => {
    mouse.px = e.clientX;
    mouse.py = e.clientY;
    mouse.x = e.clientX / window.innerWidth - 0.5;
    mouse.y = e.clientY / window.innerHeight - 0.5;
  });
  const box = $('.tl-reel-box');
  const tv = { colour: 0 };
  const covers = [$('.tl-cases'), $('.tl-team'), $('.tl-foot')];
  let showing = false;
  let slow = 0;
  let last = 0;

  const tick = (time: number) => {
    lenis.raf(time * 1000);
    mouse.sx += (mouse.x - mouse.sx) * 0.05;
    mouse.sy += (mouse.y - mouse.sy) * 0.05;
    if (showing) return;
    const h = window.innerHeight;
    // No need to draw what a section is covering completely.
    if (covers.some((c) => ((r) => r.top <= 0 && r.bottom >= h)(c.getBoundingClientRect()))) return;

    const dt = time - last;
    last = time;
    if (dt > 0.03 && dt < 0.2) slow++;
    else slow = Math.max(0, slow - 0.5);
    if (slow > 40) {
      slow = -200;
      light?.soften();
    }

    const r = box.getBoundingClientRect();
    const seen = r.top < h && r.bottom > 0;
    if (seen) drawReel(reelCtx, film, time);
    // Bowed as it comes in, almost flat once it is in front of you.
    const mid = Math.abs((r.top + r.height / 2 - h / 2) / h);
    const s: LightState = {
      x: base.x + mouse.sx * 0.06,
      y: base.y - mouse.sy * 0.06,
      scale: base.scale,
      turn: Math.sin(time * 0.16) * base.spin + mouse.sx * 0.5,
      tilt: base.tilt + Math.sin(time * 0.11) * 0.16,
      glow: base.glow,
      tint: [tint.r, tint.g, tint.b],
    };
    light?.draw(time, s, { rect: seen ? r : null, bend: 0.035 + Math.min(mid, 1) * 0.22, colour: tv.colour, on: 1 });
  };

  // ---------- Text that rises out of its line ----------
  const splits: SplitText[] = [];
  const lines = (el: HTMLElement, start: string | null, delay = 0) => {
    splits.push(
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'l',
        autoSplit: true,
        onSplit: (self) => {
          gsap.set(el, { visibility: 'visible' });
          return gsap.fromTo(
            self.lines,
            { yPercent: 118 },
            {
              yPercent: 0,
              duration: 1.4,
              ease: 'expo.out',
              stagger: 0.075,
              delay: 0.2 + delay,
              scrollTrigger: start ? { trigger: el, start } : undefined,
            },
          );
        },
      }),
    );
  };
  const chars = (el: HTMLElement) => {
    const s = SplitText.create(el, { type: 'lines,chars', mask: 'lines', linesClass: 'l', charsClass: 'c' });
    splits.push(s);
    return s.chars as HTMLElement[];
  };

  // ---------- Hero title: letters drop in torn, then the print settles ----------
  const tear = $$<SVGElement>('#tl-hero feDisplacementMap');
  const soak = $<SVGElement>('#tl-hero feGaussianBlur');
  const title = $('.tl-hero .tl-title');
  const intro = () => {
    lenis.start();
    gsap.set(scroller, { opacity: 1 });
    gsap.set(title, { opacity: 1 });
    gsap.to('.tl-hero .tl-logo', { opacity: 1, duration: 1, delay: 0.5, ease: 'power2.out' });
    if (calm) return;
    const letters = SplitText.create(title.firstElementChild!, { type: 'chars', charsClass: 'c' }).chars;
    fit();
    title.style.filter = 'url(#tl-hero)';
    const u = title.offsetWidth / 1600;
    const n = { v: 1 };
    gsap
      .timeline()
      .fromTo(
        letters,
        { opacity: 0, yPercent: () => gsap.utils.random(-14, 14), rotation: () => gsap.utils.random(-5, 5) },
        { opacity: 1, yPercent: 0, rotation: 0, duration: 1.1, ease: 'expo.out', stagger: { each: 0.055, from: 'random' } },
      )
      .to(
        n,
        {
          v: 0,
          duration: 1.8,
          ease: 'expo.out',
          onUpdate: () => {
            tear[0].setAttribute('scale', String((6 + n.v * 95) * u));
            tear[1].setAttribute('scale', String((5 + n.v * 22) * u));
            soak.setAttribute('stdDeviation', String((1.6 + n.v * 5) * u));
          },
        },
        0,
      );
    $$('.tl-hero .tl-p').forEach((p, i) => p.offsetParent && lines(p, null, 0.3 + i * 0.1));
  };

  // ---------- Everything that follows the scroll ----------
  const build = () => {
    if (calm) {
      $$('.tl-p').forEach((p) => (p.style.visibility = 'visible'));
      return;
    }
    $$('.tl-p').forEach((p) => p.closest('.tl-hero') || lines(p, 'top 97%'));

    // The light: close up at the top, dim behind the words, whole for the moods.
    gsap
      .timeline({ scrollTrigger: { trigger: '.tl-about', start: 'top bottom', end: 'top top', scrub: true } })
      .to(base, { glow: 0.5, scale: 1.75, x: -0.32, y: -0.1, tilt: 0.7, ease: 'none' });
    gsap.timeline({ scrollTrigger: { trigger: '.tl-moods', start: 'top bottom', end: 'top top', scrub: true } }).fromTo(
      base,
      { glow: 0.5, scale: 1.75, x: -0.32, y: -0.1, tilt: 0.7, spin: 0.55 },
      {
        glow: 1.05,
        scale: () => (narrow() ? 0.62 : 0.98),
        x: 0,
        y: 0,
        tilt: 0,
        spin: 0.75,
        ease: 'none',
        immediateRender: false,
      },
    );

    // Counts light up one after the other.
    gsap.fromTo(
      '.tl-counts li',
      { opacity: 0.25 },
      {
        opacity: 1,
        stagger: 0.3,
        ease: 'none',
        scrollTrigger: { trigger: '.tl-counts', start: 'top 80%', end: 'top 45%', scrub: true },
      },
    );

    // Sections that sink back and go dark while the next one slides over.
    const under = (pin: string, inner: string, power: number, scale: number) => {
      const el = $(pin);
      gsap
        .timeline({
          scrollTrigger: {
            trigger: el,
            pin: true,
            pinSpacing: false,
            start: 'bottom bottom',
            end: 'bottom top',
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        .to($(inner), { y: () => -0.4 * window.innerHeight, ease: sink(power), duration: 1 })
        .to($(inner), { scale, ease: 'sine.in', duration: 1 }, 0)
        .to($(`${pin}>.tl-shade`), { autoAlpha: 1, ease: 'sine.in', duration: 1 }, 0);
    };
    under('.tl-details', '.tl-details-in', 2, 0.96);

    // Features
    for (const el of $$('.tl-case')) {
      gsap.fromTo(
        $('.tl-case-img', el),
        { yPercent: -20 },
        { yPercent: 20, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
      );
      const name = $('.tl-case-name', el);
      gsap.fromTo(
        chars(name),
        { yPercent: 105 },
        { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: name, start: 'top 80%' } },
      );
      const list = $('.tl-thumbs', el);
      const thumbs = $$('.tl-thumb', el);
      const side = (i: number) => Math.sign(i - (thumbs.length - 1) / 2);
      if (narrow()) {
        gsap.fromTo(
          list,
          { xPercent: 100 },
          { xPercent: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 60%' } },
        );
      } else {
        gsap.fromTo(
          list,
          { yPercent: 200 },
          { yPercent: -200, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
        gsap.fromTo(
          thumbs,
          { xPercent: (i) => side(i) * 200, yPercent: (i) => side(i) * -20, opacity: 0, scale: 0.6 },
          {
            xPercent: 0,
            yPercent: 0,
            opacity: 1,
            scale: 1,
            duration: 0.8,
            ease: 'expo.out',
            stagger: { each: 0.045, from: 'center' },
            scrollTrigger: { trigger: el, start: 'top 35%' },
          },
        );
      }
    }

    // Moods
    for (const li of $$('.tl-moods li')) {
      gsap.fromTo(
        chars($('.tl-mood', li)),
        { yPercent: 100, rotationX: -30 },
        {
          yPercent: 0,
          rotationX: 0,
          duration: 1.2,
          ease: 'expo.out',
          stagger: { amount: 0.3, from: 'random' },
          scrollTrigger: { trigger: li, start: 'top 80%' },
        },
      );
    }
    under('.tl-moods-in', '.tl-moods ul', 1.5, 0.9);

    // Sources
    gsap.fromTo(
      '.tl-discs',
      { yPercent: -20 },
      { yPercent: 20, ease: 'none', scrollTrigger: { trigger: '.tl-team', start: 'top bottom', end: 'bottom top', scrub: true } },
    );
    under('.tl-team-in', '.tl-team-text', 2, 0.96);

    // Footer
    const word = $('.tl-title.foot');
    gsap.set(word, { opacity: 1 });
    gsap.fromTo(
      chars(word.firstElementChild as HTMLElement),
      { yPercent: 105 },
      { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.04, scrollTrigger: { trigger: word, start: 'top 92%' } },
    );

    // The corner link keeps catching the light, and steps aside for the footer.
    const corner = $('.tl-open .t');
    const c = SplitText.create(corner, { type: 'chars' }).chars;
    gsap
      .timeline({ repeat: -1, repeatDelay: 1, defaults: { stagger: 0.075, ease: 'expo.out', duration: 1 } })
      .fromTo(c, { color: 'white' }, { color: 'gray' }, 0)
      .fromTo(c, { color: 'gray' }, { color: 'white', immediateRender: false }, 0.4);
    gsap.to('.tl-open', {
      autoAlpha: 0,
      duration: 0.3,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: '.tl-foot',
        start: () => (narrow() ? 'top 40%' : 'top 10%'),
        toggleActions: 'play none none reverse',
      },
    });
  };

  // ---------- Links: a strip of torn tape wipes across ----------
  for (const a of $$('.tl-link')) {
    const strip = $('.tl-tape i', a);
    const wipe = (to: string, from?: string) =>
      from
        ? gsap.fromTo(strip, { clipPath: from }, { clipPath: to, duration: 0.5, ease: 'expo.out', overwrite: true })
        : gsap.to(strip, { clipPath: to, duration: 0.5, ease: 'expo.out', overwrite: true });
    const show = () => wipe('inset(0 0% 0 0%)', 'inset(0 100% 0 0%)');
    const hide = () => wipe('inset(0 0% 0 100%)');
    on(a, 'pointerenter', (e: PointerEvent) => e.pointerType === 'mouse' && show());
    on(a, 'pointerleave', hide);
  }

  // ---------- Clicks ----------
  let leaving = false;
  on(tl, 'click', (e: MouseEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-enter],[data-to]');
    if (!t || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (t.dataset.to) {
      lenis.scrollTo(t.dataset.to === 'top' ? 0 : ($(t.dataset.to) as HTMLElement), {
        duration: 1.6,
        easing: (x) => 1 - (1 - x) ** 4,
        immediate: calm,
      });
      return;
    }
    if (leaving) return;
    leaving = true;
    gsap.to(tl, { opacity: 0, duration: 0.5, ease: 'cubic-bezier(.39,.575,.565,1)', onComplete: onEnter });
  });

  // ---------- Feature pictures ----------
  for (const i of $$('.tl-thumb i')) i.style.backgroundImage = `url("${shots[i.dataset.shot!]}")`;
  for (const el of $$('.tl-case')) {
    const list = $('.tl-thumbs', el);
    const view = $('.tl-view', el);
    const big = view.firstElementChild as HTMLElement;
    const close = () => {
      list.classList.remove('hov');
      view.classList.remove('on', 'sharp');
    };
    for (const b of $$('.tl-thumb', el)) {
      const show = () => {
        if (narrow()) return;
        big.style.cssText = (b.firstElementChild as HTMLElement).style.cssText;
        list.classList.add('hov');
        view.classList.remove('sharp');
        view.classList.add('on');
        // Next frame, so it always starts soft and sharpens.
        requestAnimationFrame(() => requestAnimationFrame(() => list.classList.contains('hov') && view.classList.add('sharp')));
      };
      on(b, 'pointerenter', show);
      on(b, 'focus', () => b.matches(':focus-visible') && show());
      on(b, 'blur', close);
    }
    on(list, 'pointerleave', close);
  }

  // ---------- Moods: the light takes the colour you point at ----------
  for (const li of $$('.tl-moods li')) {
    on(li, 'pointerenter', () => {
      paint(li.dataset.tint!, 0.8);
      $('.tl-mood', li).style.color = li.dataset.tint!;
    });
    on(li, 'pointerleave', () => {
      $('.tl-mood', li).style.color = '';
      paint(HOME_TINT);
    });
  }

  // ---------- Sources: a caption follows the pointer ----------
  const tag = $('.tl-tag');
  const at = { x: 0, y: 0 };
  let disc = -1;
  const sources = $$('.tl-sources li').map((li) => [...li.children].map((c) => c.textContent!));
  const follow = () => {
    if (disc < 0) return;
    const r = $('.tl-team-in').getBoundingClientRect();
    at.x += (mouse.px - r.left - at.x) * 0.12;
    at.y += (mouse.py - r.top - at.y) * 0.12;
    gsap.set(tag, { x: at.x, y: at.y });
  };
  for (const d of $$('.tl-disc')) {
    on(d, 'pointerenter', () => {
      if (disc < 0) {
        const r = $('.tl-team-in').getBoundingClientRect();
        at.x = mouse.px - r.left;
        at.y = mouse.py - r.top;
      }
      disc = Number(d.dataset.i);
      $$('.tl-disc').forEach((o) => o.classList.toggle('on', o === d));
      $('.tl-discs').classList.add('hov');
      tag.innerHTML = sources[disc].map((s) => `<p><span>${s}</span></p>`).join('');
      gsap.set(tag, { opacity: 1 });
      gsap.fromTo($$('span', tag), { yPercent: 105 }, { yPercent: 0, duration: 0.8, ease: 'expo.out', stagger: 0.05 });
    });
  }
  on($('.tl-discs'), 'pointerleave', () => {
    disc = -1;
    $('.tl-discs').classList.remove('hov');
    gsap.to($$('span', tag), { yPercent: -105, duration: 0.4, ease: 'expo.out' });
  });

  // ---------- The reel, full screen ----------
  const show = $('.tl-show');
  const big = $<HTMLCanvasElement>('canvas', show);
  const bigCtx = big.getContext('2d')!;
  const track = $('.track', show);
  const bar = $('.track b', show);
  const reelAt = { t: 0, playing: false };
  let idle = 0;
  on(box, 'pointerenter', () => gsap.to(tv, { colour: 1, duration: 0.6, ease: 'power2.out', overwrite: true }));
  on(box, 'pointerleave', () => gsap.to(tv, { colour: 0, duration: 0.8, ease: 'power2.out', overwrite: true }));
  const stir = () => {
    show.classList.remove('idle');
    clearTimeout(idle);
    idle = window.setTimeout(() => reelAt.playing && show.classList.add('idle'), 2200);
  };
  const setPlaying = (p: boolean) => {
    reelAt.playing = p;
    $('.pp', show).setAttribute('d', p ? 'M1 0h4v16H1zM9 0h4v16H9z' : 'M1 0l12 8-12 8z');
    $('.play', show).setAttribute('aria-label', p ? 'Pause' : 'Play');
    stir();
  };
  const play = (_: number, delta: number) => {
    if (!showing) return;
    if (reelAt.playing) reelAt.t = (reelAt.t + delta / 1000) % REEL_SECONDS;
    drawReel(bigCtx, film, reelAt.t);
    gsap.set(bar, { scaleX: reelAt.t / REEL_SECONDS });
    const now = clock(reelAt.t);
    const label = $('.now', show);
    if (label.textContent !== now) {
      label.textContent = now;
      track.setAttribute('aria-valuenow', String(Math.floor(reelAt.t)));
    }
  };
  const openReel = () => {
    showing = true;
    reelAt.t = 0;
    lenis.stop();
    show.inert = false;
    show.classList.add('on');
    show.focus({ preventScroll: true });
    setPlaying(true);
    gsap.to(show, { opacity: 1, duration: 0.6, ease: 'expo.out', overwrite: true });
    gsap.fromTo(
      big,
      { opacity: 0, clipPath: 'inset(50% 0% 50% 0%)' },
      { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', delay: 0.25, duration: 0.8, ease: 'expo.out', overwrite: true },
    );
  };
  const closeReel = () => {
    if (!showing) return;
    showing = false;
    setPlaying(false);
    clearTimeout(idle);
    lenis.start();
    show.classList.remove('on', 'idle');
    show.inert = true;
    box.focus({ preventScroll: true });
    gsap.to(show, { opacity: 0, duration: 0.4, ease: 'expo.out', overwrite: true });
  };
  const seek = (e: PointerEvent) => {
    const r = track.getBoundingClientRect();
    reelAt.t = gsap.utils.clamp(0, 0.999, (e.clientX - r.left) / r.width) * REEL_SECONDS;
  };
  on(box, 'click', openReel);
  on($('.back', show), 'click', closeReel);
  on($('.play', show), 'click', () => setPlaying(!reelAt.playing));
  on(show, 'pointermove', stir);
  on(track, 'pointerdown', (e: PointerEvent) => {
    track.setPointerCapture(e.pointerId);
    seek(e);
  });
  on(track, 'pointermove', (e: PointerEvent) => track.hasPointerCapture(e.pointerId) && seek(e));
  on(window, 'keydown', (e: KeyboardEvent) => {
    if (!showing) return;
    if (e.key === 'Escape') closeReel();
    else if (e.key === ' ' && (e.target as Element).tagName !== 'BUTTON') {
      e.preventDefault();
      setPlaying(!reelAt.playing);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      reelAt.t = (reelAt.t + (e.key === 'ArrowRight' ? 2 : -2) + REEL_SECONDS) % REEL_SECONDS;
    stir();
  });

  // ---------- Size changes ----------
  let width = window.innerWidth;
  on(window, 'resize', () => {
    light?.resize();
    if (window.innerWidth !== width) {
      width = window.innerWidth;
      fit();
    }
  });

  // ---------- The counter: it counts the page actually being made ----------
  const start = async () => {
    const count = $('.tl-loader span');
    const shown = { v: 0 };
    const total = SHOTS.length + FEATURES.length + 3;
    let done = 0;
    const step = () => {
      gsap.to(shown, {
        v: (++done / total) * 100,
        duration: 0.5,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: () => (count.textContent = String(Math.round(shown.v))),
      });
    };
    const images: Record<string, HTMLImageElement> = {};
    const loading = SHOTS.map(async (n) => {
      const img = (images[n] = new Image());
      img.src = shots[n];
      await img.decode().catch(() => {});
      step();
    });
    const frame = () => new Promise((r) => setTimeout(r, 30));
    for (const f of FEATURES) {
      await frame();
      if (dead) return;
      $(`.tl-case[data-id="${f.id}"] .tl-case-img`).append(scene(f.id));
      step();
    }
    for (let i = 0; i < 3; i++) {
      await frame();
      if (dead) return;
      $(`.tl-disc[data-i="${i}"]>div`).append(record(i));
      step();
    }
    await Promise.all(loading);
    film = reelShots(images);
    await new Promise((r) => setTimeout(r, calm ? 0 : 650));
    if (dead) return;
    fit();
    gsap.ticker.add(tick);
    gsap.ticker.add(follow);
    gsap.ticker.add(play);
    tl.classList.add('print');
    // The light comes up behind the finished number, then the page.
    gsap.to(canvas, { opacity: 1, duration: 1.2, ease: 'power2.out' });
    gsap.to('.tl-loader', { autoAlpha: 0, duration: 0.3, delay: 0.7, ease: 'power2.out' });
    gsap.fromTo('.tl-open', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, delay: 1.1, ease: 'power2.out' });
    build();
    ScrollTrigger.refresh();
    gsap.delayedCall(calm ? 0 : 0.8, intro);
  };

  const context = gsap.context(() => {}, tl);
  context.add(() => void start());

  return () => {
    dead = true;
    offs.forEach((f) => f());
    clearTimeout(idle);
    gsap.ticker.remove(tick);
    gsap.ticker.remove(follow);
    gsap.ticker.remove(play);
    ScrollTrigger.getAll().forEach((t) => t.kill());
    gsap.killTweensOf([base, tint, tv]);
    gsap.killTweensOf($$('*'));
    splits.forEach((s) => s.kill?.());
    context.revert();
    lenis.destroy();
    light?.destroy();
    root.innerHTML = '';
  };
}
