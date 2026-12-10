import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { beat } from '@/lib/pulse';
import { Track } from '@/lib/taste';
import { colors, font, sheet, veil } from '@/lib/theme';
import { Art, T } from './ui';

// A song in a list: rounded cover, title, artist and a short note.
export function TrackRow({
  track,
  note,
  isNew,
  active,
  accent,
  onPress,
}: {
  track: Track;
  index?: number;
  note?: string;
  isNew?: boolean;
  active?: boolean;
  accent?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${track.name} by ${track.artists.map((a) => a.name).join(', ')}`}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View>
        <Art image={track.image} tint={track.tint} title="" size={52} radius={14} />
        {active && (
          <View style={styles.playing}>
            <Bars color={colors.white} />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <T v="heading" numberOfLines={1} style={active && accent ? { color: accent } : undefined}>
          {track.name}
        </T>
        <View style={styles.meta}>
          {isNew && (
            <View style={styles.newChip}>
              <T style={styles.newText}>NEW</T>
            </View>
          )}
          <T v="small" numberOfLines={1} style={{ flexShrink: 1 }}>
            {track.artists.map((a) => a.name).join(', ')}
            {note ? ` · ${note}` : ''}
          </T>
        </View>
      </View>
    </Pressable>
  );
}

// Three bars that jump on the beat: this is the song that is playing.
function Bars({ color }: { color: string }) {
  return (
    <View style={styles.bars} accessibilityLabel="Playing">
      {[0.6, 1, 0.75].map((k, i) => (
        <Animated.View
          key={i}
          style={{
            width: 3,
            height: 16,
            borderRadius: 2,
            backgroundColor: color,
            transformOrigin: 'bottom',
            transform: [{ scaleY: beat.interpolate({ inputRange: [0, 1], outputRange: [0.25 + i * 0.1, k] }) }],
          }}
        />
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  text: { flex: 1, gap: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newChip: { backgroundColor: 'rgba(224,137,106,0.18)', borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  newText: { fontFamily: font.semibold, fontSize: 9, letterSpacing: 0.6, color: colors.copperGlow },
  playing: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: veil(0.55),
    alignItems: 'center',
    justifyContent: 'center',
  },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 16 },
}));

// Lists have no rules between rows, just a little air.
export const listDivider = { height: 2 };
