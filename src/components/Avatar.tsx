import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSettings } from '@/lib/settings';
import { font, rim, sheet } from '@/lib/theme';

// You: your profile picture if you chose one, otherwise your first letter on
// the colour of your mood.
export function Avatar({
  name,
  colors: c,
  size = 46,
  style,
}: {
  name: string;
  colors: [string, string];
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { photo } = useSettings();
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: size > 60 ? 3 : 2 }, styles.box, style]}>
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
      ) : (
        <>
          <LinearGradient colors={c} style={StyleSheet.absoluteFill} />
          <Text style={[styles.letter, { fontSize: size * 0.37 }]}>{(name || 'T').charAt(0).toUpperCase()}</Text>
        </>
      )}
    </View>
  );
}

const styles = sheet(() => ({
  box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderColor: rim(0.9) },
  letter: { fontFamily: font.semibold, color: '#fff' },
}));
