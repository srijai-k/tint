import { router } from 'expo-router';
import { ComponentRef, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtCard, FilterChip, PromoCard, Rail, SectionHead, TileCard, TopBar } from '@/components/cards';
import { morphFrom } from '@/components/Morph';
import { SearchIcon } from '@/components/icons';
import { PlayerStatus } from '@/components/PlayerStatus';
import { listDivider, TrackRow } from '@/components/TrackRow';
import { Circle, Rise, Screen, T } from '@/components/ui';
import { useHearted } from '@/lib/learn';
import { likedSongs, loadSpotifyPlaylists, useSavedPlaylists, useSpotifyProblem } from '@/lib/saved';
import { useLayout } from '@/lib/layout';
import { useStore } from '@/lib/store';
import { moodBreakdown, Profile, rediscover, Track } from '@/lib/taste';
import { moodById, sheet, vibeColours } from '@/lib/theme';
import { usePlayer } from '@/lib/usePlayer';

type Node = ComponentRef<typeof View>;
type Filter = 'all' | 'playlists' | 'mixes' | 'songs';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'mixes', label: 'For you' },
  { id: 'songs', label: 'Loved, then lost' },
];

// Library: your liked songs and saved playlists as a shelf of covers, mixes
// made for you as big picture cards, the way into a made-for-you playlist, and the
// songs you loved and lost.
export default function Library() {
  const { profile, mode, moodId, mix, mixInfo, makeMix } = useStore();
  const insets = useSafeAreaInsets();
  const L = useLayout();
  const mood = moodById(moodId);
  const songs = useMemo(() => (profile ? rediscover(profile) : []), [profile]);
  const moods = useMemo(() => (profile ? moodBreakdown(profile).slice(0, 3) : []), [profile]);
  const { how, now, note, play, web } = usePlayer(mode);
  const pageW = L.pageW;
  const hearted = useHearted();
  const liked = useMemo(() => likedSongs(hearted, profile?.tracks ?? []), [hearted, profile]);
  const saved = useSavedPlaylists();
  const problem = useSpotifyProblem();
  const [filter, setFilter] = useState<Filter>('all');
  const show = (f: Filter) => filter === 'all' || filter === f;

  // Pick up your Spotify playlists: the ones Tint saved, and your own.
  useEffect(() => {
    if (mode === 'spotify') loadSpotifyPlaylists();
  }, [mode]);

  const start = async (list: Track[], i: number) => {
    await play(list, i);
    router.push('/player');
  };
  const tile = L.wide ? Math.min(200, (pageW - 14 * 4) / 5) : (pageW - 14) / 2;
  const cardW = Math.min(230, pageW * 0.66);

  const header = (
    <View style={{ marginBottom: 12 }}>
      <TopBar
        title="Library"
        right={
          <Circle label="Search" onPress={() => router.push('/search')}>
            <SearchIcon size={18} />
          </Circle>
        }
      />
      <View style={{ marginTop: 16 }}>
        <Rail gap={8}>
          {FILTERS.map((f) => (
            <FilterChip key={f.id} label={f.label} on={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </Rail>
      </View>

      {/* Your playlists: liked songs, then the ones you saved, newest first */}
      {show('playlists') && (
        <>
          <SectionHead title="Your playlists" />
          <View style={styles.grid}>
            <Rise>
              <Shelf
                track={liked[0] ?? LIKED_COVER}
                title="Liked songs"
                sub={liked.length ? `${liked.length} songs` : 'Heart a song to keep it here'}
                size={tile}
                href="/playlist?id=liked"
              />
            </Rise>
            {saved
              .filter((p) => !p.yours)
              .map((p, i) => (
                <Rise key={p.id} delay={40 + Math.min(i, 5) * 40}>
                  <Shelf
                    track={p.tracks[0] ?? { ...LIKED_COVER, image: p.image, tint: p.image ? undefined : LIKED_COVER.tint }}
                    title={p.title}
                    sub={`${p.count} songs${p.savedAt ? ` · ${when(p.savedAt)}` : ''}`}
                    size={tile}
                    href={`/playlist?id=${encodeURIComponent(p.id)}`}
                  />
                </Rise>
              ))}
          </View>
          {mode === 'spotify' && problem && (
            <Pressable onPress={() => loadSpotifyPlaylists()} accessibilityRole="button" style={{ marginTop: 14 }}>
              <T v="small">
                {problem} <Text style={{ textDecorationLine: 'underline' }}>Try again</Text>
              </T>
            </Pressable>
          )}
          {/* Your own Spotify playlists, private ones too */}
          {saved.some((p) => p.yours) && (
            <>
              <SectionHead title="From your Spotify" />
              <View style={styles.grid}>
                {saved
                  .filter((p) => p.yours)
                  .map((p, i) => (
                    <Rise key={p.id} delay={40 + Math.min(i, 5) * 40}>
                      <Shelf
                        track={p.tracks[0] ?? { ...LIKED_COVER, image: p.image, tint: p.image ? undefined : LIKED_COVER.tint }}
                        title={p.title}
                        sub={`${p.count} songs`}
                        size={tile}
                        href={`/playlist?id=${encodeURIComponent(p.id)}`}
                      />
                    </Rise>
                  ))}
              </View>
            </>
          )}
        </>
      )}

      {/* Made for you */}
      {show('mixes') && (
        <>
          <SectionHead title="Made for you" />
          <Rail>
            {mixInfo && mix.length > 0 && (
              <Big
                track={mix[0]}
                title={cap(mixInfo.title)}
                meta={`Your last mix · ${mix.length} songs`}
                badge={artistBadge(profile, mix[0])}
                width={cardW}
                onPress={(open) => open(() => router.push('/mix'))}
              />
            )}
            {moods.map(({ mood: m }, i) => (
              <Big
                key={m.id}
                track={profileTrackFor(profile, i)}
                title={m.words.join(' ')}
                meta={m.line}
                badge={{ label: m.name, color: m.color }}
                width={cardW}
                onPress={async (open) => {
                  await makeMix({ moods: [m.id], text: '' });
                  open(() => router.push('/mix'));
                }}
              />
            ))}
            {songs.length > 0 && (
              <Big
                track={songs[0]}
                title="Loved, then lost"
                meta={`${songs.length} songs you stopped playing`}
                badge={artistBadge(profile, songs[0])}
                width={cardW}
                onPress={async (open) => {
                  await play(songs, 0);
                  open(() => router.push('/player'));
                }}
              />
            )}
          </Rail>
        </>
      )}

      {filter === 'all' && (
        <View style={{ marginTop: 22 }}>
          <PromoCard
            title="Describe a vibe"
            sub="Tell us how you feel, in any language. We pick 30 songs for it."
            colors={vibeColours(mood)}
            onPress={() => router.push('/create')}
            label="Describe a vibe: we pick songs for it"
          />
        </View>
      )}

      {show('songs') && songs.length > 0 && (
        <>
          <SectionHead title="Loved, then lost" />
          <T v="small" style={{ marginTop: -6 }}>
            Songs you used to play, or liked a while ago.
          </T>
          <PlayerStatus how={how} status={web.status} message={web.message} accent={mood.color} />
          {note && (
            <T v="small" style={{ marginTop: 8 }}>
              {note}
            </T>
          )}
        </>
      )}
    </View>
  );

  return (
    <Screen>
      <FlatList
        style={{ flex: 1 }}
        data={show('songs') ? songs : []}
        keyExtractor={(t) => t.id}
        contentContainerStyle={[styles.page, L.page, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 170 }]}
        ItemSeparatorComponent={() => <View style={listDivider} />}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <TrackRow
            track={item}
            note={item.reason}
            active={now?.track.uri === item.uri}
            accent={mood.color}
            onPress={() => start(songs, index)}
          />
        )}
      />
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const when = (t: number) => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short' });

// The cover when there are no liked songs yet: just a warm colour.
const LIKED_COVER: Track = { id: 'liked', uri: '', name: '', artists: [], album: '', tint: ['#FF9A7A', '#F7A8C4'] };

function artistBadge(p: Profile | null, t: Track) {
  const a = t.artists[0];
  return a ? { label: a.name, image: p?.artists[a.id]?.image ?? t.image } : undefined;
}

// A different cover for each mood card.
function profileTrackFor(p: Profile | null, i: number) {
  return p?.tracks.filter((t) => t.image || t.tint)[i * 3 + 1];
}

// Runs a navigation so the next page grows out of the card that was tapped.
type Open = (go: () => void) => void;

// A playlist on the shelf: its cover, title and count. Its page grows out of it.
function Shelf({ track, title, sub, size, href }: { track: Track; title: string; sub: string; size: number; href: string }) {
  const ref = useRef<Node>(null);
  const props = { image: track.image, tint: track.tint, title, sub, size };
  return (
    <TileCard
      ref={ref}
      {...props}
      onPress={() => morphFrom(ref.current, 22, () => router.push(href as never), <TileCard {...props} />)}
    />
  );
}

// A big picture card ("WINDS OF DESTINY"). Its page grows out of it.
function Big({
  track,
  title,
  meta,
  badge,
  width,
  onPress,
}: {
  track?: Track;
  title: string;
  meta: string;
  badge?: { label: string; image?: string; color?: string };
  width: number;
  onPress: (open: Open) => void;
}) {
  const ref = useRef<Node>(null);
  const props = { image: track?.image, tint: track?.tint, title, meta, badge, width, height: width * 1.22 };
  const face: ReactNode = <ArtCard {...props} />;
  return <ArtCard ref={ref} {...props} onPress={() => onPress((go) => morphFrom(ref.current, 26, go, face))} />;
}

const styles = sheet(() => ({
  page: { paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 18 },
}));
