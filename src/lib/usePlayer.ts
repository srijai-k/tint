import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { Clock, pauseClock, positionOf, resumeClock, startClock, STOPPED } from './clock';
import { noteEnded, noteSkip } from './learn';
import * as remote from './playback';
import { Track } from './taste';
import { activateWebPlayer, useWebPlayer, webNext, webPrevious, webSeek, webToggle } from './webPlayer';

export type Now = { track: Track; isPlaying: boolean } | null;
export type PlayMode = 'demo' | 'browser' | 'remote';

// What is playing when the sound is NOT in this browser (demo or Spotify app).
// Kept outside React so every screen sees the same song.
type Shared = { now: Now; clock: Clock; note: string | null };
let shared: Shared = { now: null, clock: STOPPED, note: null };
const subs = new Set<() => void>();
const setShared = (patch: Partial<Shared>) => {
  shared = { ...shared, ...patch };
  subs.forEach((s) => s());
};
const useShared = () =>
  useSyncExternalStore(
    (l) => {
      subs.add(l);
      return () => subs.delete(l);
    },
    () => shared,
    () => shared,
  );

const DEMO_LENGTH = 3 * 60 * 1000;

// On a phone, Spotify may be asleep when you press play. Tint wakes it once,
// remembers what you wanted, and starts it as soon as you come back.
let pending: { list: Track[]; offset: number; tries: number } | null = null;
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s) => {
    if (s !== 'active' || !pending) return;
    const job = pending;
    // Give Spotify a moment to register as a device after it opened.
    setTimeout(() => resumePending(job), 900);
  });
}

async function resumePending(job: { list: Track[]; offset: number; tries: number }) {
  if (pending !== job) return;
  try {
    await remote.playTracks(
      job.list.map((t) => t.uri),
      job.offset,
      null,
    );
    pending = null;
    const track = job.list[job.offset];
    setShared({ now: { track, isPlaying: true }, clock: startClock(track.durationMs ?? 0), note: null });
    setTimeout(refreshRemote, 1200);
  } catch {
    if (job.tries < 3) {
      job.tries++;
      setTimeout(() => resumePending(job), 1500);
    } else {
      pending = null;
      setShared({ note: 'Spotify did not start. Play any song in Spotify once, then press play here again.' });
    }
  }
}

async function refreshRemote() {
  try {
    const asked = Date.now();
    const n = await remote.nowPlaying();
    // Spotify measured the position somewhere between asking and hearing
    // back: the middle is the best guess, and keeps lyrics from running late.
    const at = Math.round((asked + Date.now()) / 2);
    setShared(
      n
        ? {
            now: { track: n.track, isPlaying: n.isPlaying },
            clock: { positionMs: n.progressMs, at, playing: n.isPlaying, durationMs: n.durationMs },
          }
        : { now: null, clock: STOPPED },
    );
  } catch {
    // keep the last known state
  }
}

