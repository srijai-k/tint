import { useEffect, useRef } from 'react';
import { setArtPalette, setMoodPalette } from '@/lib/aura';
import { DEMO_GRID, gridFromLyrics } from '@/lib/beat';
import { positionOf } from '@/lib/clock';
import { useLayout } from '@/lib/layout';
import { useLyrics } from '@/lib/lyrics';
import { coverColours, paletteFor } from '@/lib/palette';
import { setBeatGrid, setClockReader, setPlaying } from '@/lib/pulse';
import { useSettings } from '@/lib/settings';
import { useStore } from '@/lib/store';
import { useSongMood } from '@/lib/songMood';
import { moodOfTrack } from '@/lib/taste';
import { moodById } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

// Invisible. Lives at the root and keeps the light and the heartbeat in step
// with whatever is playing, on every screen.
export function NowEngine() {
  const { mode, moodId, profile, mixInfo } = useStore();
  const { backdrop: chosen, moodSet } = useSettings();
  // On a computer the whole site always wears the album's colours.
  const { wide } = useLayout();
  const backdrop = wide ? 'cover' : chosen;
  const { now, clock } = usePlayer(mode);
  const track = now?.track ?? null;
  const isPlaying = !!now?.isPlaying;
  const { lyrics } = useLyrics(track, !!track);
  const clockRef = useRef(clock);

  // Mood colours are the light when nothing plays.
  useEffect(() => {
    const m = moodById(moodId);
    setMoodPalette([m.color, m.deep, m.color]);
  }, [moodId, moodSet]);

  // While a song is on, the light is the song's mood (or its cover's colours,
  // if you chose that in Settings).
  const look = useSongMood(track ?? undefined);
  const found = look === 'pending' ? null : look;
  const songMood = found?.mood ?? (track ? moodOfTrack(track, profile, mixInfo?.moods[0] ?? moodId) : null);
  const waiting = look === 'pending';
  useEffect(() => {
    let alive = true;
    // Keep the light as it is until the song's mood is known.
    if (waiting && backdrop === 'mood') return;
    if (!track || !songMood) {
      setArtPalette(null);
      return;
    }
    if (backdrop === 'mood') {
      const m = moodById(songMood);
      setArtPalette([m.color, m.deep, m.color]);
      return;
    }
    paletteFor(track).then((p) => alive && setArtPalette(p, p && coverColours(track)));
    return () => {
      alive = false;
    };
  }, [track, songMood, backdrop, moodSet, waiting]);

  useEffect(() => {
    clockRef.current = clock;
  }, [clock]);

  useEffect(() => {
    setClockReader(() => positionOf(clockRef.current));
    return () => setClockReader(null);
  }, []);

  useEffect(() => setPlaying(isPlaying), [isPlaying]);

  useEffect(() => {
    if (!track) return setBeatGrid(null);
    setBeatGrid(track.uri.startsWith('demo:') ? DEMO_GRID : gridFromLyrics(lyrics));
  }, [track, lyrics]);

  return null;
}
