// What the landing page says, as HTML.

type Thumb = [shot: string, x: number, y: number, zoom: number];
type Feature = { id: string; name: string; info: [string, string][]; thumbs: Thumb[] };

export const SHOTS = [
  'home',
  'library',
  'recap',
  'search',
  'sound',
  'p-chill',
  'p-energy',
  'p-focus',
  'p-happy',
  'p-mellow',
  'p-party',
];

export const FEATURES: Feature[] = [
  {
    id: 'colour',
    name: 'Colour',
    info: [
      ['Does', 'The page wears the album'],
      ['From', 'The cover, corner by corner'],
      ['In', 'Player'],
    ],
    thumbs: [
      ['p-energy', 50, 50, 1.2],
      ['p-focus', 50, 50, 1.2],
      ['p-party', 50, 50, 1.2],
      ['p-mellow', 50, 50, 1.2],
      ['p-chill', 50, 50, 1.2],
      ['p-happy', 50, 50, 1.2],
      ['home', 60, 40, 1.2],
    ],
  },
  {
    id: 'lyrics',
    name: 'Lyrics',
    info: [
      ['Does', 'Lights up word by word'],
      ['Reads', 'Any script, in English letters'],
      ['In', 'Player'],
    ],
    thumbs: [
      ['p-party', 88, 45, 2.2],
      ['p-chill', 88, 45, 2.2],
      ['p-energy', 88, 45, 2.2],
      ['p-happy', 88, 45, 2.2],
      ['p-mellow', 88, 45, 2.2],
      ['p-focus', 88, 45, 2.2],
    ],
  },
  {
    id: 'moods',
    name: 'Moods',
    info: [
      ['Does', 'Turns a feeling into a mix'],
      ['Count', 'Seven'],
      ['In', 'Home'],
    ],
    thumbs: [
      ['home', 100, 12, 2],
      ['home', 100, 72, 2],
      ['library', 25, 72, 1.8],
      ['home', 30, 35, 1.9],
      ['search', 50, 40, 1.3],
    ],
  },
  {
    id: 'science',
    name: 'Science',
    info: [
      ['Does', 'Says what a mood can do'],
      ['From', 'Published studies'],
      ['In', 'Player'],
    ],
    thumbs: [
      ['p-happy', 8, 56, 2.6],
      ['p-energy', 8, 56, 2.6],
      ['p-focus', 8, 56, 2.6],
      ['p-mellow', 8, 56, 2.6],
      ['p-chill', 8, 56, 2.6],
      ['p-party', 8, 56, 2.6],
      ['sound', 60, 40, 1.4],
    ],
  },
  {
    id: 'recap',
    name: 'Recap',
    info: [
      ['Does', 'Counts what you played'],
      ['When', 'Today, week, month, year'],
      ['In', 'Recap'],
    ],
    thumbs: [
      ['recap', 30, 12, 2],
      ['recap', 100, 12, 2],
      ['recap', 30, 70, 2],
      ['recap', 100, 70, 2],
      ['sound', 50, 30, 1.4],
    ],
  },
  {
    id: 'library',
    name: 'Library',
    info: [
      ['Does', 'Finds songs you forgot'],
      ['From', 'Your Spotify'],
      ['In', 'Library'],
    ],
    thumbs: [
      ['library', 50, 50, 1.2],
      ['library', 20, 80, 2.2],
      ['library', 75, 80, 2.2],
      ['search', 50, 40, 1.2],
      ['sound', 60, 90, 1.7],
      ['home', 30, 90, 1.8],
    ],
  },
];

export const MOOD_LINES = [
  ['Chill', '#5B8DEF'],
  ['Energy', '#FF5A3C'],
  ['Mellow', '#9A86E8'],
  ['Deep focus', '#3FC1A5'],
  ['Late night', '#6A5CFF'],
] as const;

const SOURCES = [
  ['Spotify', 'Plays it', 'Your library', '& every song', 'spotify.com'],
  ['LRCLIB', 'Times it', 'Open lyrics', '& word timings', 'lrclib.net'],
  ['Tint', 'Paints it', 'Moods, mixes', '& colours', 'You are here'],
];

const COUNTS = [
  ['Moods', 'x7'],
  ['Colour sets', 'x4'],
  ['Colours taken from a cover', 'x16'],
  ['Adverts', 'x0'],
];

// A little note: the mark.
const MARK = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10.9 3.4a1.1 1.1 0 0 1 2.2 0c.3 2.9 5.9 3.6 5.9 8 0 1.6-.6 2.9-1.3 3.8-.4.5-1.1.1-.9-.5.7-2.5-.8-4-3.7-4.5v7.6c0 2.3-2 4-4.4 4-2.1 0-3.7-1.2-3.7-3 0-2.2 2.1-3.8 4.3-3.8.6 0 1.1.1 1.6.3V3.4Z"/></svg>`;

