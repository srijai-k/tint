// The landing page: the player itself, working, with Tint's demo songs.
import { MOOD_SCIENCE } from '@/lib/moodScience';
import { moodById } from '@/lib/theme';
import { createLens, createRoom, esc, ICON, lensBar, On } from './room';
import { SONGS } from './songs';
import { STYLE } from './style';

const LINE = 4.4; // seconds a line of lyrics lasts
const FIRST = 34; // where in the song the page starts
const BPM: Record<string, number> = { chill: 78, happy: 108, focus: 64, energy: 148, mellow: 70, party: 124, latenight: 82 };

// Things people type, and the songs that come back (by place in SONGS), each
// with the reason.
const ASKS: { text: string; songs: [number, string][] }[] = [
  {
    text: 'rain on the window, one lamp on',
    songs: [
      [4, 'Quiet piano'],
      [6, 'Slow, for late'],
      [0, 'Soft edges'],
    ],
  },
  {
    text: 'I have to finish this tonight',
    songs: [
      [2, 'Hardly any words'],
      [6, 'Steady and low'],
      [3, 'For the last hour'],
    ],
  },
  {
    text: 'cooking with everyone in the kitchen',
    songs: [
      [1, 'Bright and easy'],
      [5, 'Loud in a good way'],
      [0, 'For after dinner'],
    ],
  },
];
const TABS = ['Home', 'Library', 'Search', 'Recap'];

const open = (cls = '') => `<a class="tp-open ${cls}" href="/start" data-act="open"><i data-cover></i>Open Tint</a>`;

