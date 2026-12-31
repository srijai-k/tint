import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { Cols } from '@/components/Cols';
import { BackIcon } from '@/components/icons';
import { MoodKey, MoodSetPicker } from '@/components/MoodColours';
import { Segmented } from '@/components/Segmented';
import { useKeptScroll } from '@/components/ThemePicker';
import { Morph, useMorph } from '@/components/Morph';
import { Circle, Pill, Rise, Screen, T } from '@/components/ui';
import { chooseTheme, setSetting, Settings, useSettings } from '@/lib/settings';
import { pickPhoto, removePhoto } from '@/lib/photo';
import { useLayout } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { colors, font, glass, ink, moodById, rim, sheet, track } from '@/lib/theme';

// Settings: grows out of the pill in Your sound and shrinks back into it.
export default function SettingsPage() {
  const insets = useSafeAreaInsets();
  const morph = useMorph();
  const L = useLayout();
  const scroll = useKeptScroll('settings');
  const back = () => morph.close(() => (router.canGoBack() ? router.back() : router.replace('/taste')));

  return (
    <Morph from={morph.from} t={morph.t}>
      <Screen>
        <ScrollView
          {...scroll}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.page, L.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 60 }]}
        >
          <View style={styles.top}>
            <Circle label="Back" onPress={back}>
              <BackIcon />
            </Circle>
          </View>
          <Rise>
            <Text style={styles.title}>Settings</Text>
            <T v="small" style={{ marginTop: 4, marginBottom: 20 }}>
              Saved on this device.
            </T>
          </Rise>
          {L.wide ? (
            <>
              <Cols gap={24}>
                <Rise delay={40}>
                  <PhotoRow />
                  <Prefs part="a" />
                </Rise>
                <Rise delay={60}>
                  <Prefs part="b" />
                  <View style={{ height: 12 }} />
                  <Account />
                </Rise>
              </Cols>
              <Rise delay={90}>
                <Text style={styles.section}>Mood colours</Text>
                <Cols gap={24}>
                  <MoodSetPicker />
                  <MoodKey />
                </Cols>
              </Rise>
            </>
          ) : (
            <>
              <Rise delay={40}>
                <PhotoRow />
              </Rise>
              <Rise delay={60}>
                <Prefs />
              </Rise>
              <Rise delay={90}>
                <Text style={styles.section}>Mood colours</Text>
                <MoodSetPicker />
                <View style={{ height: 12 }} />
                <MoodKey />
              </Rise>
              <Rise delay={120}>
                <Text style={styles.section}>Account</Text>
                <Account />
              </Rise>
            </>
          )}
        </ScrollView>
      </Screen>
    </Morph>
  );
}

// Demo or Spotify, and the way out.
function Account() {
  const { mode, signOut } = useStore();
  return (
    <View style={styles.prefs}>
      <View style={styles.pref}>
        <T v="heading" style={{ fontSize: 15.5 }}>
          {mode === 'demo' ? 'Demo music' : 'Spotify'}
        </T>
        <T v="small" style={{ marginTop: 2 }}>
          {mode === 'demo' ? 'You are trying Tint with made-up songs.' : 'Tint reads your library and plays through Spotify.'}
        </T>
        <Pill
          label={mode === 'demo' ? 'Leave demo' : 'Disconnect Spotify'}
          kind="soft"
          onPress={signOut}
          style={{ marginTop: 14, alignSelf: 'flex-start', height: 44 }}
        />
      </View>
    </View>
  );
}

// Your profile picture: shown on Home and in Your sound.
function PhotoRow() {
  const { photo } = useSettings();
  const { profile, moodId } = useStore();
  const tone = moodById(moodId);
  const [busy, setBusy] = useState(false);
  const choose = async () => {
    setBusy(true);
    try {
      await pickPhoto();
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.prefs, { marginBottom: 12 }]}>
      <View style={[styles.pref, { flexDirection: 'row', alignItems: 'center', gap: 16 }]}>
        <Avatar name={profile?.displayName ?? ''} colors={[tone.color, tone.deep]} size={64} />
        <View style={{ flex: 1 }}>
          <T v="heading" style={{ fontSize: 15.5 }}>
            Profile picture
          </T>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Pill label={photo ? 'Change' : 'Choose photo'} kind="soft" busy={busy} onPress={choose} style={{ height: 38 }} />
            {photo ? <Pill label="Remove" kind="soft" onPress={removePhoto} style={{ height: 38 }} /> : null}
          </View>
        </View>
      </View>
    </View>
  );
}

