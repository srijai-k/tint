import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentRef, forwardRef, ReactNode } from 'react';
import { Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ArrowUpRightIcon, SearchIcon } from './icons';
import { T } from './ui';
import { useLayout } from '@/lib/layout';
import { colors, font, glass, ink, rim, sheet, track } from '@/lib/theme';

// The image-first pieces of the app: big artwork cards with bold titles,
// covers with a title underneath, rows that scroll sideways, a soft gradient
// card for the made-for-you playlist, glass filter chips and a glass search field.

// ---------- Headings ----------

// A screen's top row: a title (or the wordmark) and buttons on the right.
export function TopBar({
  title,
  left,
  right,
  style,
}: {
  title?: string;
  left?: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.top, style]}>
      {left ?? (
        <Text style={styles.topTitle} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      )}
      {right ? <View style={styles.topRight}>{right}</View> : null}
    </View>
  );
}

// "Popular on Calm ........ See all"
export function SectionHead({
  title,
  action,
  onAction,
  style,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={`${action}: ${title}`} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// A row that scrolls sideways, running past the page's side margins.
export function Rail({ children, gap = 12, inset = 20 }: { children: ReactNode; gap?: number; inset?: number }) {
  const { wide } = useLayout();
  // On a computer there is room to show them all, and no swiping sideways.
  if (wide) return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, rowGap: gap + 8 }}>{children}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -inset, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: inset, gap }}
    >
      {children}
    </ScrollView>
  );
}

// ---------- Cards ----------

type Cover = { image?: string; tint?: [string, string] };

function Fill({ image, tint }: Cover) {
  if (image) return <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" transition={400} />;
  const [a, b] = tint ?? colors.artFallback;
  return <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />;
}

// A small frosted label: a dot or round picture, then text.
export function Badge({ label, image, color }: { label: string; image?: string; color?: string }) {
  return (
    <View style={styles.badge}>
      {image ? (
        <Image source={image} style={styles.badgeImage} contentFit="cover" />
      ) : color ? (
        <View style={[styles.badgeDot, { backgroundColor: color }]} />
      ) : null}
      <Text style={styles.badgeText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

// Artwork filling the card, a frosted label on top and a bold title at the
// bottom over a dark fade: "WINDS OF DESTINY".
export const ArtCard = forwardRef<
  ComponentRef<typeof View>,
  Cover & {
    title: string;
    meta?: string;
    badge?: { label: string; image?: string; color?: string };
    width: number;
    height: number;
    radius?: number;
    onPress?: () => void;
  }
>(function ArtCard({ image, tint, title, meta, badge, width, height, radius = 26, onPress }, ref) {
  const body = (
    <View ref={ref} collapsable={false} style={[styles.art, { width, height, borderRadius: radius }]}>
      <Fill image={image} tint={tint} />
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.78)']}
        locations={[0.3, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      {badge && (
        <View style={styles.artTop}>
          <Badge {...badge} />
        </View>
      )}
      <View style={styles.artBottom}>
        {meta ? (
          <Text style={styles.artMeta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        <Text style={[styles.artTitle, { fontSize: width > 200 ? 24 : 20, lineHeight: width > 200 ? 25 : 21 }]} numberOfLines={2}>
          {title.toUpperCase()}
        </Text>
      </View>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.9 : 1 })}
    >
      {body}
    </Pressable>
  );
});

// A cover with its title and a line underneath, like an album in a shelf.
export const TileCard = forwardRef<
  ComponentRef<typeof View>,
  Cover & { title: string; sub?: string; size: number; round?: boolean; onPress?: () => void; label?: string }
>(function TileCard({ image, tint, title, sub, size, round, onPress, label }, ref) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      style={({ pressed }) => ({ width: size, transform: [{ scale: pressed ? 0.97 : 1 }], opacity: pressed ? 0.85 : 1 })}
    >
      <View
        ref={ref}
        collapsable={false}
        style={[styles.tile, { width: size, height: size, borderRadius: round ? size / 2 : Math.min(22, size * 0.14) }]}
      >
        <Fill image={image} tint={tint} />
      </View>
      <Text style={[styles.tileTitle, round && { textAlign: 'center' }]} numberOfLines={1}>
        {title}
      </Text>
      {sub ? (
        <Text style={[styles.tileSub, round && { textAlign: 'center' }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </Pressable>
  );
});

// The bright card that leads to the made-for-you playlist: a soft gradient of the
// mood's light, a title, a line and a round arrow.
export const PromoCard = forwardRef<
  ComponentRef<typeof View>,
  { title: string; sub: string; colors: [string, string, string]; onPress: () => void; label?: string }
>(function PromoCard({ title, sub, colors: c, onPress, label }, ref) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed ? 0.92 : 1 })}
    >
      <View ref={ref} collapsable={false} style={styles.promo}>
        <LinearGradient colors={c} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
          locations={[0, 0.6]}
          style={StyleSheet.absoluteFill}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.promoTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.promoSub} numberOfLines={2}>
            {sub}
          </Text>
        </View>
        <View style={styles.promoGo}>
          <ArrowUpRightIcon size={15} color="#fff" />
        </View>
      </View>
    </Pressable>
  );
});

