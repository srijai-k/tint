// Tint's tiny helper server (Cloudflare Worker, free tier).
//
//   POST /describe        Reads a playlist description with a free model.
//                         Returns moods, genres, artists, the target sound
//                         (energy, happiness, tempo...) and real songs that
//                         fit. With the owner's Spotify it also gets a summary
//                         of how they listen and a numbered list of their
//                         songs, and picks from those too ("yours").
//   POST /romanize        Lyric lines in any script → the same words in
//                         English letters (free Gemini Flash, cached).
//   GET  /sound?ids=a,b  How songs sound (energy, valence, tempo...) from
//                         ReccoBeats, cached. Lets the web app reach it too.
//   GET  /artist-tracks?artists=a,b   Songs by these artists (Spotify artist
//                         ids) with how each sounds, from ReccoBeats.
//   GET  /song-mood?title=..&artists=..  Which of Tint's moods a song really
//                         is, looked up (free Gemini Flash with Google Search,
//                         then Cloudflare's model), cached for a month. Only
//                         the song's title and artists are sent.

const MOODS = ['chill', 'happy', 'focus', 'energy', 'mellow', 'party', 'latenight'];

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors, ...extra } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    try {
      if (url.pathname === '/describe' && request.method === 'POST') return await describe(request, env, ctx);
      if (url.pathname === '/romanize' && request.method === 'POST') return await romanize(request, env, ctx);
      if (url.pathname === '/sound') return await sound(url, ctx);
      if (url.pathname === '/gemini-models') return await geminiModels(env);
      if (url.pathname === '/artist-tracks') return await artistTracks(url, ctx);
      if (url.pathname === '/sync' && request.method === 'POST') return await sync(request, env, ctx);
      if (url.pathname === '/song-mood') return await songMood(url, env, ctx);
      if (url.pathname === '/song-moods' && request.method === 'POST') return await songMoods(request, env, ctx);
      if (url.pathname === '/') return json({ ok: true, ai: !!env.AI, model: env.MODEL, gemini: !!env.GEMINI_API_KEY });
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: String(e?.message ?? e) }, 500);
    }
  },
};

// ---------- AI: read a description ----------

const BACKUP = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const SYSTEM = `You are an expert music curator helping a playlist app. You turn a short description into search hints.
Reply with ONLY one JSON object, no other text, with exactly these keys:
"moods": 1-3 of ${JSON.stringify(MOODS)} that fit best,
"genres": up to 4 genres, lowercase, as commonly named ("dream pop", "bollywood", "hip hop"),
"artists": up to 6 real artists whose music fits; always include artists the person names,
"decade": null, or {"from": year, "to": year} if a time period is asked for,
"language": null, unless the description itself asks for a language ("hindi songs", "k-pop"),
"sound": the target sound, each a number from 0 to 1 except tempo:
  {"energy": 0-1, "valence": 0-1 (musical happiness), "danceability": 0-1, "acousticness": 0-1, "instrumentalness": 0-1 (1 = no vocals), "tempo": [min BPM, max BPM]},
"songs": 20 real, existing songs for this playlist, as [{"title": "...", "artist": "..."}].
  Curate like the best DJ or playlist editor: every single song must fit the vibe perfectly, so that anyone listening would agree it belongs.
  Think about what the moment feels like (a late night drive: moving, moody, glowing city lights; a rainy sunday: soft, warm, slow) and choose songs that sound like that moment.
  Prefer songs that capture the vibe over famous songs that only roughly fit. Mix languages and eras when they fit.
  What matters most: every song must match the mood and feeling, in how it sounds (tempo, energy, happy or sad), not just its genre.
  No party bangers in a sad playlist, no ballads in a workout playlist. Repeating an artist is fine (up to 3 songs) when their songs fit best.
  Never invent songs; only list songs you are sure exist, with the artist who actually released them.`;

const PERSONAL = `
This app is one person's own music player, and you know how they listen (below). Make every choice for THIS person:
- Read their summary: favourite artists, what is on repeat, what they play at this time of day and day of the week, their playlists (the names say what each is for), recent likes and the songs they said no to.
- Also return "yours": up to 25 numbers from THEIR SONGS list, best first, of their own songs that fit this request perfectly. Use what you know about each song (sound, language, era, how it is used). Prefer what they play at this time of day and what is on repeat when it fits; include older favourites that fit too. Never include a song that does not fit the request.
- "songs" are NEW songs for them: real songs not in their list, that someone with exactly their taste (their languages, scenes, eras and artists) would love for this request. Lean on the artists and scenes in their summary and playlists, plus close neighbours they probably have not heard. Avoid anything like the songs they said no to.
- If the request is vague ("something good", only a mood), let the time of day and what they usually play now decide.
Also include the key "yours": [numbers] in the JSON.`;