// What you can change, each as a row of choices.
// part 'a': how the app looks and mixes; 'b': the background and motion.
function Prefs({ part = 'all' }: { part?: 'a' | 'b' | 'all' }) {
  const { wide } = useLayout();
  const s = useSettings();
  const a = part !== 'b';
  const b = part !== 'a';
  return (
    <View style={styles.prefs}>
      {a && (
        <>
          <Pref
            title="Appearance"
            sub="Light or dark. Changes straight away."
            value={s.theme}
            options={[
              ['light', 'Light'],
              ['dark', 'Dark'],
              ['system', 'Device'],
            ]}
            onPick={chooseTheme}
          />
          <Pref
            title="Mix length"
            sub="How many songs a mix has."
            value={s.mixLength}
            options={[
              [16, 'Short'],
              [24, 'Medium'],
              [32, 'Long'],
            ]}
            onPick={(v) => setSetting('mixLength', v)}
          />
          <Pref
            title="New songs"
            sub="Songs you have not heard, mixed in with yours."
            value={s.newSongs}
            options={[
              ['none', 'None'],
              ['some', 'Some'],
              ['lots', 'Lots'],
            ]}
            onPick={(v) => setSetting('newSongs', v)}
            last={!b}
          />
        </>
      )}
      {b && (
        <>
          <Pref
            title="Background colour"
            sub="How strongly the colours show behind the app."
            value={s.glow}
            options={[
              ['soft', 'Soft'],
              ['medium', 'Medium'],
              ['vivid', 'Vivid'],
            ]}
            onPick={(v) => setSetting('glow', v)}
          />
          {/* On a computer the album always colours the site. */}
          {!wide && (
            <Pref
              title="Background while playing"
              sub="The colour of the song's mood, or the colours of its cover."
              value={s.backdrop}
              options={[
                ['mood', 'Mood'],
                ['cover', 'Cover'],
              ]}
              onPick={(v) => setSetting('backdrop', v)}
            />
          )}
          <Pref
            title="Calm motion"
            sub="Screens appear without gliding and the colours stay still."
            value={s.calm}
            options={[
              [false, 'Off'],
              [true, 'On'],
            ]}
            onPick={(v) => setSetting('calm', v)}
            last
          />
        </>
      )}
    </View>
  );
}

function Pref<V extends Settings[keyof Settings]>({
  title,
  sub,
  value,
  options,
  onPick,
  last,
}: {
  title: string;
  sub: string;
  value: V;
  options: [V, string][];
  onPick: (v: V) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.pref, !last && styles.prefLine]}>
      <T v="heading" style={{ fontSize: 15.5 }}>
        {title}
      </T>
      <T v="small" style={{ marginTop: 2 }}>
        {sub}
      </T>
      <Segmented label={title} value={value} options={options} onPick={onPick} />
    </View>
  );
}

const styles = sheet(() => ({
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', marginBottom: 18 },
  title: { fontFamily: font.light, fontSize: 44, lineHeight: 48, letterSpacing: track(44, -0.035), color: colors.white },
  section: { fontFamily: font.medium, fontSize: 17, color: colors.white, marginTop: 26, marginBottom: 12 },
  prefs: {
    borderRadius: 26,
    paddingHorizontal: 18,
    backgroundColor: glass(0.6),
    borderWidth: 1,
    borderColor: rim(0.9),
  },
  pref: { paddingVertical: 16 },
  prefLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink(0.1) },
  segment: { flexDirection: 'row', gap: 4, marginTop: 12, padding: 4, borderRadius: 999, backgroundColor: ink(0.05) },
  option: { flex: 1, height: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  optionOn: { backgroundColor: colors.pill },
  optionText: { fontFamily: font.medium, fontSize: 13, color: ink(0.7) },
}));
