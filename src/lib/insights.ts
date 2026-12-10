import { soundOf } from './sound';
import { moodBreakdown, moodLately, Profile, TasteTrack } from './taste';
import { Mood } from './theme';

// Plain facts about how someone listens, worked out from their library, for
// the charts in Your sound. Everything here is counted, nothing is guessed.

export type DayPart = { id: string; label: string; hours: string; share: number };

export type Insights = {
  hourCounts: number[];
  plays: number;
  peak: number; // first hour of the busiest three-hour window
  dayParts: DayPart[];
  persona: { title: string; line: string };
  moods: { mood: Mood; share: number }[];
  shift: { mood: Mood; usual: number; lately: number }[];
  decades: { label: string; count: number }[];
  medianYear: number | null;
  newShare: number; // songs from the last two years
  likes: { label: string; count: number }[]; // songs liked per month, last 12 months
  likedThisYear: number;
  likedTotal: number;
  artists: { id: string; name: string; share: number }[];
  topArtistShare: number;
  variety: number; // 0..1, different artists per song among your favourites
  loyalty: { now: number; forever: number; always: number };
  avgLength: number | null; // ms
  libraryHours: number;
  sound: { label: string; value: number }[] | null; // only with real sound data
};

const PARTS: { id: string; label: string; hours: string; from: number; to: number }[] = [
  { id: 'morning', label: 'Morning', hours: '5 AM – 12 PM', from: 5, to: 12 },
  { id: 'afternoon', label: 'Afternoon', hours: '12 – 5 PM', from: 12, to: 17 },
  { id: 'evening', label: 'Evening', hours: '5 – 10 PM', from: 17, to: 22 },
  { id: 'night', label: 'Night', hours: '10 PM – 5 AM', from: 22, to: 29 },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function insights(p: Profile): Insights {
  const plays = p.hourCounts.reduce((s, c) => s + c, 0);

  // The busiest three-hour window.
  let peak = 0;
  let best = -1;
  for (let h = 0; h < 24; h++) {
    const c = p.hourCounts[h] + p.hourCounts[(h + 1) % 24] + p.hourCounts[(h + 2) % 24];
    if (c > best) {
      best = c;
      peak = h;
    }
  }

  const dayParts = PARTS.map((x) => {
    let c = 0;
    for (let h = x.from; h < x.to; h++) c += p.hourCounts[h % 24];
    return { id: x.id, label: x.label, hours: x.hours, share: plays ? c / plays : 0 };
  });

  // Favourites: the songs you play most.
  const fav = [...p.tracks].sort((a, b) => b.affinity - a.affinity).slice(0, 100);

  // Mood now against mood usually.
  const moods = moodBreakdown(p);
  const lately = moodLately(p);
  const shift = moods
    .map(({ mood, share }) => ({ mood, usual: share, lately: lately.find((l) => l.mood.id === mood.id)?.share ?? 0 }))
    .concat(
      lately.filter((l) => !moods.some((m) => m.mood.id === l.mood.id)).map((l) => ({ mood: l.mood, usual: 0, lately: l.share })),
    )
    .slice(0, 5);

  // Release years.
  const years = p.tracks.map((t) => t.year).filter((y): y is number => !!y && y > 1900);
  const sortedYears = [...years].sort((a, b) => a - b);
  const medianYear = sortedYears.length ? sortedYears[Math.floor(sortedYears.length / 2)] : null;
  const now = new Date().getFullYear();
  const newShare = years.length ? years.filter((y) => y >= now - 1).length / years.length : 0;
  const decadeCounts = new Map<number, number>();
  years.forEach((y) => decadeCounts.set(Math.floor(y / 10) * 10, (decadeCounts.get(Math.floor(y / 10) * 10) ?? 0) + 1));
  const first = Math.max(Math.min(...decadeCounts.keys()), Math.floor(now / 10) * 10 - 50);
  const decades: { label: string; count: number }[] = [];
  if (decadeCounts.size)
    for (let d = first; d <= Math.floor(now / 10) * 10; d += 10) {
      let c = decadeCounts.get(d) ?? 0;
      if (d === first) for (const [k, v] of decadeCounts) if (k < first) c += v;
      decades.push({ label: d >= 2000 ? `${d}s` : `’${String(d).slice(2)}s`, count: c });
    }

  // Songs liked per month over the last year.
  const today = new Date();
  const likes = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTHS[d.getMonth()], count: 0 };
  });
  let likedThisYear = 0;
  let likedTotal = 0;
  for (const t of p.tracks) {
    if (!t.savedAt) continue;
    likedTotal++;
    const d = new Date(t.savedAt);
    if (d.getFullYear() === today.getFullYear()) likedThisYear++;
    const slot = likes.find((l) => l.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (slot) slot.count++;
  }

  // Artists among your favourites.
  const perArtist = new Map<string, number>();
  fav.forEach((t) => {
    const a = t.artists[0];
    if (a) perArtist.set(a.id, (perArtist.get(a.id) ?? 0) + 1);
  });
  const artists = [...perArtist.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, c]) => ({
      id,
      name: p.artists[id]?.name ?? fav.find((t) => t.artists[0]?.id === id)?.artists[0]?.name ?? '',
      share: c / fav.length,
    }));
  const variety = fav.length ? Math.min(1, perArtist.size / fav.length) : 0;

  // On repeat now, all-time, or both.
  const loyalty = {
    now: p.tracks.filter((t) => t.short && !t.long).length,
    forever: p.tracks.filter((t) => t.long && !t.short).length,
    always: p.tracks.filter((t) => t.short && t.long).length,
  };

  const lengths = p.tracks.map((t) => t.durationMs).filter((d): d is number => !!d);
  const avgLength = lengths.length ? lengths.reduce((s, d) => s + d, 0) / lengths.length : null;
  const libraryHours = lengths.reduce((s, d) => s + d, 0) / 3_600_000;

  return {
    hourCounts: p.hourCounts,
    plays,
    peak,
    dayParts,
    persona: persona(dayParts, variety, newShare, medianYear, now),
    moods,
    shift,
    decades,
    medianYear,
    newShare,
    likes: likes.map(({ label, count }) => ({ label, count })),
    likedThisYear,
    likedTotal,
    artists,
    topArtistShare: artists[0]?.share ?? 0,
    variety,
    loyalty,
    avgLength,
    libraryHours,
    sound: soundProfile(fav),
  };
}

