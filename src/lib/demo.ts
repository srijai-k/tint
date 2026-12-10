import { Artist, FindFn, Profile, TasteTrack, Track, finishProfile } from './taste';

// Made-up artists and songs so the app can be tried without a Spotify account.
// Album art is replaced by two-colour tiles.

type Seed = [name: string, genres: string[], tint: [string, string], songs: string[]];

const LIBRARY: Seed[] = [
  ['Paper Lanterns', ['indie folk', 'acoustic'], ['#E8A87C', '#41295A'], ['Kite Season', 'Quiet Porch', 'Northbound']],
  ['Velvet Static', ['dream pop', 'shoegaze'], ['#B993D6', '#1F1C2C'], ['Halo Drift', 'Soft Focus', 'Afterglow Tape']],
  ['Monsoon Radio', ['lo-fi', 'chill hop'], ['#3FC1A5', '#0F2027'], ['Rain on Tin', 'Study Hours', 'Chai at 4']],
  ['Neon Harbor', ['synthwave', 'chillwave'], ['#FF4FA3', '#2B1055'], ['Midnight Coast', 'Arcade Rain', 'Low Sun']],
  ['The Tall Grass', ['indie pop', 'sunshine pop'], ['#FFB547', '#C33764'], ['Good Day Song', 'Bicycle', 'Lemonade']],
  ['Kavya Rao', ['singer-songwriter', 'piano'], ['#9A86E8', '#232526'], ['Letters', 'Small Rooms', 'Window Seat']],
  ['Bassline Theory', ['drum and bass', 'edm'], ['#FF5A3C', '#1A1A1A'], ['Overdrive', 'Pulse Check', 'Redline']],
  ['Saffron Club', ['bhangra', 'punjabi', 'dance'], ['#FF9A3C', '#5B0E2D'], ['Dhol Night', 'Rooftop', 'Baraat']],
  ['Glass Mountain', ['post-rock', 'instrumental'], ['#89F7FE', '#1E3C72'], ['Ascent', 'Snowline', 'Long Light']],
  ['Juno Vale', ['alternative r&b', 'neo soul'], ['#6A5CFF', '#120F2E'], ['2 AM Call', 'Slow Burn', 'Satin']],
  ['Iron Orchard', ['rock', 'punk'], ['#E53935', '#212121'], ['Breakwater', 'Live Wire', 'No Brakes']],
  ['Lumen Quartet', ['classical', 'chamber'], ['#D4C4A8', '#2C3E50'], ['Nocturne in Grey', 'Prelude 4', 'Still Water']],
  ['Disco Sundae', ['disco', 'funk'], ['#FFD86F', '#FC6262'], ['Mirrorball', 'Strut', 'Cherry Soda']],
  ['Hollow Pines', ['slowcore', 'sad indie'], ['#757F9A', '#2C2C54'], ['Empty Station', 'Grey Sweater', 'Later']],
  ['Tropic Theory', ['house', 'deep house'], ['#00C9A7', '#3A1C71'], ['Sunset Set', 'Blue Hour', 'Island Line']],
  ['Ravi & The Echo', ['jazz', 'bossa nova'], ['#C9A26B', '#1B1B2F'], ['Café Lento', 'Brushes', 'Late Table']],
  ['Mira Kaur', ['pop', 'dance pop'], ['#FF6FB5', '#6A3093'], ['Sparks', 'Run It Back', 'Daylight']],
  ['Static Youth', ['hip hop', 'trap'], ['#FF5A3C', '#000428'], ['Block Party', 'Lift Off', 'Ten Toes']],
];

