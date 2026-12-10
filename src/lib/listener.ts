import { getHistory } from './history';
import { dislikedIds, offVibeList } from './learn';
import { yourPlaylists } from './saved';
import type { Profile, Track } from './taste';

// Who you are as a listener, written out for the song picker: your artists,
// what is on repeat, what you play at which time of day, your playlists and
// what you said no to. Plus a numbered list of your own songs, so it can pick
// the ones you know that fit. Only used for your own Spotify, never demo.

const PARTS = [
  { name: 'early morning (5-9)', from: 5, to: 9 },
  { name: 'daytime (9-17)', from: 9, to: 17 },
  { name: 'evening (17-22)', from: 17, to: 22 },
  { name: 'late night (22-5)', from: 22, to: 29 },
];
const partOf = (h: number) => PARTS.find((p) => (h < 5 ? h + 24 : h) >= p.from && (h < 5 ? h + 24 : h) < p.to) ?? PARTS[1];

const line = (t: Pick<Track, 'name' | 'artists'>) => `${t.name.slice(0, 60)} — ${t.artists.map((a) => a.name).join(', ')}`;

// The most frequent values of a list, most first.
function top<T>(items: T[], key: (x: T) => string, n: number) {
  const count = new Map<string, number>();
  for (const x of items) count.set(key(x), (count.get(key(x)) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

export async function listenerSummary(p: Profile): Promise<string> {
  const out: string[] = [];
  const now = new Date();
  const day = now.toLocaleDateString('en', { weekday: 'long' });
  const hour = now.getHours();
  out.push(`Right now it is ${day}, ${String(hour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} for them.`);

  const artists = p.topArtistIds
    .slice(0, 25)
    .map((id) => p.artists[id])
    .filter(Boolean)
    .map((a) => `${a.name}${a.genres.length ? ` (${a.genres.slice(0, 2).join(', ')})` : ''}`);
  if (artists.length) out.push(`Favourite artists, most first: ${artists.join('; ')}.`);
  if (p.topGenres.length)
    out.push(
      `Genres they play most: ${p.topGenres
        .slice(0, 10)
        .map((g) => g.name)
        .join(', ')}.`,
    );

  const lately = p.tracks.filter((t) => t.short).sort((a, b) => b.affinity - a.affinity);
  if (lately.length) out.push(`On repeat the last 4 weeks: ${lately.slice(0, 20).map(line).join('; ')}.`);
  const old = p.tracks.filter((t) => t.long && !t.short).sort((a, b) => b.affinity - a.affinity);
  if (old.length) out.push(`All-time favourites they play less now: ${old.slice(0, 12).map(line).join('; ')}.`);

  // When they listen to what: from the history Tint keeps, or the last 50 plays.
  const history = getHistory();
  const plays = history.length
    ? history
    : p.tracks.flatMap((t) => t.hours.map((h) => ({ artists: t.artists.map((a) => a.name), at: new Date().setHours(h, 0) })));
  if (plays.length >= 10) {
    const since = history.length
      ? new Date(history[history.length - 1].at).toLocaleDateString('en', { month: 'short', day: 'numeric' })
      : '';
    out.push(`What they play by time of day (${plays.length} plays${since ? ` since ${since}` : ''}):`);
    for (const part of PARTS) {
      const inPart = plays.filter((x) => partOf(new Date(x.at).getHours()) === part);
      if (inPart.length < 3) continue;
      const who = top(inPart, (x) => x.artists[0] ?? '', 6).map(([a, n]) => `${a} (${n})`);
      out.push(`- ${part.name}${partOf(hour) === part ? ' ← now' : ''}: ${who.join(', ')}`);
    }
    if (history.length >= 40) {
      const weekend = history.filter((x) => [0, 6].includes(new Date(x.at).getDay()));
      const weekday = history.filter((x) => ![0, 6].includes(new Date(x.at).getDay()));
      if (weekend.length >= 10 && weekday.length >= 10)
        out.push(
          `Weekdays they play most: ${top(weekday, (x) => x.artists[0] ?? '', 6)
            .map(([a]) => a)
            .join(', ')}. ` +
            `Weekends: ${top(weekend, (x) => x.artists[0] ?? '', 6)
              .map(([a]) => a)
              .join(', ')}.`,
        );
    }
    const recent = (history.length ? history : []).slice(0, 15);
    if (recent.length)
      out.push(`Last songs they played: ${recent.map((x) => `${x.name} — ${x.artists.join(', ')}`).join('; ')}.`);
  }

  const lists = (await yourPlaylists()).filter((l) => l.tracks.length);
  if (lists.length) {
    out.push(`Their own playlists (name: main artists):`);
    for (const l of lists.slice(0, 40)) {
      const who = top(l.tracks, (t) => t.artists[0]?.name ?? '', 5).map(([a]) => a);
      out.push(`- "${l.name}" (${l.tracks.length} songs): ${who.join(', ')}`);
    }
  }

  const liked = p.tracks
    .filter((t) => t.savedAt)
    .sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
    .slice(0, 15);
  if (liked.length) out.push(`Songs they liked most recently: ${liked.map(line).join('; ')}.`);

  const byId = new Map(p.tracks.map((t) => [t.id, t]));
  const nope = dislikedIds()
    .map((id) => byId.get(id))
    .filter((t): t is Profile['tracks'][number] => !!t)
    .slice(0, 15);
  if (nope.length) out.push(`Songs they said no to (avoid these and songs like them): ${nope.map(line).join('; ')}.`);

  const missed = offVibeList().slice(0, 20);
  if (missed.length)
    out.push(
      `Songs they said did NOT fit what they asked for (fine songs, wrong vibe): ${missed
        .map((x) => `${x.name} — ${x.artists.join(', ')}${x.vibe ? ` (asked: "${x.vibe}")` : ''}`)
        .join('; ')}.`,
    );

  return out.join('\n').slice(0, 9000);
}

// Your own songs, numbered, for the picker to choose from: the ones you play
// most, plus your playlists and likes. The numbers map back to the songs.
export function libraryList(p: Profile, max = 400): { text: string; ids: string[] } {
  const seen = new Set<string>();
  const picked = [...p.tracks]
    .sort((a, b) => b.affinity - a.affinity)
    .filter((t) => {
      const k = `${t.name.toLowerCase()}|${t.artists[0]?.name.toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, max);
  return {
    text: picked.map((t, i) => `${i + 1}. ${line(t)}${t.year ? ` (${t.year})` : ''}`).join('\n'),
    ids: picked.map((t) => t.id),
  };
}