const HTML = `
<canvas class="tp-light" aria-hidden="true"></canvas>
<div class="tp-scroll" tabindex="-1">
  <section class="tp-hero">
    <div class="tp-say">
      <h1 data-up>Every song has a colour.</h1>
      <p class="soft" data-up style="--d:1">Tint plays your Spotify by mood, and lets the album fill the whole screen. This is the player. Go on, press things.</p>
      <div data-up style="--d:2">${open('main')}</div>
      <div class="tp-note glass" data-glass="40,8" data-up style="--d:3"><p class="r"><span class="tp-dot"></span><span class="m mood"></span><span class="head"></span></p><p class="body"></p><small></small></div>
    </div>
    <div class="tp-play" role="group" aria-label="Demo player">
      <div class="tp-art" data-up style="--d:1"></div>
      <div class="tp-panel glass" data-glass="64,9" data-up style="--d:2">
        <div class="tp-title"><div aria-live="polite"><h2></h2><p></p></div><button type="button" class="tp-c" data-act="like" aria-label="Like" aria-pressed="false">${ICON.heart}</button></div>
        <div class="tp-track" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0"><span><i></i></span><b></b></div>
        <div class="tp-times"><span></span><span>Demo, no sound</span><span></span></div>
        <div class="tp-ctrl">
          <button type="button" class="tp-c" data-act="next" aria-label="Not this song">${ICON.nope}</button>
          <button type="button" class="tp-c l" data-act="prev" aria-label="Previous song">${ICON.prev}</button>
          <button type="button" class="tp-c play on" data-act="toggle" aria-label="Pause">${ICON.pause}</button>
          <button type="button" class="tp-c l" data-act="next" aria-label="Next song">${ICON.next}</button>
          <button type="button" class="tp-c on" data-act="lyrics" aria-label="Lyrics" aria-pressed="true">${ICON.quote}</button>
        </div>
      </div>
    </div>
    <div class="tp-lyrics" aria-hidden="true"><div></div></div>
  </section>

  <section class="tp-sec tp-paint">
    <div><h2 data-up>The cover paints the room.</h2><p class="soft" data-up style="--d:1">Tint reads sixteen colours off the album and keeps each one where it was. Top left of the cover, top left of your screen.</p></div>
    <div class="tp-pair"><div class="a" data-cover data-up></div><div class="t" data-up style="--d:1">${'<i></i>'.repeat(16)}</div><div class="tp-drop" data-glass="96,0,0,1" aria-hidden="true"></div></div>
  </section>

  <section class="tp-sec tp-ask">
    <h2 data-up>Say it in your own words.</h2>
    <p class="soft" data-up style="--d:1;margin-inline:auto">A mood, a place, a bad day. We pick the songs, some you know and some you don’t, and say why.</p>
    <div class="tp-field glass" data-glass="60,8" data-up style="--d:2"><p aria-hidden="true"></p><button type="button" class="tp-c l on" data-act="ask" aria-label="Show another example">${ICON.up}</button></div>
    <div class="tp-rows glass" data-glass="50,10" data-up style="--d:3">${'<button type="button"><i></i><span></span><em></em></button>'.repeat(3)}</div>
  </section>

  <section class="tp-sec tp-app">
    <h2 data-up>And it remembers.</h2>
    <p class="soft" data-up style="--d:1">Songs you forgot you saved, what you played this week, and what your music says about you.</p>
    ${lensBar('tp-tabs', 'Screens', TABS)}
    <div class="tp-win glass" data-glass="60,8" data-up style="--d:2"><div>${TABS.map((t, i) => `<img alt="Tint’s ${t} screen" data-shot="${t.toLowerCase()}" class="${i ? '' : 'on'}">`).join('')}</div></div>
  </section>

  <section class="tp-sec tp-end">
    <h2 data-up>What colour is today?</h2>
    <div data-up style="--d:1">${open()}</div>
    <p class="soft" style="margin:0" data-up>Playing needs Spotify Premium. The demo needs nothing.</p>
    <p class="tp-foot"><a href="https://github.com/srijai-k/tint" target="_blank" rel="noreferrer">GitHub</a><a href="https://lrclib.net" target="_blank" rel="noreferrer">Lyrics by LRCLIB</a></p>
  </section>
</div>
<header class="tp-head"><div class="tp-mark glass" data-glass="44,5">${ICON.note}Tint</div>${open('hide')}</header>
${lensBar(
  'tp-moods',
  'Moods',
  SONGS.map((s) => {
    const m = moodById(s.mood);
    return `<span class="tp-dot" style="--c:${m.color}"></span>${m.name}`;
  }),
)}`;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function mountLanding(root: HTMLElement, shots: Record<string, string>, onEnter: () => void) {
  root.innerHTML = `<style>${STYLE}</style><div class="tp">${HTML}</div>`;
  const tp = root.querySelector<HTMLElement>('.tp')!;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => tp.querySelector<T>(s)!;
  const $$ = (s: string) => [...tp.querySelectorAll<HTMLElement>(s)];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offs: (() => void)[] = [];
  const on: On = (el, type, fn, opts) => {
    el.addEventListener(type, fn, opts);
    offs.push(() => el.removeEventListener(type, fn, opts));
  };
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };

  const room = createRoom(tp, on, calm);
  const scroller = $('.tp-scroll');
  const track = $('.tp-track');
  const words = $('.tp-lyrics div');
  const liked = new Set<number>();
  let gone = false;
  let song = 0;
  let time = FIRST;
  let playing = !calm;
  let line = -1;
  let raf = 0;

  for (const img of $$('[data-shot]') as HTMLImageElement[]) img.src = shots[img.dataset.shot!];

  // ---------- The song ----------
  const point = { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
  const show = (i: number, from = point) => {
    const first = !$('.tp-art b');
    song = (i + SONGS.length) % SONGS.length;
    const s = SONGS[song];
    const url = `url(${room.covers[song].url})`;
    time = FIRST;
    room.show(song, from.x, from.y);
    // The new cover fades in over the old one.
    const art = $('.tp-art');
    const b = document.createElement('b');
    b.style.backgroundImage = url;
    art.append(b);
    if (!first) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
    while (art.children.length > 3) art.firstChild!.remove();
    $$('[data-cover]').forEach((el) => (el.style.backgroundImage = url));
    $('.tp-title h2').textContent = s.name;
    $('.tp-title p').textContent = s.by;
    const m = moodById(s.mood);
    const science = MOOD_SCIENCE[s.mood];
    $('.tp-note').style.setProperty('--c', m.color);
    $('.tp-note .mood').textContent = m.name;
    $('.tp-note .head').textContent = science.headline;
    $('.tp-note .body').textContent = science.body;
    $('.tp-note small').textContent = science.source;
    room.tones(song).forEach((c, k) => ($$('.tp-pair .t i')[k].style.background = c));
    $('.tp-times span:last-child').textContent = mmss(s.time);
    track.setAttribute('aria-valuemax', String(s.time));
    const n = Math.floor(s.time / LINE);
    words.innerHTML = Array.from(
      { length: n },
      (_, k) =>
        `<p data-line="${k}">${s.lyrics[k % s.lyrics.length]
          .split(' ')
          .map((w) => `<span>${esc(w)}</span>`)
          .join(' ')}</p>`,
    ).join('');
    line = -1;
    like();
    moods.set(song);
  };
  const like = () => {
    const b = $('[data-act=like]');
    b.classList.toggle('on', liked.has(song));
    b.setAttribute('aria-pressed', String(liked.has(song)));
  };
  const setPlaying = (v: boolean) => {
    playing = v;
    const b = $('[data-act=toggle]');
    b.innerHTML = v ? ICON.pause : ICON.play;
    b.setAttribute('aria-label', v ? 'Pause' : 'Play');
    $$('.tp-open i').forEach((i) => (i.style.animationPlayState = v ? 'running' : 'paused'));
  };

  // ---------- Every frame ----------
  const sing = () => {
    const at = Math.min(words.children.length - 1, Math.floor(time / LINE));
    const p = words.children[at] as HTMLElement | undefined;
    if (!p) return;
    if (at !== line) {
      words.children[line]?.classList.remove('now');
      p.classList.add('now');
      line = at;
      words.style.transform = `translateY(${words.parentElement!.clientHeight * 0.45 - p.offsetTop - p.offsetHeight / 2}px)`;
    }
    const n = p.children.length;
    const t = ((time % LINE) / (LINE * 0.82)) * n;
    for (let i = 0; i < n; i++)
      (p.children[i] as HTMLElement).style.setProperty('--w', Math.min(1, Math.max(0, t - i)).toFixed(3));
  };
  const drop = { el: $('.tp-drop'), x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, held: false, dx: 0, dy: 0 };
  const placeDrop = () => {
    const box = $('.tp-pair');
    drop.x = drop.tx = box.clientWidth / 2 - drop.el.offsetWidth / 2;
    drop.y = drop.ty = box.clientHeight / 2 - drop.el.offsetHeight / 2;
  };
  const wobble = (dt: number) => {
    for (let s = 0; s < 3; s++) {
      const h = dt / 3;
      drop.vx += ((drop.tx - drop.x) * 210 - drop.vx * 17) * h;
      drop.vy += ((drop.ty - drop.y) * 210 - drop.vy * 17) * h;
      drop.x += drop.vx * h;
      drop.y += drop.vy * h;
    }
    const v = Math.min(0.24, Math.hypot(drop.vx, drop.vy) / 4200);
    const a = Math.atan2(drop.vy, drop.vx);
    drop.el.style.transform = `translate(${drop.x}px,${drop.y}px) rotate(${a}rad) scale(${1 + v},${1 - v}) rotate(${-a}rad)`;
  };

  let last = performance.now();
  let seeking = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing && !seeking) time += dt;
    if (time >= SONGS[song].time) show(song + 1);
    const phase = (time * BPM[SONGS[song].mood]) / 60;
    const beat = playing ? Math.exp(-(phase % 1) * 4) : 0;
    room.frame(dt, beat);
    moods.frame(dt);
    tabs.frame(dt);
    wobble(dt);
    if (scroller.scrollTop < window.innerHeight * 1.6) {
      $('.tp-art').style.scale = calm ? '1' : String(0.992 + beat * 0.012);
      tp.style.setProperty('--p', (time / SONGS[song].time).toFixed(4));
      $('.tp-times span').textContent = mmss(time);
      sing();
    }
  };

  // ---------- Using it ----------
  const moods = createLens($('#tp-moods'), on, (i) => {
    if (i === song) return;
    const r = $('#tp-moods').getBoundingClientRect();
    show(i, { x: r.left + ((i + 0.5) / SONGS.length) * r.width, y: r.top + r.height / 2 });
    if (!playing) setPlaying(true);
  });
  const tabs = createLens($('#tp-tabs'), on, (i) => $$('.tp-win img').forEach((el, k) => el.classList.toggle('on', k === i)));

  const acts: Record<string, () => void> = {
    open: () => {
      if (gone) return;
      const a = tp.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 1 : 320, fill: 'forwards' });
      a.onfinish = onEnter;
    },
    toggle: () => setPlaying(!playing),
    prev: () => (time > FIRST + 4 ? (time = FIRST) : show(song - 1)),
    next: () => show(song + 1),
    like: () => {
      if (!liked.delete(song)) liked.add(song);
      like();
    },
    lyrics: () => {
      const off = $('.tp-lyrics').classList.toggle('off');
      const b = $('[data-act=lyrics]');
      b.classList.toggle('on', !off);
      b.setAttribute('aria-pressed', String(!off));
    },
    ask: () => ask(asked + 1),
  };
  on(tp, 'click', (e: MouseEvent) => {
    const t = e.target as Element;
    if (e.clientX || e.clientY) Object.assign(point, { x: e.clientX, y: e.clientY });
    const l = t.closest<HTMLElement>('[data-line]');
    if (l) time = Number(l.dataset.line) * LINE;
    const row = t.closest<HTMLElement>('[data-song]');
    if (row) show(Number(row.dataset.song));
    const b = t.closest<HTMLElement>('[data-act]');
    if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    acts[b.dataset.act!]();
  });

  const seek = (e: PointerEvent) => {
    const r = track.getBoundingClientRect();
    time = Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)) * SONGS[song].time;
  };
  on(track, 'pointerdown', (e: PointerEvent) => {
    track.setPointerCapture(e.pointerId);
    seeking = true;
    seek(e);
  });
  on(track, 'pointermove', (e: PointerEvent) => seeking && seek(e));
  for (const t of ['pointerup', 'pointercancel']) on(track, t, () => (seeking = false));
  on(track, 'keydown', (e: KeyboardEvent) => {
    const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key];
    if (!d) return;
    e.preventDefault();
    time = Math.min(SONGS[song].time - 1, Math.max(0, time + d));
    track.setAttribute('aria-valuenow', String(Math.round(time)));
  });

  // The drop of glass on the cover.
  on(drop.el, 'pointerdown', (e: PointerEvent) => {
    drop.el.setPointerCapture(e.pointerId);
    Object.assign(drop, { held: true, dx: e.clientX - drop.tx, dy: e.clientY - drop.ty });
  });
  on(drop.el, 'pointermove', (e: PointerEvent) => {
    if (!drop.held) return;
    const box = $('.tp-pair');
    const half = drop.el.offsetWidth / 2;
    drop.tx = Math.min(box.clientWidth - half, Math.max(-half, e.clientX - drop.dx));
    drop.ty = Math.min(box.clientHeight - half, Math.max(-half, e.clientY - drop.dy));
  });
  for (const t of ['pointerup', 'pointercancel']) on(drop.el, t, () => (drop.held = false));

  // ---------- Asking for a vibe ----------
  let asked = -1;
  let turn = 0;
  const ask = (i: number) => {
    asked = i % ASKS.length;
    const mine = ++turn;
    const { text, songs } = ASKS[asked];
    const p = $('.tp-field p');
    const rows = $('.tp-rows');
    rows.classList.add('wait');
    const fill = () => {
      rows.querySelectorAll<HTMLElement>('button').forEach((b, k) => {
        const [id, why] = songs[k];
        b.dataset.song = String(id);
        b.style.transitionDelay = `${k * 80}ms`;
        b.querySelector('i')!.style.backgroundImage = `url(${room.covers[id].url})`;
        b.querySelector('span')!.innerHTML = `<b>${SONGS[id].name}</b>${SONGS[id].by}`;
        b.querySelector('em')!.textContent = why;
      });
      rows.classList.remove('wait');
    };
    const type = (n: number) => {
      if (mine !== turn) return;
      p.textContent = text.slice(0, n);
      if (n < text.length) return later(() => type(n + 1), 34 + Math.random() * 40);
      later(() => mine === turn && fill(), 350);
      later(() => mine === turn && ask(asked + 1), 6500);
    };
    if (calm) {
      p.textContent = text;
      later(fill, 0);
    } else type(0);
  };

  // ---------- Arriving ----------
  const seen = new IntersectionObserver(
    (list) =>
      list.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        seen.unobserve(e.target);
        if (e.target.classList.contains('tp-field')) ask(0);
      }),
    { root: scroller, rootMargin: '60px 0px -8% 0px' },
  );
  const cta = new IntersectionObserver(([e]) => $('.tp-head .tp-open').classList.toggle('hide', e.isIntersecting), {
    root: scroller,
  });
  on(window, 'resize', () => {
    line = -1;
    placeDrop();
  });
  room.ready().then(() => {
    if (gone) return;
    placeDrop();
    show(0);
    setPlaying(playing);
    $$('[data-up]').forEach((el) => seen.observe(el));
    cta.observe($('.tp-say .tp-open'));
    tp.classList.add('ready');
    raf = requestAnimationFrame(frame);
  });

  return () => {
    gone = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    offs.forEach((f) => f());
    seen.disconnect();
    cta.disconnect();
    moods.destroy();
    tabs.destroy();
    room.destroy();
    root.innerHTML = '';
  };
}
