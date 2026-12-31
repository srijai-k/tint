import { Href, Redirect, router, usePathname } from 'expo-router';
import { TabList, TabSlot, TabSlotProps, Tabs, TabTrigger } from 'expo-router/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { LensTabBar, TabItem } from '@/components/LensTabBar';
import { LibraryIcon, NoteIcon, PulseIcon, SearchIcon } from '@/components/icons';
import { useLayout } from '@/lib/layout';
import { sheet } from '@/lib/theme';

const TABS = ['/mood', '/search', '/rediscover', '/taste'];
const ITEMS: TabItem[] = [
  { label: 'Home', Icon: NoteIcon },
  { label: 'Search', Icon: SearchIcon },
  { label: 'Library', Icon: LibraryIcon },
  { label: 'Your sound', Icon: PulseIcon },
];

// No header bar: one glass capsule of tabs at the bottom, with a lens of glass
// you can tap or drag between them.
export default function TabsLayout() {
  const { mode } = useStore();
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  const path = usePathname();
  const index = TABS.indexOf(path);
  // Which tab shows. Decided from the address, not the router's focus flag:
  // that flag goes stale when the tab changes while a page (a playlist, the
  // player) is open on top, which left the old tab drawn under the new one.
  // While such a page is open, the last tab stays behind it.
  const [tab, setTab] = useState(index >= 0 ? path : TABS[0]);
  if (index >= 0 && path !== tab) setTab(path);
  if (mode === 'none') return <Redirect href="/start" />;
  const select = (i: number) => {
    if (i !== index) router.navigate(TABS[i] as Href);
  };

  return (
    <Tabs>
      {/* detachInactiveScreens off: the container is then a plain View on every
          platform. On phones the native container only accepts its own Screen
          type, which the custom renderScreen below does not use. */}
      <TabSlot style={styles.slot} renderFn={screenFor(tab)} detachInactiveScreens={false} />
      {/* TabList must be a direct child of Tabs, and the triggers direct children
          of TabList, or the router cannot find them. */}
      {/* On a computer the sidebar does this. */}
      {!wide && <LensTabBar items={ITEMS} index={index} bottom={insets.bottom + 14} onSelect={select} />}
      {/* The router needs a trigger per tab; the bar above does the touching. */}
      <TabList style={styles.hidden} pointerEvents="none">
        <TabTrigger name="mood" href="/mood" />
        <TabTrigger name="search" href="/search" />
        <TabTrigger name="rediscover" href="/rediscover" />
        <TabTrigger name="taste" href="/taste" />
      </TabList>
    </Tabs>
  );
}

type TabsSlotRenderOptions = NonNullable<TabSlotProps['renderFn']>;

// The default slot lets a screen grow to its content height on web, which
// stops lists from scrolling. This keeps every screen at exactly the viewport.
function screenFor(tab: string): TabsSlotRenderOptions {
  return function renderTab(descriptor, { loaded }) {
    const shown = `/${descriptor.route.name}` === tab;
    if (!loaded && !shown) return null; // lazy: only after first visit
    return (
      <View key={descriptor.route.key} style={[styles.screen, { display: shown ? 'flex' : 'none' }]}>
        {descriptor.render()}
      </View>
    );
  };
}

const styles = sheet(() => ({
  slot: { flex: 1, minHeight: 0 },
  screen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  hidden: { position: 'absolute', width: 0, height: 0, overflow: 'hidden', opacity: 0 },
}));
