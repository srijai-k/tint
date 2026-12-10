import type { Profile } from './taste';
import { MoodId } from './theme';

// Reads a short description like "rainy sunday, old bollywood, coffee" with
// plain word lists (no AI) and turns it into things the mix builder can use:
// moods, genres, decades, artists you already play, and words to search for.

export type Reading = {
  moods: MoodId[];
  genres: string[];
  years: { from: number; to: number } | null;
  artistIds: string[];
  artistNames: string[];
  terms: string[]; // leftover words worth searching song titles for
  keywords: string[]; // every meaningful word typed, for matching song tags
  heard: string[]; // what we understood, shown back to the person
};

// Words that point at a feeling.
const MOOD_WORDS: Record<MoodId, string[]> = {
  chill: [
    'chill',
    'calm',
    'relax',
    'relaxing',
    'cozy',
    'cosy',
    'rain',
    'rainy',
    'coffee',
    'sunday',
    'lazy',
    'soft',
    'slow',
    'easy',
    'breeze',
    'tea',
    'chai',
    'morning',
    'peaceful',
    'unwind',
  ],
  happy: [
    'happy',
    'sunny',
    'sunshine',
    'summer',
    'beach',
    'roadtrip',
    'road',
    'trip',
    'good',
    'bright',
    'cheerful',
    'smile',
    'fun',
    'upbeat',
    'feel-good',
    'holiday',
    'vacation',
    'spring',
  ],
  focus: [
    'focus',
    'study',
    'studying',
    'work',
    'working',
    'code',
    'coding',
    'reading',
    'read',
    'concentrate',
    'exam',
    'exams',
    'homework',
    'deep',
    'productive',
    'writing',
  ],
  energy: [
    'gym',
    'workout',
    'run',
    'running',
    'lift',
    'lifting',
    'hype',
    'pump',
    'energy',
    'fast',
    'loud',
    'cardio',
    'sprint',
    'fight',
    'angry',
    'power',
    'intense',
    'cycling',
  ],
  mellow: [
    'sad',
    'heartbreak',
    'heartbroken',
    'cry',
    'crying',
    'lonely',
    'alone',
    'miss',
    'missing',
    'breakup',
    'blue',
    'down',
    'nostalgic',
    'nostalgia',
    'rainy-day',
    'grief',
    'melancholy',
    'hurt',
    'tears',
  ],
  party: [
    'party',
    'dance',
    'dancing',
    'club',
    'friends',
    'pregame',
    'wedding',
    'celebrate',
    'celebration',
    'birthday',
    'banger',
    'bangers',
    'festival',
    'shaadi',
    'sangeet',
  ],
  latenight: [
    'night',
    'late',
    'midnight',
    '2am',
    '3am',
    '4am',
    'drive',
    'driving',
    'city',
    'neon',
    'dark',
    'moody',
    'insomnia',
    'sleepless',
    'stars',
    'empty',
  ],
};

// Genres people actually type, with the Spotify genre names they mean.
const GENRES: [string[], string][] = [
  [['lofi', 'lo-fi', 'lo fi'], 'lo-fi'],
  [['hip hop', 'hiphop', 'hip-hop'], 'hip hop'],
  [['rap'], 'rap'],
  [['r&b', 'rnb', 'r and b'], 'r&b'],
  [['k-pop', 'kpop', 'k pop'], 'k-pop'],
  [['bollywood', 'hindi'], 'bollywood'],
  [['punjabi', 'bhangra'], 'punjabi'],
  [['tamil', 'kollywood'], 'tamil'],
  [['telugu', 'tollywood'], 'telugu'],
  [['ghazal', 'ghazals'], 'ghazal'],
  [['sufi', 'qawwali'], 'sufi'],
  [['classical'], 'classical'],
  [['jazz', 'jazzy'], 'jazz'],
  [['blues'], 'blues'],
  [['rock'], 'rock'],
  [['metal'], 'metal'],
  [['punk'], 'punk'],
  [['indie'], 'indie'],
  [['pop'], 'pop'],
  [['edm', 'electronic', 'electronica'], 'edm'],
  [['house'], 'house'],
  [['techno'], 'techno'],
  [['trance'], 'trance'],
  [['drum and bass', 'dnb', 'drum & bass'], 'drum and bass'],
  [['dubstep'], 'dubstep'],
  [['trap'], 'trap'],
  [['phonk'], 'phonk'],
  [['country'], 'country'],
  [['folk'], 'folk'],
  [['acoustic', 'unplugged'], 'acoustic'],
  [['piano'], 'piano'],
  [['ambient'], 'ambient'],
  [['soul'], 'soul'],
  [['funk', 'funky'], 'funk'],
  [['disco'], 'disco'],
  [['reggae'], 'reggae'],
  [['reggaeton'], 'reggaeton'],
  [['latin'], 'latin'],
  [['afrobeats', 'afrobeat', 'afro'], 'afrobeats'],
  [['synthwave', 'retrowave', '80s synth'], 'synthwave'],
  [['shoegaze'], 'shoegaze'],
  [['dream pop'], 'dream pop'],
  [['grunge'], 'grunge'],
  [['emo'], 'emo'],
  [['gospel'], 'gospel'],
  [['soundtrack', 'film score', 'movie'], 'soundtrack'],
  [['anime'], 'anime'],
  [['instrumental'], 'instrumental'],
];