// A filter pill. The one that is on fills with a gradient.
export function FilterChip({
  label,
  on,
  glow,
  dot,
  onPress,
}: {
  label: string;
  on?: boolean;
  glow?: [string, string];
  dot?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!on }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.filter, !on && styles.filterOff, { opacity: pressed ? 0.8 : 1 }]}
    >
      {on && (
        <LinearGradient
          colors={glow ?? [colors.pill, colors.pillSoft]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 999 }]}
        />
      )}
      {dot && !on ? <View style={[styles.badgeDot, { backgroundColor: dot }]} /> : null}
      <Text style={[styles.filterText, on && { color: glow ? '#fff' : colors.onPill }]}>{label}</Text>
    </Pressable>
  );
}

// A search field that is a button: tapping it opens Search.
export function SearchButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="search"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.search, { opacity: pressed ? 0.8 : 1 }]}
    >
      <SearchIcon size={17} color="rgba(20,20,22,0.45)" />
      <T v="body" style={{ color: ink(0.4) }}>
        {label}
      </T>
    </Pressable>
  );
}

// The top of a playlist or mix: its covers blurred into a card, the title in
// the middle and a strip of covers along the bottom.
export function Hero({ covers, title, sub, children }: { covers: Cover[]; title: string; sub?: string; children?: ReactNode }) {
  const first = covers.find((c) => c.image || c.tint) ?? {};
  const strip = covers.filter((c) => c.image || c.tint).slice(0, 4);
  return (
    <View style={styles.hero}>
      <Fill {...first} />
      {first.image ? <Image source={first.image} blurRadius={50} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <LinearGradient colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.3)']} style={StyleSheet.absoluteFill} />
      <Text style={styles.heroTitle} numberOfLines={3}>
        {title}
      </Text>
      {sub ? (
        <Text style={styles.heroSub} numberOfLines={2}>
          {sub}
        </Text>
      ) : null}
      {strip.length > 0 && (
        <View style={styles.strip}>
          {strip.map((c, i) => (
            <View key={i} style={styles.stripItem}>
              <Fill {...c} />
            </View>
          ))}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = sheet(() => ({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  topTitle: { fontFamily: font.light, fontSize: 34, letterSpacing: track(34, -0.035), color: colors.white, flexShrink: 1 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontFamily: font.medium, fontSize: 18, letterSpacing: track(18, -0.015), color: colors.white },
  sectionAction: { fontFamily: font.medium, fontSize: 13, color: ink(0.45) },
  art: { overflow: 'hidden', backgroundColor: colors.surface, justifyContent: 'space-between' },
  artTop: { padding: 10, alignItems: 'flex-start' },
  artBottom: { padding: 16, gap: 6 },
  artMeta: { fontFamily: font.medium, fontSize: 12, color: 'rgba(255,255,255,0.78)' },
  artTitle: { fontFamily: font.bold, color: '#fff', letterSpacing: -0.3 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingLeft: 5,
    paddingRight: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(24,24,26,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    maxWidth: '100%',
  },
  badgeImage: { width: 20, height: 20, borderRadius: 10 },
  badgeDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 4 },
  badgeText: { fontFamily: font.semibold, fontSize: 11.5, color: '#fff', flexShrink: 1 },
  tile: { overflow: 'hidden', backgroundColor: colors.surface },
  tileTitle: { fontFamily: font.medium, fontSize: 13.5, color: colors.white, marginTop: 9 },
  tileSub: { fontFamily: font.regular, fontSize: 12, color: ink(0.48), marginTop: 2 },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 92,
    paddingHorizontal: 22,
    paddingVertical: 18,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  promoTitle: { fontFamily: font.medium, fontSize: 21, letterSpacing: track(21, -0.02), color: '#fff' },
  promoSub: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 17, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  promoGo: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filter: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    overflow: 'hidden',
  },
  filterOff: { backgroundColor: glass(0.55), borderWidth: 1, borderColor: rim(0.9) },
  filterText: { fontFamily: font.medium, fontSize: 13.5, color: ink(0.78) },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.95),
  },
  hero: {
    borderRadius: 30,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 34,
    paddingHorizontal: 22,
    paddingBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: colors.surface,
  },
  heroTitle: {
    fontFamily: font.light,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: track(30, -0.025),
    color: '#fff',
    textAlign: 'center',
  },
  heroSub: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    marginTop: 8,
  },
  strip: { flexDirection: 'row', gap: 8, marginTop: 22, alignSelf: 'stretch' },
  stripItem: { flex: 1, aspectRatio: 0.82, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
}));
