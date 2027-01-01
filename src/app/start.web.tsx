import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { mountStart, StartActions } from '@/landing/start';
import { loadType } from '@/landing/type';
import { chooseTheme, useSettings } from '@/lib/settings';
import { useStore } from '@/lib/store';
import { MOODS } from '@/lib/theme';
import { useSignIn } from '@/lib/useSignIn';

type Page = ReturnType<typeof mountStart>;

// Changing light or dark rebuilds the app under its root. The page is kept
// across that, so it does not start over.
let kept: { node: HTMLElement; page: Page; act: StartActions } | null = null;
let ending = 0;

// The web's sign-in page, in the landing page's style.
export default function Start() {
  const { mode, onboarded, startDemo } = useStore();
  const { theme } = useSettings();
  const { connect, step, busy, canConnect, error, setup } = useSignIn();
  const root = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<Page | null>(() => kept?.page ?? null);
  const show = mode === 'none';

  const act = useRef<StartActions | null>(null);
  useEffect(() => {
    act.current = { connect, demo: startDemo, home: () => router.replace('/'), theme: chooseTheme };
    if (kept) kept.act = act.current;
  });

  useEffect(() => {
    if (!show || !root.current) return;
    const el = root.current;
    let gone = false;
    clearTimeout(ending);
    if (kept) el.append(kept.node);
    else
      loadType().then(() => {
        if (gone) return;
        const node = document.createElement('div');
        el.append(node);
        const made = mountStart(node, MOODS, () => kept!.act);
        kept = { node, page: made, act: act.current! };
        setPage(made);
      });
    return () => {
      gone = true;
      ending = window.setTimeout(() => {
        kept?.page.destroy();
        kept = null;
      }, 50);
    };
  }, [show]);

  useEffect(() => {
    page?.update({
      step,
      busy,
      canConnect,
      theme,
      error: setup ? 'Spotify is not set up yet. Put its Client ID in src/lib/config.ts.' : error,
    });
  }, [page, step, busy, canConnect, error, setup, theme]);

  if (!show) return <Redirect href={onboarded ? '/mood' : '/create?first=1'} />;
  return <div ref={root} style={{ position: 'fixed', inset: 0, background: '#000' }} />;
}
