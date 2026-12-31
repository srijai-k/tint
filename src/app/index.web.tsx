import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold';
import { InterTight_700Bold } from '@expo-google-fonts/inter-tight/700Bold';
import { Asset } from 'expo-asset';
import { loadAsync } from 'expo-font';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { mountLanding } from '@/landing/main';
import { useStore } from '@/lib/store';

const SHOTS = {
  home: require('../../assets/landing/home.jpg'),
  library: require('../../assets/landing/library.jpg'),
  recap: require('../../assets/landing/recap.jpg'),
  search: require('../../assets/landing/search.jpg'),
  sound: require('../../assets/landing/sound.jpg'),
  'p-chill': require('../../assets/landing/p-chill.jpg'),
  'p-energy': require('../../assets/landing/p-energy.jpg'),
  'p-focus': require('../../assets/landing/p-focus.jpg'),
  'p-happy': require('../../assets/landing/p-happy.jpg'),
  'p-mellow': require('../../assets/landing/p-mellow.jpg'),
  'p-party': require('../../assets/landing/p-party.jpg'),
};

// The front door. Anyone already signed in walks straight past it.
export default function Landing() {
  const { ready, mode, onboarded } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const show = ready && mode === 'none';

  useEffect(() => {
    if (!show || !root.current) return;
    const el = root.current;
    let stop: (() => void) | undefined;
    let gone = false;
    const shots = Object.fromEntries(Object.entries(SHOTS).map(([k, m]) => [k, Asset.fromModule(m).uri]));
    loadAsync({ InterTight_600SemiBold, InterTight_700Bold })
      .catch(() => {})
      .then(() => {
        if (!gone) stop = mountLanding(el, shots, () => router.replace('/start'));
      });
    return () => {
      gone = true;
      stop?.();
    };
  }, [show]);

  if (mode !== 'none') return <Redirect href={onboarded ? '/mood' : '/create?first=1'} />;
  return <div ref={root} style={{ position: 'fixed', inset: 0, background: '#000' }} />;
}
