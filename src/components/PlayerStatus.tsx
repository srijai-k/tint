import { View } from 'react-native';
import { useStore } from '@/lib/store';
import { PlayMode } from '@/lib/usePlayer';
import { WebPlayerStatus } from '@/lib/webPlayer';
import { Pill, T, useInk } from './ui';
import { sheet } from '@/lib/theme';

// One quiet line saying where the sound will come from, plus a reconnect
// button when the saved sign-in is missing the in-browser playback permission.
export function PlayerStatus({
  how,
  status,
  message,
  accent,
}: {
  how: PlayMode;
  status: WebPlayerStatus;
  message: string | null;
  accent: string;
}) {
  const { signOut } = useStore();
  const ink = useInk();
  if (how === 'demo') return null;

  const line =
    how === 'browser'
      ? 'Plays right here in this browser'
      : status === 'loading'
        ? 'Starting the player in this browser'
        : 'Plays through the Spotify app';

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: how === 'browser' ? ink.full : ink.faint }]} />
        <T v="small" style={{ color: ink.normal }}>
          {line}
        </T>
      </View>
      {message && (
        <T v="small" style={{ color: ink.faint }}>
          {message}
        </T>
      )}
      {status === 'reconnect' && (
        <Pill label="Reconnect Spotify" kind="outline" onPress={signOut} style={{ alignSelf: 'flex-start', height: 42 }} />
      )}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { marginTop: 18, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3 },
}));
