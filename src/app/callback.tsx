import { Redirect } from 'expo-router';
import { Platform, View } from 'react-native';
import { colors } from '@/lib/theme';
import { T } from '@/components/ui';

// Spotify sends the browser back here after sign-in. On web this page loads
// inside the sign-in popup, which closes itself (see _layout.tsx).
export default function Callback() {
  if (Platform.OS !== 'web') return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.base, alignItems: 'center', justifyContent: 'center' }}>
      <T v="label">Connecting</T>
    </View>
  );
}