async function describe(request, env, ctx) {
  if (!env.AI) return json({ error: 'AI binding missing' }, 500);
  const body = await request.json().catch(() => ({}));
  const text = String(body.text ?? '').slice(0, 300).trim();
  const picked = (Array.isArray(body.moods) ? body.moods : []).filter((m) => MOODS.includes(m));
  // Artists the listener typed that they love (never read from Spotify).
  const taste = String(body.taste ?? '').slice(0, 200).trim();
  if (!text && !picked.length) return json({ error: 'nothing to describe' }, 400);
  // How the owner listens, and their songs, numbered (only from their own app).
  const listener = String(body.listener ?? '').slice(0, 9000).trim();
  const library = String(body.library ?? '').slice(0, 24000).trim();
  const personal = !!(listener || library);
  // Songs they said did not fit this request while it played.
  const avoid = (Array.isArray(body.avoid) ? body.avoid : []).map((x) => String(x).slice(0, 120)).slice(0, 20);
  const system = SYSTEM + (personal ? PERSONAL : '');

  // Gemini first when a key is set (it knows music best, and can check songs
  // with Google Search), then Cloudflare's free models. ?model= lets the
  // developer compare.
  const asked = new URL(request.url).searchParams.get('model');
  const q = new URL(request.url).searchParams;
  // Speed first: no Google Search (the app checks every song on Spotify
  // anyway) and little thinking. ?search=1 / ?think= are for comparing.
  const opt = { search: q.get('search') === '1' ? undefined : false, think: q.get('think') || 'fast' };
  const okAsked = asked && ((asked.startsWith('gemini:') && freeGemini(asked.slice(7))) || asked.startsWith('@cf/')) ? asked : null;
  // Best first; when one is busy (it happens on the free tier) the next is tried.
  const geminis = env.GEMINI_API_KEY
    ? (env.GEMINI_MODELS || 'gemini-2.5-flash,gemini-3.5-flash-lite,gemini-flash-latest')
        .split(',')
        .map((m) => m.trim())
        .filter(freeGemini)
        .map((m) => `gemini:${m}`)
    : [];
  // Cloudflare's fast model before its thinking one, which is slow.
  const order = [okAsked, ...geminis, BACKUP, env.MODEL || '@cf/openai/gpt-oss-120b'].filter((x, i, a) => x && a.indexOf(x) === i);
  const model = order[0];

  // Same request, same answer, for a day: saves the free AI allowance.
  // A personal request depends on the time of day and the latest plays: it
  // is only cached briefly, keyed by a fingerprint of the listener.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(listener + '\n' + library));
  const who = personal
    ? [...new Uint8Array(digest)]
        .slice(0, 8)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    : '';
  const cacheKey = new Request(
    `https://tint.cache/describe/v13/${model}${q.get('search') ?? ''}${q.get('think') ?? ''}?${encodeURIComponent(text.toLowerCase() + '|' + picked.join(',') + '|' + taste.toLowerCase() + '|' + who + '|' + avoid.join(';').toLowerCase())}`,
  );
  const cached = await caches.default.match(cacheKey);
  if (cached) return new Response(cached.body, { headers: { 'Content-Type': 'application/json', ...cors } });

  const ask = [
    picked.length ? `Moods chosen: ${picked.join(', ')}.` : '',
    text ? `Description: ${text}` : 'No description, only the moods.',
    taste
      ? `Some artists the listener likes (a hint about their taste, not a rule): ${taste}. The app adds songs by these artists itself, so do NOT list songs by them. The vibe comes first: pick songs by other artists, from any language, country or era, that fit it perfectly, leaning towards what someone with this taste would enjoy.`
      : '',
    avoid.length
      ? `\nWhile this played, they said these songs do NOT fit what they asked for. Leave them out, and anything that sounds like them (same energy, style or language mismatch); read what they have in common and steer away from it:\n${avoid.join('\n')}`
      : '',
    listener ? `\nHOW THEY LISTEN:\n${listener}` : '',
    library ? `\nTHEIR SONGS (number. title — artist):\n${library}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  // Cloudflare's models are slow to read a long history: they get the start of it.
  const short = ask
    .replace(listener, listener.slice(0, 2500))
    .replace(library, library.split('\n').slice(0, 150).join('\n'));
  const run = (m) =>
    m.startsWith('gemini:') ? askGemini(env, m.slice(7), ask, system, opt) : env.AI.run(m, {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: short },
      ],
      // Thinking models (gpt-oss) need room to think before they answer.
      max_tokens: m.includes('gpt-oss') ? 7000 : 2200,
      ...(m.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
      temperature: 0.4,
    });
  // A race, not a queue: the fastest model starts, and if it has not
  // answered in a few seconds the next one starts too; the first good answer
  // wins. Free models are often busy, and waiting on each in turn took a minute.
  // Gemini's limits are mostly per minute and a refusal is instant, so it is
  // always tried. Cloudflare's model is rested once its daily allowance is gone.
  const problems = [];
  const live = [];
  for (const m of order) if (!(await caches.default.match(spent(m)))) live.push(m);
  if (!live.length) live.push(order[order.length - 1]);
  const { raw, parsed, used } = await new Promise((resolve) => {
    let done = false;
    let left = live.length;
    let last = { raw: '', parsed: null, used: '' };
    const timers = [];
    const finish = (r) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      resolve(r);
    };
    const start = (m) => {
      if (done) return;
      run(m)
        .then((out) => {
          const raw = textOf(out);
          const parsed = clean(extractJson(raw));
          if (parsed && parsed.songs.length >= 8) return finish({ raw, parsed, used: m });
          if (parsed && !last.parsed) last = { raw, parsed, used: m };
          problems.push(`${m}: weak answer`);
        })
        .catch((e) => {
          const msg = String(e?.message ?? e);
          problems.push(`${m}: ${msg.slice(0, 160)}`);
          // Busy (503) or slow often clears in a moment: one more go.
          if (/ 503|timed out/.test(msg) && !retried.has(m)) {
            retried.add(m);
            left++;
            timers.push(setTimeout(() => start(m), 600));
          }
          // Cloudflare's free daily allowance used up: rest it for an hour.
          if (/4006|daily free allocation|neurons/i.test(msg)) ctx.waitUntil(caches.default.put(spent(m), new Response('1', { headers: { 'Cache-Control': 'max-age=3600' } })));
          // A failure starts the next model at once instead of waiting.
          const next = live.find((x, i) => i > 0 && !started.has(x));
          if (next) launch(next);
        })
        .finally(() => {
          if (--left === 0) finish(last);
        });
    };
    const started = new Set();
    const retried = new Set();
    const launch = (m) => {
      if (started.has(m)) return;
      started.add(m);
      start(m);
    };
    live.forEach((m, i) => (i === 0 ? launch(m) : timers.push(setTimeout(() => launch(m), i * 5000))));
    // Cloudflare's fast model always starts after 2 s, so new songs arrive
    // within about 15 s even when every free Gemini model is busy.
    if (live.includes(BACKUP)) timers.push(setTimeout(() => launch(BACKUP), 2000));
    // Never longer than this: answer with what there is.
    timers.push(setTimeout(() => finish(last), 25000));
  });
  if (!parsed) return json({ error: 'could not read the AI answer', raw: raw.slice(0, 300), problems }, 502);

  if (personal) {
    const o = extractJson(raw) ?? {};
    parsed.yours = (Array.isArray(o.yours) ? o.yours : [])
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 40);
  }
  const res = json({ ...parsed, model: used, ...(problems.length ? { problems } : {}) }, 200, {
    'Cache-Control': `max-age=${personal ? 1800 : 86400}`,
  });
  // Only remember good answers, so a bad one is retried next time.
  if (parsed.songs.length >= 8) ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
  return res;
}

function extractJson(s) {
  if (s && typeof s === 'object') return s;
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    return null;
  }
}

const unit = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(1, Number(x))) : null);

// Keep only what the app expects, in the shapes it expects.
function clean(o) {
  if (!o || typeof o !== 'object') return null;
  const words = (x, n) =>
    (Array.isArray(x) ? x : [])
      .map((w) => String(w).toLowerCase().trim())
      .filter((w) => w && w.length < 40)
      .slice(0, n);
  const decade =
    o.decade && Number(o.decade.from) > 1900 && Number(o.decade.to) >= Number(o.decade.from)
      ? { from: Math.round(o.decade.from), to: Math.round(o.decade.to) }
      : null;
  const s = o.sound && typeof o.sound === 'object' ? o.sound : {};
  const tempo = Array.isArray(s.tempo) && s.tempo.length === 2 ? s.tempo.map(Number) : null;
  return {
    moods: words(o.moods, 3).filter((m) => MOODS.includes(m)),
    genres: words(o.genres, 4),
    artists: (Array.isArray(o.artists) ? o.artists : []).map((a) => String(a).trim()).filter(Boolean).slice(0, 6),
    decade,
    language: o.language ? String(o.language).toLowerCase().slice(0, 20) : null,
    sound: {
      energy: unit(s.energy),
      valence: unit(s.valence),
      danceability: unit(s.danceability),
      acousticness: unit(s.acousticness),
      instrumentalness: unit(s.instrumentalness),
      tempo: tempo && tempo[0] > 30 && tempo[1] >= tempo[0] && tempo[1] < 260 ? tempo : null,
    },
    songs: (Array.isArray(o.songs) ? o.songs : [])
      .map((x) => ({ title: String(x?.title ?? '').trim(), artist: String(x?.artist ?? '').trim() }))
      .filter((x) => x.title && x.artist)
      // No repeats, and no "(Acoustic)"-style versions the model tends to invent.
      .filter((x) => !/\((acoustic|unplugged|reprise|lofi|remix)[^)]*\)/i.test(x.title))
      .filter((x, i, a) => a.findIndex((y) => y.title.toLowerCase() === x.title.toLowerCase()) === i)
      .slice(0, 30),
  };
}

// ---------- Sound data (ReccoBeats) ----------

async function sound(url, ctx) {
  const ids = (url.searchParams.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[A-Za-z0-9]{22}$/.test(s))
    .slice(0, 40);
  if (!ids.length) return json({ error: 'no ids' }, 400);
  const target = `https://api.reccobeats.com/v1/audio-features?ids=${ids.join(',')}`;
  const key = new Request(target);
  const hit = await caches.default.match(key);
  if (hit) return new Response(hit.body, { headers: { 'Content-Type': 'application/json', ...cors } });
  const upstream = await fetch(target, { headers: { Accept: 'application/json', 'User-Agent': 'Tint/0.1' } });
  const text = await upstream.text();
  const res = new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json', ...cors, ...(upstream.ok ? { 'Cache-Control': 'max-age=2592000' } : {}) },
  });
  if (upstream.ok) ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}

