import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { ArrowUpIcon, ChatIcon, NopeIcon } from './icons';
import { changeRecipe, useQuickPlay } from '@/lib/quickPlay';
import { useStore } from '@/lib/store';
import { colors, font, glass, ink, rim, sheet } from '@/lib/theme';

const IDEAS = ['more upbeat', 'slower, something to wind down', 'no english songs', 'old tamil hits', 'only songs I know'];

// Under the player: tap, type what you want instead ("more upbeat", "90s
// hip hop") and new songs start playing. What is on keeps going until they
// are ready.
export function ChangeBar() {
  const { mixInfo, mixing, taste } = useStore();
  const quickPlay = useQuickPlay();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [idea] = useState(() => IDEAS[Math.floor(Math.random() * IDEAS.length)]);

  const send = async () => {
    if (!text.trim() || mixing) return;
    setProblem(null);
    try {
      const ok = await quickPlay(changeRecipe(text, mixInfo?.recipe, taste));
      if (!ok) return setProblem('Nothing matched that. Try other words.');
      setText('');
      setOpen(false);
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Change what's playing"
        style={({ pressed }) => [styles.closed, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
      >
        <ChatIcon size={16} color={ink(0.7)} />
        <Text style={styles.closedText}>Change what&rsquo;s playing</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setText}
          autoFocus
          editable={!mixing}
          placeholder={`Try “${idea}”`}
          placeholderTextColor={ink(0.4)}
          accessibilityLabel="What do you want to hear instead?"
          onSubmitEditing={send}
          returnKeyType="send"
          style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
        />
        <Pressable
          onPress={() => {
            setOpen(false);
            setProblem(null);
          }}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={styles.close}
        >
          <NopeIcon size={12} color={ink(0.5)} />
        </Pressable>
        <Pressable
          onPress={send}
          disabled={!text.trim() || mixing}
          accessibilityRole="button"
          accessibilityLabel="Play this instead"
          style={({ pressed }) => [
            styles.send,
            { opacity: text.trim() && !mixing ? 1 : 0.35, transform: [{ scale: pressed ? 0.94 : 1 }] },
          ]}
        >
          <ArrowUpIcon size={16} color={colors.room} />
        </Pressable>
      </View>
      {(mixing || problem) && <Text style={styles.status}>{problem ?? 'Picking new songs… this one keeps playing'}</Text>}
    </View>
  );
}

const styles = sheet(() => ({
  closed: {
    marginTop: 22,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: glass(0.5),
    borderWidth: 1,
    borderColor: rim(0.8),
  },
  closedText: { fontFamily: font.medium, fontSize: 14, color: ink(0.75) },
  box: {
    marginTop: 18,
    padding: 6,
    paddingLeft: 16,
    borderRadius: 24,
    backgroundColor: glass(0.65),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: { flex: 1, minWidth: 0, height: 40, fontFamily: font.regular, fontSize: 15, color: ink(1) },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  send: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  status: { fontFamily: font.regular, fontSize: 12, color: ink(0.55), marginTop: 4, marginBottom: 4 },
}));
