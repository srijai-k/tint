import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Linking, View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Hero } from '@/components/cards';
import { Morph, useMorph } from '@/components/Morph';
import { BackIcon, PlayIcon } from '@/components/icons';
import { PlayerStatus } from '@/components/PlayerStatus';
import { listDivider, TrackRow } from '@/components/TrackRow';
import { Chip, Circle, Pill, Rise, Screen, T } from '@/components/ui';
import * as player from '@/lib/playback';
import { useLayout } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { savePlaylist } from '@/lib/saved';
import type { MixInfo, MixTrack, Track } from '@/lib/taste';
import { colors, moodById, sheet } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

const length = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
};

// A mix song without the notes about why it was picked.
const plain = ({ isNew: _n, why: _w, ...t }: MixTrack): Track => t;

export default function Mix() {
  const { mix, mixInfo, mode, makeMix, mixing } = useStore();
  const insets = useSafeAreaInsets();
  const L = useLayout();
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ for: MixInfo; url?: string } | null>(null);
  const { how, now, note, play, web } = usePlayer(mode);
  const morph = useMorph();
  const spotify = mode === 'spotify';

  if (!mixInfo || mode === 'none') return <Redirect href="/mood" />;
  const mood = moodById(mixInfo.moods[0]);
  const moodNames = mixInfo.moods.map((m) => moodById(m).name);
  const from = [...moodNames, ...mixInfo.heard.filter((h) => !moodNames.some((n) => n.toLowerCase() === h.toLowerCase()))];
  const fresh = mix.filter((t) => t.isNew).length;
  const total = mix.reduce((s, t) => s + (t.durationMs ?? 0), 0);
  const title = mixInfo.title.charAt(0).toUpperCase() + mixInfo.title.slice(1);

  const start = async (i: number) => {
    await play(mix, i);
    router.push('/player');
  };

  // Saved for this mix only: shuffling again makes a new one to save.
  const savedNow = saved?.for === mixInfo ? saved : null;
  // Kept in your Library either way; with Spotify it goes to your account too.
  const save = async () => {
    setSaving(true);
    let url: string | undefined;
    let spotifyId: string | undefined;
    try {
      if (spotify) {
        const day = new Date().toLocaleDateString('en', { day: 'numeric', month: 'short' });
        ({ url, id: spotifyId } = await player.saveAsPlaylist(
          `${mixInfo.title} · ${day}`,
          mix.map((t) => t.uri),
        ));
      }
      await savePlaylist({ title, moods: mixInfo.moods, tracks: mix.map(plain), url, spotifyId });
      setSaved({ for: mixInfo, url });
      setSaveNote(spotify ? 'Saved to your Library and your Spotify playlists.' : 'Saved to your Library.');
    } catch (e) {
      setSaveNote((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <View style={{ paddingTop: insets.top + 16 }}>
      <View style={styles.top}>
        <Circle label="Back" onPress={() => morph.close(() => (router.canGoBack() ? router.back() : router.replace('/mood')))}>
          <BackIcon />
        </Circle>
        <T v="label">{mixInfo.recipe.text.trim() ? 'You asked for' : 'Tint mix'}</T>
        <View style={{ width: 44 }} />
      </View>

      <Rise style={{ marginTop: 22 }}>
        <Hero
          covers={mix}
          title={title}
          sub={`${mix.length} songs${total ? ` · ${length(total)}` : ''} · ${mix.length - fresh} yours, ${fresh} new`}
        />
        {from.length > 1 && (
          <View style={styles.from}>
            {from.slice(0, 8).map((h, i) => (
              <Chip key={h} label={h} color={i < moodNames.length ? moodById(mixInfo.moods[i]).color : undefined} />
            ))}
          </View>
        )}
      </Rise>

      <Rise delay={140} style={styles.actions}>
        <Pill label="Play" onPress={() => start(0)} icon={<PlayIcon size={14} solid color={colors.room} />} style={{ flex: 1 }} />
        <Pill label="Shuffle again" kind="soft" onPress={() => makeMix(mixInfo.recipe)} busy={mixing} />
      </Rise>
      <View style={[styles.actions, { marginTop: 8 }]}>
        <Pill
          label={savedNow?.url ? 'Open in Spotify' : savedNow ? 'Saved' : 'Save'}
          kind="soft"
          disabled={!!savedNow && !savedNow.url}
          onPress={savedNow?.url ? () => Linking.openURL(savedNow.url!) : save}
          busy={saving}
          style={{ flex: 1, height: 46 }}
        />
        <Pill label="New playlist" kind="soft" onPress={() => router.push('/create')} style={{ flex: 1, height: 46 }} />
      </View>

      <PlayerStatus how={how} status={web.status} message={web.message} accent={mood.color} />
      {(saveNote || note) && (
        <T v="small" style={{ marginTop: 12 }}>
          {saveNote ?? note}
        </T>
      )}
      <View style={{ height: 18 }} />
    </View>
  );

  return (
    <Morph from={morph.from} t={morph.t}>
      <Screen>
        {L.wide ? (
          // On a computer: the cover and buttons on the left, the songs filling the rest.
          <View style={[styles.wideRow, L.page]}>
            <ScrollView
              style={styles.wideSide}
              contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
              showsVerticalScrollIndicator={false}
            >
              {header}
            </ScrollView>
            <FlatList
              style={{ flex: 1 }}
              data={mix}
              keyExtractor={(t) => t.id}
              ListHeaderComponent={<View style={{ height: insets.top + 82 }} />}
              contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
              ItemSeparatorComponent={() => <View style={listDivider} />}
              renderItem={({ item, index }) => (
                <TrackRow
                  track={item}
                  index={index}
                  note={item.why}
                  isNew={item.isNew}
                  active={now?.track.id === item.id}
                  accent={mood.color}
                  onPress={() => start(index)}
                />
              )}
            />
          </View>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            data={mix}
            keyExtractor={(t) => t.id}
            ListHeaderComponent={header}
            contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 110 }]}
            ItemSeparatorComponent={() => <View style={listDivider} />}
            renderItem={({ item, index }) => (
              <TrackRow
                track={item}
                index={index}
                note={item.why}
                isNew={item.isNew}
                active={now?.track.id === item.id}
                accent={mood.color}
                onPress={() => start(index)}
              />
            )}
          />
        )}
      </Screen>
    </Morph>
  );
}

const styles = sheet(() => ({
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  wideRow: { flex: 1, flexDirection: 'row', gap: 48, width: '100%', alignSelf: 'center' },
  wideSide: { width: 400, flexGrow: 0 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 20 },
  from: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16 },
}));
