import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NopeIcon, SearchIcon } from '@/components/icons';
import { PlayerStatus } from '@/components/PlayerStatus';
import { listDivider, TrackRow } from '@/components/TrackRow';
import { LinearGradient } from 'expo-linear-gradient';
import { Rail, SectionHead, TileCard, TopBar } from '@/components/cards';
import { Rise, Screen, T } from '@/components/ui';
import { searchSongs } from '@/lib/search';
import { useLayout } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { Track } from '@/lib/taste';
import { colors, font, glass, moodById, MoodId, MOODS, rim, sheet, track } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

type Results = { query: string; tracks: Track[]; page: number; more: boolean; error: string | null };
const EMPTY: Results = { query: '', tracks: [], page: 0, more: false, error: null };

// Any song on Spotify. Type, and results follow as you go.
export default function Search() {
  const { mode, profile, moodId, setMood, makeMix } = useStore();
  const L = useLayout();
  const pageW = L.pageW;
  const insets = useSafeAreaInsets();
  const { how, now, note, play, web } = usePlayer(mode);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Results>(EMPTY);
  const [loadingMore, setLoadingMore] = useState(false);
  const source = mode === 'spotify' ? 'spotify' : 'demo';
  const q = query.trim();
  const searching = q !== '' && results.query !== q;
  const accent = moodById(moodId).color;

  // Wait for a short pause in typing, then search. Late answers to old
  // queries are ignored.
  useEffect(() => {
    if (!q) return;
    let alive = true;
    const t = setTimeout(() => {
      searchSongs(source, q, 0)
        .then((r) => alive && setResults({ query: q, tracks: r.tracks, page: 0, more: r.more, error: null }))
        .catch((e) => alive && setResults({ ...EMPTY, query: q, error: (e as Error).message }));
    }, 320);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, source]);

  const loadMore = async () => {
    if (loadingMore || !results.more || results.query !== q) return;
    setLoadingMore(true);
    try {
      const next = await searchSongs(source, q, results.page + 1);
      setResults((r) => {
        if (r.query !== q) return r;
        const seen = new Set(r.tracks.map((t) => t.id));
        return { ...r, page: r.page + 1, more: next.more, tracks: [...r.tracks, ...next.tracks.filter((t) => !seen.has(t.id))] };
      });
    } catch {
      setResults((r) => ({ ...r, more: false }));
    } finally {
      setLoadingMore(false);
    }
  };

  // A mood tile makes that mood's mix and opens it.
  const openMood = async (id: MoodId) => {
    setMood(id);
    await makeMix({ moods: [id], text: '' });
    router.push('/mix');
  };

  const start = async (i: number) => {
    // Plays the song you picked; the rest of the results follow it.
    await play(results.tracks, i);
    router.push('/player');
  };

  // Ideas to tap when the box is empty: the artists you play most.
  const ideas = useMemo(
    () =>
      profile
        ? profile.topArtistIds
            .slice(0, 8)
            .map((id) => profile.artists[id])
            .filter(Boolean)
            .map((a) => {
              const t = profile.tracks.find((x) => x.artists[0]?.id === a.id);
              return { name: a.name, image: a.image ?? t?.image, tint: t?.tint };
            })
        : [],
    [profile],
  );

  const shown = q ? results.tracks : [];

  const header = (
    <View>
      <TopBar title="Search" style={{ marginBottom: 18 }} />
      <Rise>
        <View style={styles.field}>
          <SearchIcon size={18} color="rgba(20,20,22,0.5)" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Songs, artists, albums"
            placeholderTextColor="rgba(20,20,22,0.35)"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            accessibilityLabel="Search for a song, artist or album"
            style={[styles.input, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
          />
          {query !== '' && (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clear}
            >
              <NopeIcon size={12} color={colors.white} />
            </Pressable>
          )}
        </View>
      </Rise>

      {!q && (
        <Rise delay={80} style={{ marginTop: 24 }}>
          <T v="small" style={{ maxWidth: 340 }}>
            {source === 'spotify'
              ? 'Everything on Spotify.'
              : 'Demo mode searches the made-up demo songs. Connect Spotify to search everything.'}
          </T>
          {ideas.length > 0 && (
            <>
              <SectionHead title="Your artists" />
              <Rail>
                {ideas.map((a) => (
                  <TileCard
                    key={a.name}
                    image={a.image}
                    tint={a.tint}
                    title={a.name}
                    size={78}
                    round
                    label={`Search for ${a.name}`}
                    onPress={() => setQuery(a.name)}
                  />
                ))}
              </Rail>
            </>
          )}
          <SectionHead title="Browse moods" />
          <View style={styles.moods}>
            {MOODS.map((m) => (
              <MoodTile
                key={m.id}
                id={m.id}
                width={L.wide ? (pageW - 36) / 4 : (pageW - 12) / 2}
                onPress={() => openMood(m.id)}
              />
            ))}
          </View>
        </Rise>
      )}

      {q !== '' && (
        <View style={styles.status}>
          {searching ? (
            <ActivityIndicator color={colors.white} />
          ) : results.error ? (
            <T v="small">Search failed: {results.error}</T>
          ) : (
            <T v="label">{shown.length ? `${shown.length}${results.more ? '+' : ''} songs` : 'Nothing found'}</T>
          )}
        </View>
      )}
      {q !== '' && shown.length > 0 && <PlayerStatus how={how} status={web.status} message={web.message} accent={accent} />}
      {note && q !== '' && (
        <T v="small" style={{ marginTop: 10 }}>
          {note}
        </T>
      )}
    </View>
  );

  return (
    <Screen>
      <FlatList
        style={{ flex: 1, opacity: searching && shown.length ? 0.5 : 1 }}
        data={shown}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.page, L.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 170 }]}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={listDivider} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.white} style={{ marginTop: 24 }} /> : undefined}
        renderItem={({ item, index }) => (
          <TrackRow
            track={item}
            note={item.album}
            active={now?.track.id === item.id}
            accent={accent}
            onPress={() => start(index)}
          />
        )}
      />
    </Screen>
  );
}

// A soft gradient tile in a mood's colours with its name in big thin type.
function MoodTile({ id, width, onPress }: { id: MoodId; width: number; onPress: () => void }) {
  const m = moodById(id);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Play a ${m.name} mix`}
      style={({ pressed }) => [styles.moodTile, { width, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      <LinearGradient
        colors={[m.color, '#F3D9E6', m.color]}
        locations={[0, 0.6, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']} style={StyleSheet.absoluteFill} />
      <Text style={styles.moodName}>{m.words[0]}</Text>
      <Text style={[styles.moodName, { opacity: 0.75 }]}>{m.words[1]}</Text>
    </Pressable>
  );
}

const styles = sheet(() => ({
  moods: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  moodTile: {
    height: 104,
    borderRadius: 26,
    overflow: 'hidden',
    padding: 16,
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: rim(0.7),
  },
  moodName: { fontFamily: font.light, fontSize: 22, lineHeight: 24, letterSpacing: track(22, -0.02), color: '#fff' },
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 54,
    borderRadius: 999,
    paddingLeft: 18,
    paddingRight: 8,
    backgroundColor: glass(0.62),
    borderWidth: 1,
    borderColor: rim(0.95),
  },
  input: { flex: 1, minWidth: 0, fontFamily: font.regular, fontSize: 16, color: colors.white, paddingVertical: 10 },
  clear: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: { minHeight: 24, marginTop: 22, marginBottom: 8, justifyContent: 'center', alignItems: 'flex-start' },
}));