// ---------- An artist's songs, with their sound ----------

const RB = 'https://api.reccobeats.com/v1';
const rb = async (path) => {
  const r = await fetch(RB + path, { headers: { Accept: 'application/json', 'User-Agent': 'Tint/0.1' }, cf: { cacheTtl: 604800 } });
  if (!r.ok) throw new Error(`reccobeats ${r.status}`);
  return r.json();
};
const sid = (href) => /\/(?:track|artist)\/([A-Za-z0-9]{22})/.exec(href ?? '')?.[1];

async function artistTracks(url, ctx) {
  const ids = (url.searchParams.get('artists') ?? '').split(',').filter((x) => /^[A-Za-z0-9]{22}$/.test(x)).slice(0, 12);
  if (!ids.length) return json({ error: 'no artists' }, 400);
  const per = Math.min(100, Math.max(10, Number(url.searchParams.get('per')) || 60));
  const key = new Request(`https://tint.cache/artist-tracks/v1?${ids.join(',')}&${per}`);
  const hit = await caches.default.match(key);
  if (hit) return new Response(hit.body, { headers: { 'Content-Type': 'application/json', ...cors } });

  const artists = (await rb(`/artist?ids=${ids.join(',')}`)).content ?? [];
  const songs = new Map();
  await Promise.all(
    artists.map(async (a) => {
      const pages = Math.ceil(per / 50);
      for (let page = 0; page < pages; page++) {
        const r = await rb(`/artist/${a.id}/track?size=50&page=${page}`).catch(() => null);
        for (const t of r?.content ?? []) {
          const id = sid(t.href);
          if (!id || songs.has(id)) continue;
          songs.set(id, {
            id,
            name: t.trackTitle,
            artists: (t.artists ?? []).map((x) => ({ id: sid(x.href) ?? '', name: x.name })),
            durationMs: t.durationMs,
            by: sid(a.href),
          });
        }
        if ((r?.content ?? []).length < 50) break;
      }
    }),
  );
  const list = [...songs.values()];
  for (let i = 0; i < list.length; i += 40) {
    const batch = list.slice(i, i + 40);
    const f = await rb(`/audio-features?ids=${batch.map((t) => t.id).join(',')}`).catch(() => null);
    for (const x of f?.content ?? []) {
      const t = songs.get(sid(x.href));
      if (t) t.sound = x;
    }
  }
  const res = json({ tracks: list.filter((t) => t.sound) }, 200, { 'Cache-Control': 'max-age=604800' });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}

