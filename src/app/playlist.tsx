import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackIcon, PlayIcon } from '@/components/icons';
import { Morph, useMorph } from '@/components/Morph';
import { PlayerStatus } from '@/components/PlayerStatus';
import { listDivider, TrackRow } from '@/components/TrackRow';
import { Hero } from '@/components/cards';
import { Chip, Circle, Pill, Rise, Screen, T } from '@/components/ui';
import { useHearted } from '@/lib/learn';
import { likedSongs, playlistTracks, removePlaylist, useSavedPlaylists } from '@/lib/saved';
import { useLayout } from '@/lib/layout';
import { useStore } from '@/lib/store';
import type { Track } from '@/lib/taste';
import { colors, moodById, sheet } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

const length = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
};

// One playlist from the Library: Liked songs, or one you saved.
export default function Playlist() {
  const { id = 'liked' } = useLocalSearchParams<{ id?: string }>();
  const { profile, mode, moodId } = useStore();
  const insets = useSafeAreaInsets();
  const L = useLayout();
  const hearted = useHearted();
  const saved = useSavedPlaylists();
  const { how, now, note, play, web } = usePlayer(mode);
  const morph = useMorph();
  const [problem, setProblem] = useState<string | null>(null);

  const liked = id === 'liked';
  const entry = liked ? undefined : saved.find((p) => p.id === id);
  const songs: Track[] = useMemo(
    () => (liked ? likedSongs(hearted, profile?.tracks ?? []) : (entry?.tracks ?? [])),
    [liked, hearted, profile, entry],
  );

  // A playlist found on Spotify reads its songs the first time it is opened.
  const needsSongs = !!entry && !entry.tracks.length && !!entry.spotifyId;
  useEffect(() => {
    if (!needsSongs || !entry) return;
    let live = true;
    playlistTracks(entry).catch((e) => live && setProblem((e as Error).message));
    return () => {
      live = false;
    };
  }, [needsSongs, entry]);

  if (mode === 'none') return <Redirect href="/start" />;
  if (!liked && !entry) return <Redirect href="/rediscover" />;

  const accent = entry?.moods[0] ? moodById(entry.moods[0]).color : liked ? colors.copperGlow : moodById(moodId).color;
  const total = songs.reduce((s, t) => s + (t.durationMs ?? 0), 0);
  const count = songs.length || entry?.count || 0;
  const back = () => morph.close(() => (router.canGoBack() ? router.back() : router.replace('/rediscover')));

  // Very long lists (all your likes) are sent from the chosen song on.
  const start = async (i: number) => {
    const long = songs.length > 100;
    await play(long ? songs.slice(i, i + 100) : songs, long ? 0 : i);
    router.push('/player');
  };

  const header = (
    <View style={{ paddingTop: insets.top + 16 }}>
      <View style={styles.top}>
        <Circle label="Back" onPress={back}>
          <BackIcon />
        </Circle>
        <T v="label">{liked ? 'Liked songs' : 'Saved playlist'}</T>
        <View style={{ width: 44 }} />
      </View>

      <Rise style={{ marginTop: 22 }}>
        <Hero
          covers={
            songs.length
              ? songs
              : [{ image: entry?.image, tint: liked ? (['#FF9A7A', '#F7A8C4'] as [string, string]) : undefined }]
          }
          title={liked ? 'Liked songs' : (entry?.title ?? '')}
          sub={`${count} songs${total ? ` · ${length(total)}` : ''}${liked ? ' · hearted in Tint, then your Spotify likes' : ''}`}
        />
        {!liked && entry && entry.moods.length > 0 && (
          <View style={styles.chips}>
            {entry.moods.map((m) => (
              <Chip key={m} label={moodById(m).name} color={moodById(m).color} />
            ))}
          </View>
        )}
      </Rise>

      <Rise delay={80} style={styles.actions}>
        <Pill
          label="Play"
          onPress={() => start(0)}
          disabled={!songs.length}
          icon={<PlayIcon size={14} solid color={colors.room} />}
          style={{ flex: 1 }}
        />
        {entry?.url && <Pill label="Open in Spotify" kind="soft" onPress={() => Linking.openURL(entry.url!)} />}
      </Rise>
      {entry && !entry.spotifyId && (
        <Pill
          label="Remove from Library"
          kind="soft"
          onPress={() => {
            removePlaylist(entry.id);
            if (router.canGoBack()) router.back();
            else router.replace('/rediscover');
          }}
          style={{ marginTop: 8, height: 46 }}
        />
      )}

      <PlayerStatus how={how} status={web.status} message={web.message} accent={accent} />
      {(note || problem) && (
        <T v="small" style={{ marginTop: 12 }}>
          {problem ?? note}
        </T>
      )}
      {needsSongs && !problem && <ActivityIndicator color={colors.white} style={{ marginTop: 24 }} />}
      {liked && !songs.length && (
        <T v="small" style={{ marginTop: 20 }}>
          Nothing yet. Tap the heart on a song in the player and it shows up here.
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
              data={songs}
              keyExtractor={(t, i) => `${t.id}-${i}`}
              ListHeaderComponent={<View style={{ height: insets.top + 82 }} />}
              contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
              ItemSeparatorComponent={() => <View style={listDivider} />}
              initialNumToRender={20}
              renderItem={({ item, index }) => (
                <TrackRow
                  track={item}
                  index={index}
                  active={now?.track.id === item.id}
                  accent={accent}
                  onPress={() => start(index)}
                />
              )}
            />
          </View>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            data={songs}
            keyExtractor={(t, i) => `${t.id}-${i}`}
            ListHeaderComponent={header}
            contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + 110 }]}
            ItemSeparatorComponent={() => <View style={listDivider} />}
            initialNumToRender={20}
            renderItem={({ item, index }) => (
              <TrackRow
                track={item}
                index={index}
                active={now?.track.id === item.id}
                accent={accent}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16 },
}));
