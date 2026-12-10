// Paste the Client ID of your Spotify app here.
// Create one at https://developer.spotify.com/dashboard (see README.md).
// A Client ID is not a secret: this app uses PKCE, so no client secret is needed.
export const SPOTIFY_CLIENT_ID = '874ff2f550f14603af484672a63c28a0';

export const SPOTIFY_SCOPES = [
  'user-top-read',
  'user-read-recently-played',
  'user-library-read',
  'playlist-read-private',
  'playlist-modify-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  // In-browser playback (Web Playback SDK) needs these three.
  'streaming',
  'user-read-email',
  'user-read-private',
];

// Tint's helper server (the Cloudflare Worker in /worker): reads descriptions
// with a free AI model and fetches how songs sound. Paste its workers.dev URL
// after `npx wrangler deploy`. Empty: no AI, and song sounds only on the phone.
export const TINT_API_URL: string = 'https://tint-api.jaikodali1.workers.dev';