const STOP = new Set(
  "a an and the of for to in on at with some me my i im i'm something songs song music playlist play like feel feeling vibe vibes vibey kind sort just really very bit little more less while when that this those these it its is are be want need make give mix stuff things type ones old new from by or but so about around into during after before".split(
    ' ',
  ),
);

const DECADE = /\b(?:19)?([5-9]0)'?s\b|\b(20[0-2]0)'?s\b|\b(2k|2000s)\b/g;

function decadeOf(text: string): { from: number; to: number } | null {
  DECADE.lastIndex = 0;
  const m = DECADE.exec(text);
  if (m) {
    if (m[1]) {
      const from = 1900 + +m[1];
      return { from, to: from + 9 };
    }
    if (m[2]) return { from: +m[2], to: +m[2] + 9 };
    return { from: 2000, to: 2009 };
  }
  if (/\b(old|oldies|classic|classics|retro|vintage|throwback)\b/.test(text)) return { from: 1960, to: 1999 };
  if (/\b(new|latest|recent|fresh)\b/.test(text)) {
    const y = new Date().getFullYear();
    return { from: y - 2, to: y };
  }
  return null;
}

export function readDescription(raw: string, profile?: Profile | null): Reading {
  const text = ` ${raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}&'\- ]+/gu, ' ')
    .replace(/\s+/g, ' ')} `;
  const used = new Set<string>();
  const heard: string[] = [];

  // Artists you already play, named in the description.
  const artistIds: string[] = [];
  const artistNames: string[] = [];
  if (profile) {
    for (const a of Object.values(profile.artists)) {
      const n = a.name.toLowerCase();
      if (n.length > 2 && text.includes(` ${n} `)) {
        artistIds.push(a.id);
        artistNames.push(a.name);
        n.split(' ').forEach((w) => used.add(w));
      }
    }
  }
  artistNames.forEach((n) => heard.push(n));

  // Genres, longest names first so "dream pop" wins over "pop".
  const genres: string[] = [];
  const sorted = GENRES.flatMap(([words, g]) => words.map((w) => [w, g] as const)).sort((a, b) => b[0].length - a[0].length);
  let rest = text;
  for (const [w, g] of sorted) {
    if (rest.includes(` ${w} `)) {
      if (!genres.includes(g)) genres.push(g);
      rest = rest.replace(` ${w} `, ' ');
      w.split(' ').forEach((x) => used.add(x));
    }
  }
  // Genres from your own listening that you typed.
  if (profile) {
    for (const { name } of profile.topGenres) {
      if (!genres.includes(name) && name.length > 3 && rest.includes(` ${name} `)) {
        genres.push(name);
        name.split(' ').forEach((x) => used.add(x));
      }
    }
  }
  genres.forEach((g) => heard.push(g));

  const years = decadeOf(text);
  if (years)
    heard.push(
      years.to - years.from > 9
        ? 'older songs'
        : years.from >= 2000 && years.to >= new Date().getFullYear() - 1
          ? 'recent'
          : `${years.from}s`,
    );

  // Feelings.
  const words = text.trim().split(' ').filter(Boolean);
  const moodScore = new Map<MoodId, number>();
  for (const w of words) {
    for (const [id, list] of Object.entries(MOOD_WORDS) as [MoodId, string[]][]) {
      if (list.includes(w)) {
        moodScore.set(id, (moodScore.get(id) ?? 0) + 1);
        used.add(w);
      }
    }
  }
  const moods = [...moodScore.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  // Anything left that looks like a real word becomes a title search ("rain", "ocean").
  const terms = words
    .filter(
      (w) =>
        w.length > 2 &&
        !STOP.has(w) &&
        !used.has(w) &&
        !/\d/.test(w) &&
        !/^(old|oldies|classic|classics|retro|vintage|throwback|latest|recent|fresh)$/.test(w),
    )
    .filter((w, i, a) => a.indexOf(w) === i)
    .slice(0, 3);
  terms.forEach((t) => heard.push(`“${t}”`));

  const keywords = [...new Set([...genres, ...words.filter((w) => w.length > 2 && !STOP.has(w) && !/\d/.test(w))])].slice(0, 8);

  return { moods, genres, years, artistIds, artistNames, terms, keywords, heard };
}

// Spotify search strings for new songs that match a reading.
export function queriesFor(r: Reading): string[] {
  const year = r.years ? ` year:${r.years.from}-${r.years.to}` : '';
  const q: string[] = [];
  r.genres.slice(0, 3).forEach((g) => q.push(`genre:"${g}"${year}`));
  r.artistNames.slice(0, 2).forEach((a) => q.push(`artist:"${a}"`));
  r.terms.slice(0, 2).forEach((t) => q.push(`${t}${year}`));
  return q;
}
