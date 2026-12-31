import { Asset } from 'expo-asset';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { mountLanding } from '@/landing/main';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

const SHOTS = {
  home: require('../../assets/landing/home.jpg'),
  library: require('../../assets/landing/library.jpg'),
  search: require('../../assets/landing/search.jpg'),
  recap: require('../../assets/landing/recap.jpg'),
};

// The front door. Anyone already signed in walks straight past it.
export default function Landing() {
  const { ready, mode, onboarded } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const show = ready && mode === 'none';

  useEffect(() => {
    if (!show || !root.current) return;
    const shots = Object.fromEntries(Object.entries(SHOTS).map(([k, m]) => [k, Asset.fromModule(m).uri]));
    return mountLanding(root.current, shots, () => router.replace('/start'));
  }, [show]);

  if (mode !== 'none') return <Redirect href={onboarded ? '/mood' : '/create?first=1'} />;
  return <div ref={root} style={{ position: 'fixed', inset: 0, background: colors.room }} />;
}