const CATALOG: Seed[] = [
  ['Coral Avenue', ['indie pop', 'dream pop'], ['#F7971E', '#FFD200'], ['Postcards']],
  ['Night Tram', ['downtempo', 'trip hop'], ['#4568DC', '#1A1A40'], ['Last Stop']],
  ['Oslo Fern', ['ambient', 'minimal'], ['#A8E6CF', '#1D4350'], ['Breathing Room']],
  ['Kilo Fever', ['edm', 'house'], ['#F857A6', '#FF5858'], ['Hands Up']],
  ['Little Monsoon', ['acoustic', 'indie folk'], ['#DAE2F8', '#D6A4A4'], ['Petrichor']],
  ['Velour Sound', ['r&b', 'neo soul'], ['#614385', '#516395'], ['Honey Line']],
  ['Brass Parade', ['funk', 'soul'], ['#F09819', '#EDDE5D'], ['Big Band Sunday']],
  ['Echo Ward', ['rock', 'metal'], ['#8E0E00', '#1F1C18'], ['Steel Sky']],
  ['Mellow Fields', ['singer-songwriter', 'folk'], ['#B79891', '#94716B'], ['Old Photographs']],
  ['Laila Noor', ['bollywood', 'pop'], ['#FC5C7D', '#6A82FB'], ['Saawan']],
  ['Pixel Tide', ['chillwave', 'synthwave'], ['#7F00FF', '#E100FF'], ['Overpass']],
  ['Quiet Engine', ['post-rock', 'soundtrack'], ['#283048', '#859398'], ['Signal Fire']],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function seedTracks(seeds: Seed[]) {
  const artists: Record<string, Artist> = {};
  const tracks: Track[] = [];
  seeds.forEach(([name, genres, tint, songs], i) => {
    const id = `demo-${slug(name)}`;
    artists[id] = { id, name, genres, rank: i };
    songs.forEach((song) =>
      tracks.push({
        id: `${id}-${slug(song)}`,
        uri: `demo:${id}:${slug(song)}`,
        name: song,
        artists: [{ id, name }],
        album: song,
        tint,
      }),
    );
  });
  return { artists, tracks };
}

export function demoProfile(): Profile {
  const { artists, tracks } = seedTracks(LIBRARY);
  // Fake but stable listening habits.
  let r = 7;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const hourCounts = new Array(24).fill(0);
  const now = Date.now();
  const taste: TasteTrack[] = tracks.map((t, i) => {
    const hours = rand() > 0.55 ? [Math.floor(rand() * 24), Math.floor(rand() * 24)] : [];
    hours.forEach((h) => hourCounts[h]++);
    const short = i % 4 === 0;
    const long = i % 5 === 1;
    const savedDaysAgo = Math.floor(rand() * 1400);
    // Mostly the last ten years, with a tail of older favourites.
    const year = 2025 - Math.floor(Math.pow(rand(), 2.2) * 45);
    const durationMs = Math.round(150000 + rand() * 150000);
    return {
      ...t,
      year,
      durationMs,
      affinity: (short ? 3 : 0) + (long ? 1 : 0) + rand() * 3,
      hours: short ? hours : long ? [] : hours,
      short,
      long,
      savedAt: rand() > 0.3 ? new Date(now - savedDaysAgo * 864e5).toISOString() : undefined,
    };
  });
  // Evening-heavy listener.
  [19, 20, 21, 22, 23, 8, 9].forEach((h, i) => (hourCounts[h] += 6 - Math.floor(i / 2)));
  return finishProfile('Demo listener', taste, artists, hourCounts);
}

const catalog = seedTracks(CATALOG);

// Demo stand-in for Spotify search: understands genre:"x", artist:"x" and plain words.
export const demoFind: FindFn = async (queries, exclude) => {
  const out: Track[] = [];
  const add = (list: Track[]) =>
    list.sort(() => Math.random() - 0.5).forEach((t) => !exclude.has(t.id) && !out.includes(t) && out.push(t));
  for (const raw of queries) {
    const q = raw
      .replace(/\s*year:\S+/, '')
      .trim()
      .toLowerCase();
    const genre = q.match(/^genre:"(.+)"$/)?.[1];
    const artist = q.match(/^artist:"(.+)"$/)?.[1];
    add(
      catalog.tracks.filter((t) => {
        const a = catalog.artists[t.artists[0].id];
        if (genre) return a.genres.some((x) => x.includes(genre) || genre.includes(x));
        if (artist) return a.name.toLowerCase() === artist;
        return t.name.toLowerCase().includes(q) || a.genres.some((x) => x.includes(q));
      }),
    );
  }
  if (out.length < 8) add(catalog.tracks.slice()); // demo catalogue is small: top up
  return out;
};

// Genres for discovered demo tracks so the mix screen can label them.
export const demoArtists = catalog.artists;

// Every demo song (your library plus the wider catalogue), for search.
const everything = [...seedTracks(LIBRARY).tracks, ...catalog.tracks];
export function demoSearch(query: string): Track[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return everything.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.artists.some((a) => a.name.toLowerCase().includes(q)) ||
      t.album.toLowerCase().includes(q),
  );
}
