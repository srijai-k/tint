import { Platform } from 'react-native';
import { api, SpotifyError } from './spotify';
import { Track, toTrack } from './taste';

// Playback goes through Spotify Connect: the music plays in the Spotify app
// (phone, laptop or speaker) and Tint acts as the remote. Needs Premium.

export type NowPlaying = { track: Track; isPlaying: boolean; progressMs: number; durationMs: number } | null;

export class NoDeviceError extends Error {}

export async function playTracks(uris: string[], offset = 0, deviceId?: string | null, positionMs = 0) {
  const at = positionMs > 0 ? { position_ms: Math.round(positionMs) } : {};
  try {
    const target = deviceId ? `?device_id=${deviceId}` : '';
    await api(`/me/player/play${target}`, { method: 'PUT', body: { uris, offset: { position: offset }, ...at } });
  } catch (e) {
    if (!(e instanceof SpotifyError) || e.status !== 404) throw e;
    // No active device: wake the first available one and try again.
    const { devices } = await api<{ devices: { id: string; type?: string; is_restricted?: boolean }[] }>('/me/player/devices');
    const usable = (devices ?? []).filter((d) => !d.is_restricted);
    if (!usable.length) throw new NoDeviceError('Open Spotify on any device first');
    // On a phone, play on the phone rather than a laptop left on somewhere.
    const pick = (Platform.OS !== 'web' && usable.find((d) => d.type === 'Smartphone')) || usable[0];
    await api(`/me/player/play?device_id=${pick.id}`, {
      method: 'PUT',
      body: { uris, offset: { position: offset }, ...at },
    });
  }
}

export const pause = () => api('/me/player/pause', { method: 'PUT' });
export const resume = () => api('/me/player/play', { method: 'PUT' });
export const seek = (positionMs: number) =>
  api(`/me/player/seek?position_ms=${Math.max(0, Math.round(positionMs))}`, { method: 'PUT' });
export const next = () => api('/me/player/next', { method: 'POST' });
export const previous = () => api('/me/player/previous', { method: 'POST' });

export async function nowPlaying(): Promise<NowPlaying> {
  const r = await api<any>('/me/player/currently-playing');
  if (!r?.item || r.item.type !== 'track') return null;
  return {
    track: toTrack(r.item),
    isPlaying: !!r.is_playing,
    progressMs: r.progress_ms ?? 0,
    durationMs: r.item.duration_ms ?? 0,
  };
}

export async function saveAsPlaylist(name: string, uris: string[]) {
  const pl = await api<any>('/me/playlists', {
    method: 'POST',
    body: { name, public: false, description: 'Made with Tint' },
  });
  await api(`/playlists/${pl.id}/items`, { method: 'POST', body: { uris } });
  return { url: pl.external_urls?.spotify as string | undefined, id: pl.id as string };
}