// Models answer in different shapes; find the text.
function textOf(out) {
  if (typeof out === 'string') return out;
  if (typeof out?.response === 'string') return out.response;
  if (out?.response && typeof out.response === 'object') return JSON.stringify(out.response);
  const c = out?.choices?.[0]?.message?.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(out?.output)) {
    const parts = [];
    for (const o of out.output) for (const k of o?.content ?? []) if (typeof k?.text === 'string') parts.push(k.text);
    if (parts.length) return parts.join('');
  }
  return JSON.stringify(out ?? '');
}

// ---------- Lyrics in English letters ----------
//
// POST /romanize {lines: [...]} → {lines: [...]}. Rewrites lyric lines from
// any script (Tamil, Hindi, Korean...) in English letters, the way fans type
// them ("Patta kathi thappa matta"). Not a translation: the words stay the
// same. Only the lyric lines are sent; answers are cached for a month.

const ROMANIZE = `You write song lyrics in English (Latin) letters, the way fans casually type them online.
For example Tamil "பட்டா கத்தி தப்பா மட்டா" becomes "Patta kathi thappa matta", Hindi "तुम ही हो" becomes "Tum hi ho", Korean "사랑해" becomes "saranghae".
Rules: do NOT translate the meaning; keep the same words, only change the letters. Use simple everyday spelling with no accents or special marks
(th, dh, zh, aa, ee, oo where people normally use them). Capitalise the first letter of each line. Lines already in English letters stay exactly as they are.
Reply with ONLY a JSON object {"lines": [...]} with exactly one output line for every input line, in the same order.`;

