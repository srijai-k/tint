import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';
import { SPOTIFY_CLIENT_ID } from './config';
import { deleteSecret, getSecret, setSecret } from './storage';

export const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

// Native: tint://callback (needs a development build).
// Web: <current origin>/callback, e.g. http://127.0.0.1:8081/callback.
export const redirectUri = AuthSession.makeRedirectUri({ scheme: 'tint', path: 'callback' });

const TOKEN_KEY = 'tint.spotify.tokens';

type StoredTokens = { accessToken: string; refreshToken?: string; expiresAt: number; scope?: string };

let cached: StoredTokens | null = null;

async function save(t: AuthSession.TokenResponse, previousRefresh?: string) {
  cached = {
    accessToken: t.accessToken,
    // Spotify does not always return a new refresh token on refresh.
    refreshToken: t.refreshToken ?? previousRefresh,
    expiresAt: Date.now() + (t.expiresIn ?? 3600) * 1000,
    // Refresh responses may omit scope; keep what was granted at sign-in.
    scope: t.scope ?? cached?.scope,
  };
  await setSecret(TOKEN_KEY, JSON.stringify(cached));
}

export async function exchangeCode(code: string, codeVerifier: string) {
  const t = await AuthSession.exchangeCodeAsync(
    { clientId: SPOTIFY_CLIENT_ID, code, redirectUri, extraParams: { code_verifier: codeVerifier } },
    discovery,
  );
  await save(t);
}

export async function hasSession() {
  if (cached) return true;
  const raw = await getSecret(TOKEN_KEY);
  if (!raw) return false;
  try {
    cached = JSON.parse(raw);
    return true;
  } catch {
    return false;
  }
}

export async function signOut() {
  cached = null;
  await deleteSecret(TOKEN_KEY);
}

export async function accessToken() {
  if (!cached && !(await hasSession())) throw new SpotifyError(401, 'Not signed in');
  const t = cached!;
  if (Date.now() < t.expiresAt - 60_000) return t.accessToken;
  if (!t.refreshToken) throw new SpotifyError(401, 'Session expired');
  const fresh = await AuthSession.refreshAsync({ clientId: SPOTIFY_CLIENT_ID, refreshToken: t.refreshToken }, discovery);
  await save(fresh, t.refreshToken);
  return cached!.accessToken;
}

export class SpotifyError extends Error {
  constructor(
    public status: number,
    message: string,
    public reason?: string,
    public retryAfter?: number, // seconds, for rate limits
  ) {
    super(message);
  }
}

// Small wrapper around the Web API with one retry on rate limiting.
export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}, retry = true): Promise<T> {
  const token = await accessToken();
  // A request that stalls (weak Wi-Fi, phone asleep) gives up instead of hanging forever.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(`https://api.spotify.com/v1${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: abort.signal,
    });
  } catch (e) {
    if (abort.signal.aborted)
      throw new SpotifyError(408, 'Spotify took too long to answer. Check your connection and try again.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) {
    const wait = Number(res.headers.get('Retry-After') ?? '2');
    if (__DEV__) console.log(`[tint] Spotify rate limit on ${path.split('?')[0]}, retry after ${wait}s`);
    // Long waits mean Spotify has paused this app for a while: say so rather than hang.
    if (!retry || wait > 10)
      throw new SpotifyError(429, 'Spotify is limiting requests right now. Wait a minute and try again.', undefined, wait);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return api<T>(path, init, false);
  }
  if (res.status === 204 || res.status === 202) return undefined as T;
  const text = await res.text();
  const json = text ? safeJson(text) : undefined;
  if (!res.ok) {
    const err = json?.error;
    throw new SpotifyError(res.status, err?.message ?? res.statusText, err?.reason ?? json?.reason);
  }
  return json as T;
}

function safeJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

// True when the saved sign-in includes a scope (e.g. 'streaming', added later).
export const hasScope = (scope: string) => !!cached?.scope?.split(' ').includes(scope);

export const isConfigured = () => SPOTIFY_CLIENT_ID.trim().length > 0;
export const isWeb = Platform.OS === 'web';
