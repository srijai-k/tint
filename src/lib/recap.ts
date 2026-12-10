import type { Play } from './history';
import { moodOfTrack, type Profile } from './taste';
import type { MoodId } from './theme';

// Your listening, wrapped up: today, this week, this month, this year.
// Counted from the history Tint keeps (what you played on Spotify and when)
// and each song's mood.

export type Period = 'day' | 'week' | 'month' | 'year';

export type Recap = {
  period: Period;
  label: string; // "Today", "This week"...
  range: string; // "Wed 9 Dec", "7 – 13 Dec"...
  plays: number;
  minutes: number;
  songs: number;
  artists: number;
  firstTime: number; // songs played for the first time ever in this period
  change: number | null; // minutes compared with the period before, e.g. 0.18 = 18% more
  before: string; // "yesterday", "last week"...
  topSongs: { id: string; name: string; artists: string[]; count: number; img?: string }[];
  topArtists: { name: string; count: number; img?: string }[];
  moods: { mood: MoodId; share: number }[]; // most first; from songs whose mood is known
  unknown: number; // plays whose song's mood is not known yet
  bars: number[]; // minutes per hour / day / month
  barLabels: string[];
  peak: string; // "Your busiest hour was 11 PM"
  parts: { name: string; mood: MoodId | null; artist: string | null; plays: number }[];
};

const DAY = 24 * 60 * 60 * 1000;
const AVG_MS = 3.4 * 60 * 1000; // for plays from before song lengths were kept
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const hourName = (h: number) => (h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);

function bounds(period: Period, now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  if (period === 'day') {
    const start = d.getTime();
    return { start, end: start + DAY, prevStart: start - DAY };
  }
  if (period === 'week') {
    const back = (d.getDay() + 6) % 7; // Monday first
    const start = d.getTime() - back * DAY;
    return { start, end: start + 7 * DAY, prevStart: start - 7 * DAY };
  }
  if (period === 'month') {
    const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    return {
      start,
      end: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(),
      prevStart: new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(),
    };
  }
  const start = new Date(d.getFullYear(), 0, 1).getTime();
  return { start, end: new Date(d.getFullYear() + 1, 0, 1).getTime(), prevStart: new Date(d.getFullYear() - 1, 0, 1).getTime() };
}

const LABELS: Record<Period, [string, string]> = {
  day: ['Today', 'yesterday'],
  week: ['This week', 'last week'],
  month: ['This month', 'last month'],
  year: ['This year', 'last year'],
};

const PARTS = [
  { name: 'Morning', from: 5, to: 12 },
  { name: 'Afternoon', from: 12, to: 17 },
  { name: 'Evening', from: 17, to: 22 },
  { name: 'Night', from: 22, to: 29 },
];