async function romanize(request, env, ctx) {
  const body = await request.json().catch(() => ({}));
  const lines = (Array.isArray(body.lines) ? body.lines : []).slice(0, 160).map((l) => String(l ?? '').slice(0, 240));
  if (!lines.length) return json({ error: 'no lines' }, 400);

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines.join('\n')));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const cacheKey = new Request(`https://tint.cache/romanize/v1/${hash}`);
  const cached = await caches.default.match(cacheKey);
  if (cached) return new Response(cached.body, { headers: { 'Content-Type': 'application/json', ...cors } });

  const ask = JSON.stringify({ lines });
  const geminis = env.GEMINI_API_KEY
    ? (env.ROMANIZE_MODELS || 'gemini-2.5-flash,gemini-3.5-flash').split(',').map((m) => m.trim()).filter(freeGemini)
    : [];
  const order = [...geminis.map((m) => `gemini:${m}`), BACKUP];
  const problems = [];
  for (const m of order) {
    try {
      const raw = m.startsWith('gemini:')
        ? await geminiPlain(env, m.slice(7), ROMANIZE, ask)
        : textOf(
            await env.AI.run(m, {
              messages: [
                { role: 'system', content: ROMANIZE },
                { role: 'user', content: ask },
              ],
              max_tokens: 6000,
              temperature: 0.1,
            }),
          );
      const out = extractJson(raw)?.lines;
      if (!Array.isArray(out) || out.length < lines.length * 0.9) throw new Error(`got ${out?.length ?? 0} of ${lines.length} lines`);
      // Keep the count exact: any missing line falls back to the original.
      const fixed = lines.map((l, i) => (typeof out[i] === 'string' && out[i].trim() ? out[i] : l));
      const res = json({ lines: fixed, model: m }, 200, { 'Cache-Control': 'max-age=2592000' });
      ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
      return res;
    } catch (e) {
      problems.push(`${m}: ${String(e?.message ?? e).slice(0, 160)}`);
    }
  }
  return json({ error: 'could not romanize', problems }, 502);
}

// A plain Gemini call: no search, little thinking, JSON out.
async function geminiPlain(env, model, system, ask) {
  const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: ask }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8000,
        responseMimeType: 'application/json',
        ...(model.startsWith('gemini-2') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    }),
  });
  const data = await r.json().catch(() => null);
  if (timer) clearTimeout(timer);
  if (!r.ok) throw new Error(`gemini ${r.status}: ${JSON.stringify(data?.error?.message ?? data).slice(0, 200)}`);
  return (data?.candidates?.[0]?.content?.parts ?? []).map((p) => (p.thought ? '' : (p.text ?? ''))).join('');
}

// ---------- Gemini (Google AI Studio key, stored as a Worker secret) ----------

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