const link = (label: string, attrs: string, cls = '') =>
  `<a class="tl-link ${cls}" ${attrs}>${label}<span class="tl-tape" aria-hidden="true"><i></i></span></a>`;

// Rough printed edges, in three strengths, plus one for the big title that
// starts torn and settles (main.ts drives it).
const rough = (id: string, f1: number, s1: number, blur: number, f2: number, s2: number) => `
<filter id="${id}" x="-2%" y="-5%" width="104%" height="110%" color-interpolation-filters="sRGB">
  <feTurbulence class="a" type="fractalNoise" baseFrequency="${f1}" numOctaves="2" seed="3" result="n1"/>
  <feDisplacementMap in="SourceGraphic" in2="n1" scale="${s1}" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feGaussianBlur in="d" stdDeviation="${blur}" result="b"/>
  <feComponentTransfer in="b" result="r"><feFuncA type="linear" slope="5" intercept="-2"/></feComponentTransfer>
  <feTurbulence class="b" type="fractalNoise" baseFrequency="${f2}" numOctaves="1" seed="8" result="n2"/>
  <feDisplacementMap in="r" in2="n2" scale="${s2}" xChannelSelector="G" yChannelSelector="R"/>
</filter>`;

export const PAGE = `
<svg class="tl-defs" aria-hidden="true">
  ${rough('tl-sm', 0.09, 1.2, 0.25, 1.1, 1)}
  ${rough('tl-md', 0.05, 3, 0.6, 0.9, 2.2)}
  ${rough('tl-lg', 0.03, 5, 1.5, 0.8, 4.5)}
  ${rough('tl-hero', 0.02, 6, 1.6, 0.6, 6)}
</svg>
<div class="tl-loader" role="status" aria-label="Loading"><span>0</span></div>
<canvas class="tl-light" aria-hidden="true"></canvas>
<div class="tl-scroll" tabindex="0">
<div class="tl-page">
  <header class="tl-hero" id="tl-intro">
    <div class="tl-hero-in">
      <div class="tl-hero-head">
        <div class="tl-logo">${MARK}</div>
        <p class="tl-hero-name tl-p sm">Tint<br>Player</p>
        <div class="tl-hero-infos">
          <p class="tl-p sm">A Spotify player that goes by feeling</p>
          <p class="tl-p sm">Every song has a colour, and the whole page wears it.</p>
        </div>
      </div>
      <h1 class="tl-title" aria-label="Tint Player"><span aria-hidden="true">TINT PLAYER</span></h1>
      <div class="tl-hero-foot" aria-hidden="true"><p class="sm">(SCROLL)</p><p class="sm">/01</p></div>
    </div>
  </header>

  <section class="tl-about" id="tl-about">
    <div class="tl-about-top">
      <p class="sm i">/02</p><h2 class="sm w">THE PLAYER</h2><p class="sm s">Every colour, from first song to last.</p>
    </div>
    <p class="tl-headline tl-p md">Tint plays your Spotify by mood. Pick a feeling or describe one, and we pick the songs. While they play, the album spreads its colours across the page and the lyrics light up as they are sung.</p>
    <div class="tl-reel">
      <div class="tl-reel-text sm"><h3>THE REEL</h3><p>(0:30)</p></div>
      <button type="button" class="tl-reel-box" aria-label="Play the reel" aria-haspopup="dialog">
        <span class="tl-cta" aria-hidden="true"><span>${'<b>Play the full reel</b>'.repeat(4)}</span></span>
      </button>
    </div>
    <div class="tl-details"><div class="tl-details-in">
      <div class="tl-focus">
        <p class="sm i" aria-hidden="true">/03</p><h3 class="sm l">FOCUS</h3>
        <div class="tl-focus-p">
          <p class="tl-p sm">Most players show you a list. Tint starts from how you feel, mixes songs you love with ones you have not met, and says why each one is there.</p>
          <p class="tl-p sm">Skip a song and it learns. Say it is not the vibe and it goes. The longer you listen, the closer it gets, on your computer and your phone alike.</p>
        </div>
      </div>
      <div class="tl-counts">
        <h3 class="sm l">IN NUMBERS</h3>
        <ul>${COUNTS.map(([a, b]) => `<li><p class="tl-p sm">${a}</p><p class="tl-p sm r">${b}</p></li>`).join('')}</ul>
      </div>
    </div><div class="tl-shade"></div></div>
  </section>

  <section class="tl-cases" id="tl-features" aria-label="What it does">
  ${FEATURES.map(
    (f) => `
    <article class="tl-case" data-id="${f.id}">
      <div class="tl-case-img"></div>
      <h3 class="tl-case-name">${f.name}</h3>
      <div class="tl-thumbs">${f.thumbs.map(([s, x, y, z], i) => `<button type="button" class="tl-thumb" aria-label="${f.name}, picture ${i + 1}"><i data-shot="${s}" style="background-position:${x}% ${y}%;background-size:${Math.round(z * 134)}%"></i></button>`).join('')}</div>
      <div class="tl-view" aria-hidden="true"><i></i></div>
      <div class="tl-infos">${f.info.map(([a, b]) => `<p><span>${a}</span> ${b}</p>`).join('')}${link('Open it', 'href="/start" data-enter', 'open')}</div>
    </article>`,
  ).join('')}
  </section>

  <section class="tl-moods" id="tl-moods">
    <div class="tl-moods-in">
      <div class="tl-moods-top"><h2 class="sm a">MOODS</h2><p class="sm b">Pick one, or put it in your own words</p><p class="sm c" aria-hidden="true">/04</p></div>
      <ul>${MOOD_LINES.map(([m, c]) => `<li data-tint="${c}"><span class="tl-mood">${m}</span></li>`).join('')}</ul>
      <div class="tl-shade"></div>
    </div>
  </section>

  <section class="tl-team" id="tl-sources">
    <div class="tl-team-in">
      <div class="tl-discs">${SOURCES.map((s, i) => `<div class="tl-disc" data-i="${i}"><div></div></div>`).join('')}</div>
      <div class="tl-team-text">
        <div class="tl-team-top"><p class="sm a" aria-hidden="true">/05</p><p class="sm b">TINT</p><h2 class="sm c">THE SOURCES</h2></div>
        <p class="tl-big tl-p md">Three things make one page. Spotify plays the song, LRCLIB times the words, and Tint picks what comes next and paints the room.</p>
      </div>
      <div class="tl-tag sm" aria-hidden="true"></div>
      <ul class="tl-sources">${SOURCES.map((s) => `<li><b>${s[0]}</b><span>${s[1]}</span><span>${s[2]} ${s[3]}</span><span>${s[4]}</span></li>`).join('')}</ul>
      <div class="tl-shade"></div>
    </div>
  </section>

  <footer class="tl-foot" id="tl-start">
    <div class="tl-foot-top"><p class="sm a" aria-hidden="true">/06</p><h2 class="sm b">START</h2><p class="sm c">TINT</p></div>
    <div class="tl-ask"><p class="tl-p md">Got a song in your head?<br>Let’s find its colour.</p></div>
    <div class="tl-go"><p class="tl-p md k" aria-hidden="true">T:</p><div class="md v">${link('Open Tint', 'href="/start" data-enter')}</div></div>
    <hr>
    <div class="tl-foot-nav">
      <div class="tl-logo">${MARK}</div>
      <nav class="sm n1" aria-label="On this page">${[
        ['Intro', 'intro'],
        ['The player', 'about'],
        ['Features', 'features'],
        ['Moods', 'moods'],
        ['Sources', 'sources'],
      ]
        .map(([l, h]) => link(l, `href="#tl-${h}" data-to="#tl-${h}"`))
        .join('')}</nav>
      <nav class="sm n2" aria-label="Elsewhere">${link('GitHub', 'href="https://github.com/srijai-k/tint" target="_blank" rel="noreferrer"')}${link('Spotify', 'href="https://open.spotify.com" target="_blank" rel="noreferrer"')}${link('LRCLIB', 'href="https://lrclib.net" target="_blank" rel="noreferrer"')}</nav>
    </div>
    <div class="tl-title foot" aria-hidden="true"><span>TINT PLAYER</span></div>
    <div class="tl-credits sm">
      <p class="a">Needs Spotify Premium to play</p>
      <p class="b">${link('Layout after Propagande.studio', 'href="https://propagande.studio" target="_blank" rel="noreferrer"')}</p>
      <p class="c">©Tint 2026</p>
      <button type="button" class="tl-link d" data-to="top">Back to top<span class="tl-tape" aria-hidden="true"><i></i></span></button>
    </div>
  </footer>
</div>
</div>
<a class="tl-open tl-link" href="/start" data-enter><span class="t">Open Tint</span><span class="tl-tape" aria-hidden="true"><i></i></span></a>
<div class="tl-show" role="dialog" aria-modal="true" aria-label="The reel" tabindex="-1" inert>
  <canvas width="1280" height="720"></canvas>
  <div class="tl-ctrl">
    <button type="button" class="back">Back to site</button>
    <div class="bar"><span class="now">00:00</span><div class="track" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="30" aria-valuenow="0"><i><b></b></i></div><span class="end">00:30</span></div>
    <button type="button" class="play" aria-label="Pause"><svg viewBox="0 0 14 16" fill="currentColor"><path class="pp" d="M1 0h4v16H1zM9 0h4v16H9z"/></svg></button>
  </div>
</div>`;
