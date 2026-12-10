import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { accessToken, hasScope } from './spotify';
import { Clock, positionOf, STOPPED } from './clock';
import { Track } from './taste';

// Turns this browser tab into a Spotify speaker (Spotify Web Playback SDK).
// Desktop browsers only: Spotify does not support it in mobile browsers,
// where Tint falls back to controlling the Spotify app.

export type WebPlayerStatus = 'off' | 'loading' | 'ready' | 'reconnect' | 'unsupported' | 'error';

type State = {
  status: WebPlayerStatus;
  deviceId: string | null;
  message: string | null;
  track: Track | null;
  paused: boolean;
  clock: Clock;
};

// Just the parts of the SDK this file uses.
type SdkPlayer = {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(event: string, cb: (data: any) => void): void;
  togglePlay(): Promise<void>;
  nextTrack(): Promise<void>;
  seek(positionMs: number): Promise<void>;
  getCurrentState(): Promise<any>;
  activateElement?(): Promise<void>;
};

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (opts: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SdkPlayer;
    };
  }
}

let state: State = { status: 'off', deviceId: null, message: null, track: null, paused: true, clock: STOPPED };
let poll: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();
let player: SdkPlayer | null = null;
let scriptLoaded = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useWebPlayer() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

const toTrack = (t: any): Track => ({
  id: t.id ?? t.uri,
  uri: t.uri,
  name: t.name,
  artists: (t.artists ?? []).map((a: any) => ({ id: a.uri, name: a.name })),
  album: t.album?.name ?? '',
  image: t.album?.images?.[0]?.url,
  durationMs: t.duration_ms,
});

function applyState(s: any) {
  if (!s) return set({ track: null, paused: true, clock: STOPPED });
  const current = s.track_window?.current_track;
  const now = Date.now();
  // The player says when it measured the position; count from then, not from
  // when the message reached us (that delay is what made lyrics run late).
  const at = typeof s.timestamp === 'number' && Math.abs(now - s.timestamp) < 5000 ? s.timestamp : now;
  const next: Clock = { positionMs: s.position ?? 0, at, playing: !s.paused, durationMs: s.duration ?? 0 };
  const track = current ? toTrack(current) : null;
  // A reading that agrees with where we already think the song is (within a
  // tenth of a second) is left alone, so the lyrics never stutter backwards.
  const same = track?.id === state.track?.id && next.playing === state.clock.playing;
  if (same && Math.abs(positionOf(next) - positionOf(state.clock)) < 100) return set({ track, paused: !!s.paused });
  set({ track, paused: !!s.paused, clock: next });
}

function createPlayer() {
  if (!window.Spotify || player) return;
  player = new window.Spotify.Player({
    name: 'Tint',
    volume: 0.8,
    getOAuthToken: (cb) => {
      accessToken()
        .then(cb)
        .catch(() => set({ status: 'reconnect', message: 'Your Spotify sign-in expired. Reconnect to keep playing.' }));
    },
  });

  player.addListener('ready', ({ device_id }) => set({ status: 'ready', deviceId: device_id, message: null }));
  player.addListener('not_ready', () => set({ status: 'loading', deviceId: null }));
  player.addListener('initialization_error', () =>
    set({ status: 'unsupported', message: 'This browser cannot play Spotify directly, so Tint will use the Spotify app.' }),
  );
  player.addListener('authentication_error', () =>
    set({
      status: 'reconnect',
      message: 'Spotify did not allow playback here. Tick "Web Playback SDK" in your Spotify app settings, then reconnect.',
    }),
  );
  player.addListener('account_error', () => set({ status: 'error', message: 'Playing in the browser needs Spotify Premium.' }));
  player.addListener('playback_error', ({ message }) => set({ message: `Playback problem: ${message}` }));
  player.addListener('player_state_changed', applyState);
  // The SDK only reports on changes; re-read now and then to keep lyrics in sync.
  poll = setInterval(
    () =>
      player
        ?.getCurrentState()
        .then(applyState)
        .catch(() => {}),
    1000,
  );

  player.connect().then((ok) => {
    if (!ok) set({ status: 'error', message: 'Could not start the browser player.' });
  });
}

export function startWebPlayer() {
  if (Platform.OS !== 'web') return set({ status: 'unsupported' });
  if (state.status !== 'off' && state.status !== 'reconnect') return;
  // Sign-ins from before in-browser playback was added lack the 'streaming' permission.
  if (!hasScope('streaming')) {
    return set({ status: 'reconnect', message: 'Reconnect Spotify once to let Tint play music right here.' });
  }
  set({ status: 'loading', message: null });
  if (window.Spotify) return createPlayer();
  window.onSpotifyWebPlaybackSDKReady = createPlayer;
  if (!scriptLoaded) {
    scriptLoaded = true;
    const s = document.createElement('script');
    s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.async = true;
    s.onerror = () => set({ status: 'unsupported', message: 'Could not load the Spotify player.' });
    document.body.appendChild(s);
  }
}

export function stopWebPlayer() {
  if (poll) clearInterval(poll);
  poll = null;
  player?.disconnect();
  player = null;
  set({ status: 'off', deviceId: null, message: null, track: null, paused: true, clock: STOPPED });
}

// Browsers only allow sound after a tap; call this inside the tap handler.
export async function activateWebPlayer() {
  await player?.activateElement?.().catch(() => {});
}

export const webToggle = () => player?.togglePlay();
export const webNext = () => player?.nextTrack();
// Jump to a point in the song. The clock moves at once so the screen
// doesn't wait for Spotify to confirm.
export async function webSeek(positionMs: number) {
  set({ clock: { ...state.clock, positionMs, at: Date.now() } });
  await player?.seek(Math.round(positionMs));
}
export const webPrevious = () => (player as any)?.previousTrack?.();
