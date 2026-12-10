import { useEffect, useRef, useState } from 'react';
import { positionOf } from './clock';
import { noteOffVibe } from './learn';
import { useStore } from './store';
import type { Recipe, Track } from './taste';
import { usePlayer } from './usePlayer';
import { activateWebPlayer } from './webPlayer';

// Say what you want and it starts playing: the songs are picked and queued
// straight away, without a playlist page in between. Returns false when
// nothing matched.
//
// Picking the best songs takes a while (the picker reads your listening and
// checks new songs on Spotify), so a song of yours that fits starts at once,
// and the full pick takes over behind it when ready, without stopping it.
let request = 0; // a newer request replaces an older one still picking
export function useQuickPlay() {
  const { makeMix, mode } = useStore();
  const { play, how, now, clock } = usePlayer(mode);
  const live = useRef({ now, clock, play });
  useEffect(() => {
    live.current = { now, clock, play };
  }, [now, clock, play]);
  return async (recipe: Recipe) => {
    const mine = ++request;
    // The browser only lets sound start from a tap: unlock the player now,
    // while it is still the tap.
    if (how === 'browser') activateWebPlayer();
    const full = makeMix(recipe);
    const quick = mode === 'demo' ? [] : await makeMix(recipe, undefined, true);
    if (quick.length) {
      await play(quick, 0);
      // The rest of the queue follows from the full pick.
      full
        .then(async (tracks) => {
          if (mine !== request || !tracks.length) return;
          const cur = live.current.now?.track;
          const keep = cur ? quick.find((t) => t.id === cur.id) : undefined;
          const list = keep ? [keep, ...tracks.filter((t) => t.id !== keep.id)] : tracks;
          await live.current.play(list, 0, keep ? positionOf(live.current.clock) : 0);
        })
        .catch(() => {});
      return true;
    }
    const tracks = await full;
    if (mine !== request || !tracks.length) return false;
    await play(tracks, 0);
    return true;
  };
}

// Words that change what is playing rather than ask for something new:
// "more upbeat", "no english songs", "slower"...
const NUDGE =
  /^(more|less|fewer|no|not|without|but|add|only|slower|faster|happier|sadder|calmer|louder|softer|darker|brighter|older|newer|also)/i;

// The recipe for a change typed while music plays. A nudge keeps the current
// vibe and adds to it; anything else starts fresh.
export function changeRecipe(typed: string, current: Recipe | undefined, taste: string): Recipe {
  const text = typed.trim();
  if (current && NUDGE.test(text)) {
    const before = current.text.trim();
    return { moods: before ? [] : current.moods, text: before ? `${before}, but ${text}` : text, taste };
  }
  return { moods: [], text, taste };
}

// "Not this vibe" while picked songs play: move on at once, remember that
// this song missed what you asked for, then pick the rest of the queue again
// without it or songs like it. The song that is on by then keeps playing.
export function useNotThisVibe() {
  const { makeMix, mixInfo, mix, mode } = useStore();
  const { skip, play, now, clock } = usePlayer(mode);
  const live = useRef({ now, clock });
  useEffect(() => {
    live.current = { now, clock };
  }, [now, clock]);
  const [busy, setBusy] = useState(false);

  const run = async (t: Track) => {
    const recipe = mixInfo?.recipe;
    if (!recipe) return skip(mix);
    noteOffVibe(t, recipe.text || recipe.moods.join(', '));
    const avoid = [...(recipe.avoid ?? []), { id: t.id, name: t.name, artists: t.artists.map((a) => a.name) }].slice(-20);
    await skip(mix);
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 1200)); // let the next song settle in
      const cur = live.current.now?.track;
      const keep = cur && cur.id !== t.id ? cur : undefined;
      const list = await makeMix({ ...recipe, avoid }, keep);
      if (list.length > (keep ? 1 : 0)) await play(list, 0, keep ? positionOf(live.current.clock) : 0);
    } finally {
      setBusy(false);
    }
  };
  return { run, busy };
}
