import { Href, router, useNavigationContainerRef, usePathname } from 'expo-router';
import { StackActions, TabActions } from 'expo-router/react-navigation';
import { ComponentType, ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Reanimated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Avatar } from './Avatar';
import { LibraryIcon, NoteIcon, PulseIcon, SearchIcon, CalendarIcon, SidebarIcon, SlidersIcon } from './icons';
import { T } from './ui';
import { setSidebarOpen, ShellLeft, SIDE, useLayout, useSidebarOpen } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { colors, font, glass, ink, moodById, rim, sheet } from '@/lib/theme';

type Item = { label: string; href: string; Icon: ComponentType<{ size?: number; color?: string }> };

const EASE = Easing.bezier(0.4, 0, 0.2, 1);

const MAIN: Item[] = [
  { label: 'Home', href: '/mood', Icon: NoteIcon },
  { label: 'Search', href: '/search', Icon: SearchIcon },
  { label: 'Library', href: '/rediscover', Icon: LibraryIcon },
  { label: 'Your sound', href: '/taste', Icon: PulseIcon },
];
const MORE: Item[] = [
  { label: 'Recap', href: '/recap', Icon: CalendarIcon },
  { label: 'Settings', href: '/settings', Icon: SlidersIcon },
];

// Where each row sits, top to bottom, so one pill can glide between them.
const ROW = 44;
const GAP = 4;
const RULE = 14 + 1 + 14; // the line between the two groups, with its margins
function rowTop(href: string): number | null {
  const a = MAIN.findIndex((i) => i.href === href);
  if (a >= 0) return a * (ROW + GAP);
  const b = MORE.findIndex((i) => i.href === href);
  if (b >= 0) return MAIN.length * (ROW + GAP) - GAP + RULE + b * (ROW + GAP);
  return null;
}
const GLIDE = { damping: 18, stiffness: 220, mass: 0.8 };