let watchers = 0;
let pollTimer: ReturnType<typeof setInterval> | null = null;
function watchRemote() {
  watchers++;
  if (watchers === 1) {
    setTimeout(refreshRemote, 0);
    pollTimer = setInterval(refreshRemote, 4000);
  }
  return () => {
    watchers--;
    if (watchers === 0 && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
}

// One player for every screen. Three ways to play:
// - browser: this tab is a Spotify speaker (desktop web, Premium)
// - remote: Tint controls the Spotify app on another device
// - demo: no sound, same controls
export function usePlayer(mode: 'none' | 'demo' | 'spotify') {
  const web = useWebPlayer();
  const s = useShared();
  const how: PlayMode = mode !== 'spotify' ? 'demo' : web.status === 'ready' ? 'browser' : 'remote';

  // In remote mode, follow what Spotify is playing (one shared poll for all screens).
  useEffect(() => (how === 'remote' ? watchRemote() : undefined), [how]);

  const now: Now = how === 'browser' ? (web.track ? { track: web.track, isPlaying: !web.paused } : null) : s.now;
  const clock = how === 'browser' ? web.clock : s.clock;

  const setNote = (note: string | null) => setShared({ note });

  // When the song changes, tell the learner how far the last one got.
  const trackId = now?.track.id;
  useEffect(() => {
    if (!trackId || !now) return;
    const track = now.track;
    const c = clock;
    return () => {
      const dur = c.durationMs || track.durationMs || 0;
      if (dur) noteEnded(track, positionOf(c) / dur);
    };
    // Only when the song itself changes; the clock is read when it does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId]);

  const fraction = () => {
    const dur = clock.durationMs || now?.track.durationMs || 0;
    return dur ? positionOf(clock) / dur : 1;
  };

  // positionMs: start that far into the first song (to swap the queue
  // under a song without restarting it).
  const play = async (list: Track[], offset = 0, positionMs = 0) => {
    setNote(null);
    const track = list[offset];
    if (!track) return;
    if (how === 'demo') {
      setShared({
        now: { track, isPlaying: true },
        clock: startClock(DEMO_LENGTH, positionMs),
        note: 'Demo mode has no sound. Connect Spotify to play for real.',
      });
      return;
    }
    try {
      if (how === 'browser') await activateWebPlayer(); // must run inside the tap
      await remote.playTracks(
        list.map((t) => t.uri),
        offset,
        how === 'browser' ? web.deviceId : null,
        positionMs,
      );
      if (how === 'remote') {
        setShared({ now: { track, isPlaying: true }, clock: startClock(track.durationMs ?? 0, positionMs) });
        setTimeout(refreshRemote, 1200);
      }
    } catch (e) {
      if (e instanceof remote.NoDeviceError) {
        if (Platform.OS !== 'web') {
          pending = { list, offset, tries: 0 };
          setNote('Waking up Spotify. Come back to Tint and your music will start.');
          Linking.openURL('spotify:').catch(() => {
            pending = null;
            setNote('Install the Spotify app to play music from Tint.');
          });
        } else {
          setNote('Open Spotify on your phone or computer, play anything for a second, then try again.');
          if (track.url) Linking.openURL(track.url);
        }
      } else {
        setNote((e as Error).message);
      }
    }
  };

  const toggle = async (list: Track[]) => {
    if (!now) return play(list, 0);
    try {
      if (how === 'browser') return void (await webToggle());
      const playing = !now.isPlaying;
      setShared({ now: { ...now, isPlaying: playing }, clock: playing ? resumeClock(s.clock) : pauseClock(s.clock) });
      if (how === 'remote') await (playing ? remote.resume() : remote.pause());
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  const step = async (list: Track[], dir: 1 | -1) => {
    if (dir === 1 && now) noteSkip(now.track, fraction());
    if (how === 'demo') {
      const i = list.findIndex((t) => t.id === now?.track.id);
      const next = list[(i + dir + list.length) % list.length];
      return setShared({ now: { track: next, isPlaying: true }, clock: startClock(DEMO_LENGTH) });
    }
    if (how === 'browser') return void (await (dir === 1 ? webNext() : webPrevious()));
    await (dir === 1 ? remote.next() : remote.previous()).catch(() => {});
    setTimeout(refreshRemote, 800);
  };

  // Jump to a point in the current song.
  const seek = async (positionMs: number) => {
    if (!now) return;
    const dur = clock.durationMs || now.track.durationMs || 0;
    const ms = Math.max(0, dur ? Math.min(positionMs, dur - 500) : positionMs);
    try {
      if (how === 'browser') return void (await webSeek(ms));
      setShared({ clock: { ...s.clock, positionMs: ms, at: Date.now() } });
      if (how === 'remote') {
        await remote.seek(ms);
        setTimeout(refreshRemote, 700);
      }
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  return {
    how,
    now,
    clock,
    note: s.note,
    setNote,
    play,
    toggle,
    seek,
    skip: (list: Track[]) => step(list, 1),
    back: (list: Track[]) => step(list, -1),
    web,
  };
}