function topOf<T>(items: T[], key: (x: T) => string) {
  const m = new Map<string, { x: T; count: number }>();
  for (const x of items) {
    const k = key(x);
    const e = m.get(k);
    if (e) e.count++;
    else m.set(k, { x, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count);
}

export function makeRecap(period: Period, history: Play[], moodOf: (p: Play) => MoodId | null, now = new Date()): Recap {
  const { start, end, prevStart } = bounds(period, now);
  const inside = history.filter((p) => p.at >= start && p.at < end);
  const prev = history.filter((p) => p.at >= prevStart && p.at < start);
  const len = (p: Play) => p.ms ?? AVG_MS;
  const minutes = Math.round(inside.reduce((s, p) => s + len(p), 0) / 60000);
  const prevMinutes = prev.reduce((s, p) => s + len(p), 0) / 60000;
  const before = new Set(history.filter((p) => p.at < start).map((p) => p.id));

  // Moods, weighted by time listened.
  const moodTime = new Map<MoodId, number>();
  let unknown = 0;
  for (const p of inside) {
    const m = moodOf(p);
    if (m) moodTime.set(m, (moodTime.get(m) ?? 0) + len(p));
    else unknown++;
  }
  const moodSum = [...moodTime.values()].reduce((a, b) => a + b, 0) || 1;
  const moods = [...moodTime.entries()].map(([mood, t]) => ({ mood, share: t / moodSum })).sort((a, b) => b.share - a.share);

  // When: minutes per hour (day), per day (week, month), per month (year).
  const n = period === 'day' ? 24 : period === 'week' ? 7 : period === 'month' ? Math.round((end - start) / DAY) : 12;
  const slot = (p: Play) => {
    const d = new Date(p.at);
    if (period === 'day') return d.getHours();
    if (period === 'year') return d.getMonth();
    return Math.floor((p.at - start) / DAY);
  };
  const bars = new Array(n).fill(0);
  for (const p of inside) {
    const i = slot(p);
    if (i >= 0 && i < n) bars[i] += len(p) / 60000;
  }
  const barLabels = Array.from({ length: n }, (_, i) =>
    period === 'day'
      ? i % 6 === 0
        ? hourName(i)
        : ''
      : period === 'week'
        ? days[i]
        : period === 'year'
          ? months[i].slice(0, 1)
          : i === 0 || (i + 1) % 7 === 0
            ? String(i + 1)
            : '',
  );
  const best = bars.indexOf(Math.max(...bars));
  const peak = !inside.length
    ? ''
    : period === 'day'
      ? `Your busiest hour was ${hourName(best)}`
      : period === 'week'
        ? `${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][best]} was your biggest day`
        : period === 'month'
          ? `Your biggest day was the ${best + 1}${['th', 'st', 'nd', 'rd'][(best + 1) % 10 > 3 || Math.floor((best + 1) / 10) === 1 ? 0 : (best + 1) % 10]}`
          : `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][best]} was your biggest month`;

  // Times of day: their mood and artist.
  const parts = PARTS.map((part) => {
    const here = inside.filter((p) => {
      const h = new Date(p.at).getHours();
      const hh = h < 5 ? h + 24 : h;
      return hh >= part.from && hh < part.to;
    });
    const mood =
      topOf(
        here.map(moodOf).filter((m): m is MoodId => !!m),
        (m) => m,
      )[0]?.x ?? null;
    const artist = topOf(here, (p) => p.artists[0] ?? '')[0]?.x.artists[0] ?? null;
    return { name: part.name, mood, artist, plays: here.length };
  });

  const d0 = new Date(start);
  const d1 = new Date(Math.min(end, now.getTime() + 1) - 1);
  const range =
    period === 'day'
      ? d0.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })
      : period === 'week'
        ? `${d0.getDate()} ${months[d0.getMonth()]} – ${d1.getDate()} ${months[d1.getMonth()]}`
        : period === 'month'
          ? `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d0.getMonth()]} ${d0.getFullYear()}`
          : String(d0.getFullYear());

  return {
    period,
    label: LABELS[period][0],
    range,
    plays: inside.length,
    minutes,
    songs: new Set(inside.map((p) => p.id)).size,
    artists: new Set(inside.flatMap((p) => p.artists.slice(0, 1))).size,
    firstTime: new Set(inside.filter((p) => !before.has(p.id)).map((p) => p.id)).size,
    change: prevMinutes >= 5 ? minutes / prevMinutes - 1 : null,
    before: LABELS[period][1],
    topSongs: topOf(inside, (p) => p.id)
      .slice(0, 5)
      .map(({ x, count }) => ({ id: x.id, name: x.name, artists: x.artists, count, img: x.img })),
    topArtists: topOf(inside, (p) => p.artists[0] ?? '')
      .filter((e) => e.x.artists[0])
      .slice(0, 5)
      .map(({ x, count }) => ({ name: x.artists[0], count, img: x.img })),
    moods,
    unknown,
    bars,
    barLabels,
    peak,
    parts,
  };
}

// Demo mode has no history: make a believable year of it from the demo
// library, the same every time.
export function demoHistory(p: Profile): { plays: Play[]; moods: Map<string, MoodId> } {
  let r = 11;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const songs = [...p.tracks].sort((a, b) => b.affinity - a.affinity);
  const hours = p.hourCounts.map((c) => c + 1);
  const hourSum = hours.reduce((a, b) => a + b, 0);
  const pickHour = () => {
    let x = rand() * hourSum;
    for (let h = 0; h < 24; h++) if ((x -= hours[h]) <= 0) return h;
    return 21;
  };
  const plays: Play[] = [];
  const today = new Date();
  for (let back = 0; back < 400; back++) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const count = Math.round(8 + rand() * 30);
    for (let k = 0; k < count; k++) {
      const t = songs[Math.floor(Math.pow(rand(), 2) * songs.length)];
      const at = new Date(day).setHours(pickHour(), Math.floor(rand() * 60));
      if (at > Date.now()) continue;
      plays.push({ id: t.id, name: t.name, artists: t.artists.map((a) => a.name), at, ms: t.durationMs ?? 200000, img: t.image });
    }
  }
  const moods = new Map(songs.map((t) => [t.id, moodOfTrack(t, p, 'chill')]));
  return { plays: plays.sort((a, b) => b.at - a.at), moods };
}
