# Tint

Pick a mood, and Tint builds a mix from the music you already play, plus a few new songs. No AI: plain rules match your artists' genres to each mood.

## Run it

```
npx expo start --web --port 8091
```

Open **http://127.0.0.1:8091** (not `localhost`: Spotify only accepts the number form).

## Connect Spotify

1. Create an app at https://developer.spotify.com/dashboard (the owner needs Spotify Premium).
2. Redirect URIs: `http://127.0.0.1:8091/callback` (web) and `tint://callback` (phone build).
3. Tick **Web API** only.
4. Paste the Client ID into `src/lib/config.ts`. The Client Secret is not needed and should stay private.
5. Development Mode allows up to 5 listeners: add them under **User Management**.

## Spotify limits (Development Mode, 2026)

- No recommendations, audio features or Spotify's own playlists, so moods come from artist genres.
- Search returns at most 10 results per call.
- Playback runs in the Spotify app (Spotify Connect) and needs Premium.