// Only Flash models: they have a free tier. Pro models are never used, so
// nothing can ever be charged. (The key's project has no billing, so going
// over the free limit just fails and Tint falls back to Cloudflare's model.)
const spent = (m) => new Request(`https://tint.cache/spent3/${encodeURIComponent(m)}`);
const freeGemini = (m) => /^gemini-[a-z0-9.\-]*flash[a-z0-9.\-]*$/.test(m) && !/(image|tts|live|audio)/.test(m);

async function askGemini(env, model, ask, system = SYSTEM, opt = {}) {
  // The Google Search check has its own (smaller) free allowance; if it is
  // used up, ask again without it.
  if (opt.search === false) return geminiOnce(env, model, ask, false, system, opt);
  try {
    return await geminiOnce(env, model, ask, true, system, opt);
  } catch (e) {
    if (!String(e?.message).includes('429')) throw e;
    return geminiOnce(env, model, ask, false, system, opt);
  }
}

async function geminiOnce(env, model, ask, search, system = SYSTEM, opt = {}) {
  const stop = new AbortController();
  const timer = opt.think ? setTimeout(() => stop.abort(new Error('gemini timed out')), 12000) : null;
  const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
    signal: stop.signal,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text:
              system +
              (search
                ? ' Use Google Search to make sure every song really exists and is credited to the right artist (the main credited artist or composer as listed on streaming services).'
                : ' Only list songs you are certain exist, credited to the right artist.'),
          },
        ],
      },
      contents: [{ role: 'user', parts: [{ text: ask }] }],
      ...(search ? { tools: [{ google_search: {} }] } : {}),
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 8000,
        // Full thinking on newer models: noticeably better picks. 2.5 is only a backup.
        ...(model.startsWith('gemini-2')
          ? { thinkingConfig: { thinkingBudget: opt.think ? 0 : 1024 } }
          : opt.think
            ? { thinkingConfig: { thinkingLevel: opt.think === 'fast' ? (/lite|latest/.test(model) ? 'minimal' : 'low') : opt.think } }
            : {}),
      },
    }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`gemini ${r.status}: ${JSON.stringify(data?.error?.message ?? data).slice(0, 200)}`);
  return (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p) => (p.thought ? '' : (p.text ?? '')))
    .join('');
}

// Which Gemini models this key can use (names only; the key never leaves).
async function geminiModels(env) {
  if (!env.GEMINI_API_KEY) return json({ error: 'no key' }, 400);
  const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': env.GEMINI_API_KEY } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: data?.error?.message ?? r.status }, r.status);
  return json(
    (data.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m) => m.name.replace('models/', '')),
  );
}

// ---------- One song's mood, looked up ----------

const SONG_MOOD = `You label songs for a mood-based music app. Find out what the given song actually sounds and feels like:
its tempo, energy, instruments, how it is used (dance number, hype track, love ballad, sad song, study music...), and what listeners say about it.
Then pick the ONE mood that fits it best from this list:
"chill" (calm, laid back, easy), "happy" (bright, upbeat, feel-good), "focus" (steady, unobtrusive, good for working),
"energy" (fast, loud, pumped-up, workout or hype), "mellow" (slow, soft, emotional, sad or tender),
"party" (danceable, celebratory, made for a crowd), "latenight" (moody, dark, smooth, after-hours).
A mass hero song, kuthu or dance number from a film is "party" or "energy", never "chill".
Reply with ONLY a JSON object: {"mood": one of the ids above, "why": one short sentence a listener would understand, no more than 14 words}.`;