// A two-word name for how you listen, from what stands out most.
function persona(parts: DayPart[], variety: number, newShare: number, median: number | null, now: number) {
  const top = [...parts].sort((a, b) => b.share - a.share)[0];
  const when =
    top?.share > 0.3
      ? { morning: 'Early', afternoon: 'Daytime', evening: 'Evening', night: 'Night-owl' }[top.id as 'morning']
      : 'All-day';
  const what =
    median && now - median > 12
      ? 'Time traveller'
      : newShare > 0.35
        ? 'Trend chaser'
        : variety > 0.6
          ? 'Explorer'
          : variety < 0.3
            ? 'Loyalist'
            : 'Listener';
  const why =
    what === 'Time traveller'
      ? `Half your songs are from before ${median}.`
      : what === 'Trend chaser'
        ? `${Math.round(newShare * 100)}% of your songs came out in the last two years.`
        : what === 'Explorer'
          ? 'Your favourites come from lots of different artists.'
          : what === 'Loyalist'
            ? 'You keep coming back to the same few artists.'
            : 'A bit of everything, a few artists you return to.';
  const whenLine = top?.share > 0.3 ? ` Most of your listening happens in the ${top.label.toLowerCase()}.` : '';
  return { title: `${when} ${what.toLowerCase()}`, line: why + whenLine };
}

// The average sound of your favourites, when it is known.
function soundProfile(fav: TasteTrack[]) {
  const known = fav.map((t) => soundOf(t.id)).filter((s) => !!s);
  if (known.length < 10) return null;
  const avg = (f: (s: (typeof known)[number]) => number) => known.reduce((s, x) => s + f(x), 0) / known.length;
  return [
    { label: 'Energy', value: avg((s) => s.energy) },
    { label: 'Happiness', value: avg((s) => s.valence) },
    { label: 'Danceable', value: avg((s) => s.dance) },
    { label: 'Acoustic', value: avg((s) => s.acoustic) },
    { label: 'Instrumental', value: avg((s) => s.instrumental) },
  ];
}
