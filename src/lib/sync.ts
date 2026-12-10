import AsyncStorage from '@react-native-async-storage/async-storage';
import { TINT_API_URL } from './config';
import { addSynced, getHistory, historyLoaded, type Play } from './history';
import { applySyncedOffVibe, applySyncedRatings, loadLearning, offVibeList, ratingsForSync, watchLearning } from './learn';
import { applySyncedSettings, settingsForSync, watchSettings } from './settings';
import { addSyncedMoods, moodsForSync } from './songMood';
import { accessToken } from './spotify';

// Keeps your listening the same on every device you use Tint on: the plays it
// has recorded, likes and dislikes, "not this vibe" songs, song moods and your
// settings. Tint's helper server keeps one copy per Spotify account (it checks
// your Spotify sign-in to know whose it is); each device sends what is new on
// it and takes what the others added.

const KEY = 'tint.sync.v1';
type State = { since: number; sentTo: number }; // server time last synced; newest play already sent
let state: State = { since: 0, sentTo: 0 };
const loaded = AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (raw) state = JSON.parse(raw) as State;
  })
  .catch(() => {});

let running: Promise<void> | null = null;

export function syncNow(): Promise<void> {
  if (!TINT_API_URL) return Promise.resolve();
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run() {
  await Promise.all([loaded, historyLoaded, loadLearning]);
  const token = await accessToken().catch(() => null);
  if (!token) return;
  const first = !state.since;
  // Plays not sent yet, oldest first, a few thousand at a time.
  const unsent = getHistory()
    .filter((p) => p.at > state.sentTo)
    .reverse();
  let i = 0;
  do {
    const part = unsent.slice(i, i + 4000);
    const body = {
      since: state.since,
      plays: part,
      ratings: ratingsForSync(),
      offVibe: offVibeList(),
      moods: await moodsForSync(first && i === 0),
      settings: await settingsForSync(),
    };
    const res = await fetch(`${TINT_API_URL.replace(/\/$/, '')}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) return; // try again next time
    const r = (await res.json()) as {
      now: number;
      plays: Play[];
      ratings: Parameters<typeof applySyncedRatings>[0];
      offVibe: Parameters<typeof applySyncedOffVibe>[0];
      moods: Parameters<typeof addSyncedMoods>[0];
      settings: Parameters<typeof applySyncedSettings>[0];
    };
    addSynced(r.plays ?? []);
    applySyncedRatings(r.ratings);
    applySyncedOffVibe(r.offVibe);
    addSyncedMoods(r.moods);
    applySyncedSettings(r.settings);
    if (part.length) state.sentTo = part[part.length - 1].at;
    state.since = r.now;
    await AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
    i += 4000;
  } while (i < unsent.length);
}

// A like, dislike or settings change goes out a few seconds later.
let soon: ReturnType<typeof setTimeout> | null = null;
const later = () => {
  if (soon) clearTimeout(soon);
  soon = setTimeout(() => syncNow(), 5000);
};

export function startSync() {
  syncNow();
  const stopLearning = watchLearning(later);
  const stopSettings = watchSettings(later);
  const every = setInterval(syncNow, 5 * 60 * 1000);
  return () => {
    stopLearning();
    stopSettings();
    clearInterval(every);
    if (soon) clearTimeout(soon);
  };
}