async function songMood(url, env, ctx) {
  const title = (url.searchParams.get('title') ?? '').trim().slice(0, 160);
  const artists = (url.searchParams.get('artists') ?? '').trim().slice(0, 200);
  if (!title) return json({ error: 'no title' }, 400);
  const cacheKey = songKey(title, artists);
  const cached = await caches.default.match(cacheKey);
  if (cached) return new Response(cached.body, { headers: { 'Content-Type': 'application/json', ...cors } });

  const ask = `Song: "${title}" by ${artists || 'unknown artist'}`;
  const geminis = env.GEMINI_API_KEY
    ? (env.SONG_MOOD_MODELS || 'gemini-2.5-flash,gemini-3.5-flash').split(',').map((m) => m.trim()).filter(freeGemini)
    : [];
  const problems = [];
  const tries = [
    ...geminis.flatMap((m) => [
      ['gemini+search:' + m, () => geminiSearched(env, m, SONG_MOOD, ask)],
      ['gemini:' + m, () => geminiPlain(env, m, SONG_MOOD, ask)],
    ]),
    [
      BACKUP,
      async () =>
        textOf(
          await env.AI.run(BACKUP, {
            messages: [
              { role: 'system', content: SONG_MOOD },
              { role: 'user', content: ask },
            ],
            max_tokens: 300,
            temperature: 0.1,
          }),
        ),
    ],
  ];
  for (const [name, run] of tries) {
    try {
      const out = extractJson(await run());
      const mood = String(out?.mood ?? '').toLowerCase().replace(/[^a-z]/g, '');
      if (!MOODS.includes(mood)) throw new Error(`bad mood ${out?.mood}`);
      const res = json({ mood, why: String(out?.why ?? '').slice(0, 140), model: name }, 200, { 'Cache-Control': 'max-age=2592000' });
      ctx.waitUntil(caches.default.put(cacheKey, res.clone()));
      return res;
    } catch (e) {
      problems.push(`${name}: ${String(e?.message ?? e).slice(0, 160)}`);
    }
  }
  return json({ error: 'could not look it up', problems }, 502);
}

// Many songs at once (for recaps): up to 25 per call, each answer cached
// like a single lookup, so only songs never seen before reach the model.
const SONG_MOODS = `You label songs for a mood-based music app. For EACH numbered song, decide what it actually sounds and feels like
(tempo, energy, instruments, how it is used: dance number, hype track, love ballad, sad song, study music...) and pick the ONE mood that fits best:
"chill" (calm, laid back), "happy" (bright, upbeat, feel-good), "focus" (steady, unobtrusive, for working),
"energy" (fast, loud, pumped-up, workout or hype), "mellow" (slow, soft, emotional, sad or tender),
"party" (danceable, celebratory, for a crowd), "latenight" (moody, dark, smooth, after-hours).
A mass hero song, kuthu or dance number from a film is "party" or "energy", never "chill".
Reply with ONLY a JSON object {"moods": [{"n": number, "mood": id, "why": "under 14 words"}]} with one entry for every song.`;

const songKey = (title, artists) =>
  new Request(`https://tint.cache/song-mood/v2?${encodeURIComponent((title + '|' + artists).toLowerCase())}`);

async function songMoods(request, env, ctx) {
  const body = await request.json().catch(() => ({}));
  const songs = (Array.isArray(body.songs) ? body.songs : [])
    .slice(0, 25)
    .map((x) => ({ title: String(x?.title ?? '').trim().slice(0, 160), artists: String(x?.artists ?? '').trim().slice(0, 200) }));
  const out = new Array(songs.length).fill(null);
  const missing = [];
  await Promise.all(
    songs.map(async (s, i) => {
      if (!s.title) return;
      const hit = await caches.default.match(songKey(s.title, s.artists));
      if (hit) out[i] = await hit.json().catch(() => null);
      else missing.push(i);
    }),
  );
  if (missing.length) {
    const ask = missing.map((i, k) => `${k + 1}. "${songs[i].title}" by ${songs[i].artists || 'unknown artist'}`).join('\n');
    const geminis = env.GEMINI_API_KEY
      ? (env.SONG_MOOD_MODELS || 'gemini-2.5-flash,gemini-3.5-flash').split(',').map((m) => m.trim()).filter(freeGemini)
      : [];
    const tries = [
      // Searching first: the model knows regional film songs far better once it looks them up.
      ...geminis.flatMap((m) => [() => geminiSearched(env, m, SONG_MOODS, ask), () => geminiPlain(env, m, SONG_MOODS, ask)]),
      async () =>
        textOf(
          await env.AI.run(BACKUP, {
            messages: [
              { role: 'system', content: SONG_MOODS },
              { role: 'user', content: ask },
            ],
            max_tokens: 2500,
            temperature: 0.1,
          }),
        ),
    ];
    for (const run of tries) {
      try {
        const list = extractJson(await run())?.moods;
        if (!Array.isArray(list)) throw new Error('no list');
        for (const x of list) {
          const i = missing[Number(x?.n) - 1];
          const mood = String(x?.mood ?? '').toLowerCase().replace(/[^a-z]/g, '');
          if (i === undefined || !MOODS.includes(mood)) continue;
          out[i] = { mood, why: String(x?.why ?? '').slice(0, 140) };
          const res = json(out[i], 200, { 'Cache-Control': 'max-age=2592000' });
          ctx.waitUntil(caches.default.put(songKey(songs[i].title, songs[i].artists), res));
        }
        break;
      } catch (e) {
        console.log(`song-moods: ${String(e?.message ?? e).slice(0, 160)}`);
      }
    }
  }
  return json({ moods: out });
}

