import * as AuthSession from 'expo-auth-session';
import { useEffect, useState } from 'react';
import { SPOTIFY_CLIENT_ID, SPOTIFY_SCOPES } from './config';
import { discovery, exchangeCode, isConfigured, redirectUri } from './spotify';
import { useStore } from './store';

// Signing in to Spotify, whatever the page around it looks like.
export function useSignIn() {
  const { ready, step, error, startSpotify } = useStore();
  const [setup, setSetup] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    { clientId: SPOTIFY_CLIENT_ID || 'not-configured', scopes: SPOTIFY_SCOPES, redirectUri, usePKCE: true },
    discovery,
  );

  useEffect(() => {
    if (!response || response.type !== 'success' || !request?.codeVerifier) return;
    exchangeCode(response.params.code, request.codeVerifier)
      .then(() => startSpotify())
      .catch((e) => setAuthError(e?.message ?? 'Could not finish signing in.'));
  }, [response, request, startSpotify]);

  const responseError = response?.type === 'error' ? (response.error?.message ?? 'Spotify sign-in failed.') : null;

  const connect = () => {
    setAuthError(null);
    if (!isConfigured()) return setSetup((s) => !s);
    promptAsync().catch(() =>
      setAuthError('Your browser blocked the Spotify sign-in window. Allow pop-ups for this page, then try again.'),
    );
  };

  return {
    connect,
    setup,
    step,
    busy: !ready || !!step,
    canConnect: ready && !step && (!isConfigured() || !!request),
    error: authError ?? responseError ?? error,
  };
}
