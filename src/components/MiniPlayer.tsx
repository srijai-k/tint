import { router, usePathname } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { positionOf } from '@/lib/clock';
import { useLayout } from '@/lib/layout';
import { beat } from '@/lib/pulse';
import { useStore } from '@/lib/store';
import { colors, glass, ink, redrawing, sheet } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';
import { PauseIcon, PlayIcon } from './icons';
import { morphFrom } from './Morph';
import { Art, Circle, T } from './ui';

const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const TAB_ROUTES = ['/mood', '/search', '/taste', '/rediscover'];

// A dark capsule that follows you across screens while music plays: cover,
// song, a ring-style pause button and a thin timeline along the bottom.
export function MiniPlayer() {
  const path = usePathname();
  const { mode, mix } = useStore();
  const { now, toggle, clock } = usePlayer(mode);
  const insets = useSafeAreaInsets();
  const [show] = useState(() => new Animated.Value(redrawing ? 1 : 0));
  const [, force] = useState(0);
  const capsule = useRef<ComponentRef<typeof View>>(null);

  const { wide } = useLayout();
  const onTabs = TAB_ROUTES.includes(path);
  const visible = !!now && (onTabs || path === '/mix');
  const playing = !!now?.isPlaying;

  useEffect(() => {
    Animated.timing(show, { toValue: visible ? 1 : 0, duration: 600, easing: EASE, useNativeDriver: true }).start();
  }, [visible, show]);

  // Move the timeline once a second while playing.
  useEffect(() => {
    if (!playing || !visible) return;
    const t = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [playing, visible]);

  if (!now) return null;
  const pct = clock.durationMs ? Math.min(1, positionOf(clock) / clock.durationMs) : 0;
  const artists = now.track.artists.map((a) => a.name).join(', ');
  // The player grows out of this capsule, starting from a copy of what it shows.
  const open = () =>
    morphFrom(
      capsule.current,
      28,
      () => router.push('/player'),
      <View style={[styles.open, { padding: 8, flex: 1 }]}>
        <Art image={now.track.image} tint={now.track.tint} title="" size={48} radius={14} />
        <View style={{ flex: 1 }}>
          <T v="heading" numberOfLines={1}>
            {now.track.name}
          </T>
          <T v="small" numberOfLines={1}>
            {artists}
          </T>
        </View>
      </View>,
    );

  return (
    <Animated.View
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[
        styles.dock,
        {
          bottom: insets.bottom + (onTabs && !wide ? 84 : 18),
          opacity: show,
          transform: [{ translateY: show.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
        },
      ]}
    >
      <View ref={capsule} style={[styles.capsule, Platform.OS === 'web' && (frost as object)]}>
        <Pressable
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={`Now playing ${now.track.name}. Open the player`}
          style={({ pressed }) => [styles.open, { opacity: pressed ? 0.8 : 1 }]}
        >
          <Animated.View style={{ transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }}>
            <Art image={now.track.image} tint={now.track.tint} title="" size={48} radius={14} />
          </Animated.View>
          <View style={{ flex: 1 }}>
            <T v="heading" numberOfLines={1}>
              {now.track.name}
            </T>
            <T v="small" numberOfLines={1}>
              {now.track.artists.map((a) => a.name).join(', ')}
            </T>
          </View>
        </Pressable>
        <Circle label={playing ? 'Pause' : 'Play'} ring onPress={() => toggle(mix)}>
          {playing ? <PauseIcon size={15} color={colors.white} /> : <PlayIcon size={15} color={colors.white} />}
        </Circle>
        <View pointerEvents="none" style={styles.line}>
          <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors.white, borderRadius: 1 }} />
        </View>
      </View>
    </Animated.View>
  );
}

// Frosted glass (web only; not in React Native's style types).
const frost = { backdropFilter: 'blur(22px) saturate(1.4)' };

const styles = sheet(() => ({
  dock: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  capsule: {
    width: '100%',
    maxWidth: 488,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 8,
    paddingRight: 12,
    borderRadius: 28,
    backgroundColor: glass(0.94),
    borderWidth: 1,
    borderColor: colors.edge,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 14 },
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { position: 'absolute', left: 22, right: 22, bottom: 0, height: 2, backgroundColor: ink(0.1) },
}));