// Gemini with Google Search: for facts about a real song. JSON mode cannot be
// combined with search, so the JSON is read out of the text.
async function geminiSearched(env, model, system, ask) {
  const r = await fetch(`${GEMINI}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: ask }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 2000,
        ...(model.startsWith('gemini-2') ? { thinkingConfig: { thinkingBudget: 512 } } : {}),
      },
    }),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`gemini ${r.status}: ${JSON.stringify(data?.error?.message ?? data).slice(0, 200)}`);
  return (data?.candidates?.[0]?.content?.parts ?? []).map((p) => (p.thought ? '' : (p.text ?? ''))).join('');
}

// ---------- Sync: one listener's data, the same on every device ----------
// The app sends its Spotify sign-in; Spotify says whose it is, and that
// account's data is kept in Cloudflare KV (free). Each device sends what is
// new on it and gets back what other devices added.

const MAX_PLAYS = 20000;

async function whoIs(request, ctx) {
  const auth = request.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(auth));
  const key = new Request(`https://tint.cache/who/${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`);
  const hit = await caches.default.match(key);
  if (hit) return (await hit.json()).id;
  const r = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: auth } });
  if (!r.ok) return null;
  const me = await r.json();
  if (!me?.id) return null;
  ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify({ id: me.id }), { headers: { 'Cache-Control': 'max-age=1800' } })));
  return me.id;
}

const newer = (a, b) => (!a ? b : !b ? a : (b.at ?? 0) > (a.at ?? 0) ? b : a);

async function sync(request, env, ctx) {
  if (!env.TINT_SYNC) return json({ error: 'sync store missing' }, 500);
  const id = await whoIs(request, ctx);
  if (!id) return json({ error: 'not signed in to Spotify' }, 401);
  const body = await request.json().catch(() => ({}));
  const key = `user:${id}`;
  const doc = (await env.TINT_SYNC.get(key, 'json')) ?? { plays: [], ratings: {}, offVibe: [], moods: {}, settings: null };
  const now = Date.now();
  let changed = false;

  // Plays: added once each (song + time), marked with when the server got them.
  const seen = new Set(doc.plays.map((x) => `${x.id}@${x.at}`));
  for (const x of Array.isArray(body.plays) ? body.plays.slice(0, 5000) : []) {
    if (!x?.id || !Number.isFinite(x.at) || seen.has(`${x.id}@${x.at}`)) continue;
    seen.add(`${x.id}@${x.at}`);
    doc.plays.push({ ...x, s: now });
    changed = true;
  }
  if (changed) doc.plays = doc.plays.sort((a, b) => b.at - a.at).slice(0, MAX_PLAYS);

  // Likes and dislikes: the latest change to each song wins.
  for (const [song, r] of Object.entries(body.ratings ?? {})) {
    const won = newer(doc.ratings[song], r);
    if (won !== doc.ratings[song]) {
      doc.ratings[song] = won;
      changed = true;
    }
  }
  // "Not this vibe" songs, newest first.
  if (Array.isArray(body.offVibe) && body.offVibe.length) {
    const all = [...body.offVibe, ...doc.offVibe].sort((a, b) => b.at - a.at);
    const merged = all.filter((x, i) => all.findIndex((y) => y.id === x.id) === i).slice(0, 60);
    if (JSON.stringify(merged) !== JSON.stringify(doc.offVibe)) {
      doc.offVibe = merged;
      changed = true;
    }
  }
  // Song moods: any device's lookups count for all.
  for (const [song, m] of Object.entries(body.moods ?? {})) {
    if (!doc.moods[song] && m?.mood) {
      doc.moods[song] = { mood: m.mood, why: String(m.why ?? '').slice(0, 140), s: now };
      changed = true;
    }
  }
  // Settings and photo: the most recently changed device wins.
  if (body.settings?.at && (!doc.settings || body.settings.at > doc.settings.at)) {
    doc.settings = body.settings;
    changed = true;
  }

  if (changed) await env.TINT_SYNC.put(key, JSON.stringify(doc));
  const since = Number(body.since) || 0;
  return json({
    now,
    plays: doc.plays.filter((x) => (x.s ?? 0) > since),
    ratings: doc.ratings,
    offVibe: doc.offVibe,
    moods: since ? Object.fromEntries(Object.entries(doc.moods).filter(([, m]) => (m.s ?? now) > since)) : doc.moods,
    settings: doc.settings,
  });
}
