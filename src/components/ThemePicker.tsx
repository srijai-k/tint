import { ComponentRef, useRef } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { chooseTheme, useSettings } from '@/lib/settings';
import { keepScroll, keptScroll } from '@/lib/theme';
import { Segmented } from './Segmented';

// Light, dark or match the device. Switching changes the colours in place.
export function ThemePicker({ device = 'Match device' }: { device?: string }) {
  const { theme } = useSettings();
  return (
    <Segmented
      label="Appearance"
      value={theme}
      options={[
        ['light', 'Light'],
        ['dark', 'Dark'],
        ['system', device],
      ]}
      onPick={chooseTheme}
    />
  );
}

// Props for a ScrollView that comes back at the same place after the theme
// redraws the app.
export function useKeptScroll(id: string) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const restored = useRef(false);
  return {
    ref,
    scrollEventThrottle: 32,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      keepScroll(id, e.nativeEvent.contentOffset.y);
    },
    onContentSizeChange: () => {
      if (restored.current) return;
      restored.current = true;
      const y = keptScroll(id);
      if (y > 0) ref.current?.scrollTo({ y, animated: false });
    },
  };
}