// On a computer, the app sits to the right of a sidebar: the pages you can go
// to, and you at the bottom. On a phone it is not there at all.
export function Shell({ children }: { children: ReactNode }) {
  const { wide } = useLayout();
  const { mode, onboarded } = useStore();
  const path = usePathname();
  const open = useSidebarOpen();
  // Not on the welcome screen, the sign-in return or first-time onboarding.
  const away = path === '/' || path === '/start' || path === '/callback' || (path === '/create' && !onboarded);
  const on = wide && mode !== 'none' && !away;
  const [w] = useState(() => new Animated.Value(open ? SIDE : 0));

  // Slide shut, then let the pages take the room.
  const close = () =>
    Animated.timing(w, { toValue: 0, duration: 280, easing: EASE, useNativeDriver: false }).start(({ finished }) => {
      if (finished) setSidebarOpen(false);
    });
  // Make room, then slide open.
  const reopen = () => {
    w.setValue(0);
    setSidebarOpen(true);
    Animated.timing(w, { toValue: SIDE, duration: 300, easing: EASE, useNativeDriver: false }).start();
  };

  // The same two children every time, so nothing under them is rebuilt when
  // the sidebar comes or goes: the page you are on stays as it is.
  return (
    <View style={styles.shell}>
      {!on ? null : open ? (
        <Animated.View style={[styles.slide, { width: w }]}>
          <Sidebar onClose={close} />
        </Animated.View>
      ) : (
        <Reanimated.View entering={FadeIn.duration(220).delay(60)} style={styles.reopenWrap}>
          <Pressable
            onPress={reopen}
            accessibilityRole="button"
            accessibilityLabel="Open the sidebar"
            style={({ pressed }) => [styles.reopen, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}
          >
            <SidebarIcon size={18} color={colors.white} />
          </Pressable>
        </Reanimated.View>
      )}
      <View style={styles.main}>
        <ShellLeft.Provider value={on && open ? SIDE : 0}>{children}</ShellLeft.Provider>
      </View>
    </View>
  );
}

// The navigator holding the main pages (it sits under a hidden root route).
type NavState = { key?: string; routes?: { name: string; state?: NavState }[] };
function stackWithTabs(state: NavState | undefined): { key: string; tabs?: string } | null {
  if (!state?.routes) return null;
  const tabs = state.routes.find((r) => r.name === '(tabs)');
  if (tabs && state.key) return { key: state.key, tabs: tabs.state?.key };
  for (const r of state.routes) {
    const found = stackWithTabs(r.state);
    if (found) return found;
  }
  return null;
}

function Sidebar({ onClose }: { onClose: () => void }) {
  const path = usePathname();
  const { profile, mode, moodId } = useStore();
  const tone = moodById(moodId);
  const name = mode === 'demo' ? 'Demo' : (profile?.displayName ?? '');
  const nav = useNavigationContainerRef();
  const go = (href: string) => {
    if (href === path) return;
    const onTab = MAIN.some((i) => i.href === path);
    const main = MAIN.some((i) => i.href === href);
    if (onTab) {
      if (main) router.navigate(href as Href);
      else router.push(href as Href);
      return;
    }
    // A page (player, playlist, Recap...) is open over the main pages.
    // navigate() would stack a second copy of the main pages on top, and
    // since pages are see-through both would show: go back to the ones
    // underneath instead, or swap this page for the new one.
    const stack = main ? stackWithTabs(nav.getRootState()) : null;
    if (stack) {
      nav.dispatch({ ...StackActions.popTo('(tabs)'), target: stack.key });
      // ...and switch their tab (they keep the same navigator underneath).
      if (stack.tabs) nav.dispatch({ ...TabActions.jumpTo(href.slice(1)), target: stack.tabs });
    } else router.replace(href as Href);
  };
  return (
    <View style={styles.side}>
      <View style={styles.head}>
        <T v="heading" style={styles.brand}>
          tint
        </T>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close the sidebar"
          style={({ pressed }) => [styles.close, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}
        >
          <SidebarIcon size={17} color={ink(0.62)} />
        </Pressable>
      </View>
      <View>
        <Glide top={rowTop(path)} />
        <View style={{ gap: GAP }}>
          {MAIN.map((i) => (
            <Row key={i.href} item={i} on={path === i.href} onPress={() => go(i.href)} />
          ))}
        </View>
        <View style={styles.rule} />
        <View style={{ gap: GAP }}>
          {MORE.map((i) => (
            <Row key={i.href} item={i} on={path === i.href} onPress={() => go(i.href)} />
          ))}
        </View>
      </View>
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => go('/taste')} accessibilityRole="button" accessibilityLabel="Your sound" style={styles.me}>
        <Avatar name={name} colors={[tone.color, tone.deep]} size={38} />
        <View style={{ flex: 1 }}>
          <Text style={styles.meName} numberOfLines={1}>
            {name || 'You'}
          </Text>
          <T v="small" numberOfLines={1}>
            {mode === 'demo' ? 'Demo music' : 'Spotify'}
          </T>
        </View>
      </Pressable>
    </View>
  );
}

// The dark pill behind the page you are on. It glides to the next one, with a
// little stretch while it moves, and fades away on pages not in the list.
function Glide({ top }: { top: number | null }) {
  const y = useSharedValue(top ?? 0);
  const shown = useSharedValue(top === null ? 0 : 1);
  const stretch = useSharedValue(1);
  useEffect(() => {
    if (top === null) {
      shown.set(withTiming(0, { duration: 180 }));
      return;
    }
    if (shown.get() < 0.05)
      y.set(top); // coming back: appear in place
    else {
      const far = Math.min(1, Math.abs(top - y.get()) / 200);
      stretch.set(withTiming(1 + 0.18 * far, { duration: 120 }, () => stretch.set(withSpring(1, GLIDE))));
      y.set(withSpring(top, GLIDE));
    }
    shown.set(withTiming(1, { duration: 180 }));
  }, [top, y, shown, stretch]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: y.get() }, { scaleY: stretch.get() }, { scaleX: 1 - (stretch.get() - 1) * 0.25 }],
  }));
  return <Reanimated.View pointerEvents="none" style={[styles.glide, { backgroundColor: colors.pill }, style]} />;
}

function Row({ item, on, onPress }: { item: Item; on: boolean; onPress: () => void }) {
  const [hover, setHover] = useState(false);
  const { Icon } = item;
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      accessibilityRole="link"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [
        styles.row,
        !on && hover ? { backgroundColor: glass(0.6) } : null,
        { transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}
    >
      <Icon size={18} color={on ? colors.onPill : ink(0.62)} />
      <Text style={[styles.label, { color: on ? colors.onPill : colors.white }]}>{item.label}</Text>
    </Pressable>
  );
}

const styles = sheet(() => ({
  shell: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, minWidth: 0, minHeight: 0 },
  slide: { overflow: 'hidden' },
  side: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0, // slides out to the left as its box narrows
    width: SIDE,
    paddingTop: 28,
    paddingBottom: 18,
    paddingHorizontal: 14,
    borderRightWidth: 1,
    borderRightColor: rim(0.5),
    backgroundColor: glass(0.35),
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 26 },
  brand: { fontFamily: font.bold, fontSize: 24, letterSpacing: -1, marginLeft: 12 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  reopenWrap: { position: 'absolute', left: 16, top: 18, zIndex: 10 },
  reopen: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: glass(0.7),
    borderWidth: 1,
    borderColor: rim(0.6),
  },
  glide: { position: 'absolute', top: 0, left: 0, right: 0, height: ROW, borderRadius: ROW / 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: ROW, paddingHorizontal: 14, borderRadius: ROW / 2 },
  label: { fontFamily: font.medium, fontSize: 14.5 },
  rule: { height: 1, backgroundColor: ink(0.08), marginVertical: 14, marginHorizontal: 12 },
  me: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 24, backgroundColor: glass(0.5) },
  meName: { fontFamily: font.medium, fontSize: 14, color: colors.white },
}));
