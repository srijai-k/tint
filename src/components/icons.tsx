import Svg, { Path, Rect } from 'react-native-svg';
import { useInk } from './ui';

// `solid`: the icon sits on a filled (ink) button, so it takes the page colour.
type P = { size?: number; color?: string; solid?: boolean };

const useTone = ({ color, solid }: P) => {
  const ink = useInk();
  return color ?? (solid ? ink.bg : ink.fg);
};

export const PlayIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" fill={c} />
    </Svg>
  );
};

export const PauseIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Rect x="6" y="4" width="4" height="16" rx="1.2" fill={c} />
      <Rect x="14" y="4" width="4" height="16" rx="1.2" fill={c} />
    </Svg>
  );
};

export const NextIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M5 5.5v13a1 1 0 0 0 1.55.83L16 13v5a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v5L6.55 4.67A1 1 0 0 0 5 5.5Z" fill={c} />
    </Svg>
  );
};

export const PrevIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M19 5.5v13a1 1 0 0 1-1.55.83L8 13v5a1 1 0 0 1-2 0V6a1 1 0 0 1 2 0v5l9.45-6.33A1 1 0 0 1 19 5.5Z" fill={c} />
    </Svg>
  );
};

export const BackIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M15 5l-7 7 7 7" stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

export const DownIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M5 9l7 7 7-7" stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
};

export const HeartIcon = (p: P & { filled?: boolean }) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.5 2.7C19.5 15.4 12 20 12 20Z"
        stroke={c}
        strokeWidth={1.6}
        fill={p.filled ? c : 'none'}
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export const NopeIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M7 7l10 10M17 7L7 17" stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    </Svg>
  );
};

const stroke = (c: string, w = 1.7) => ({
  stroke: c,
  strokeWidth: w,
  fill: 'none',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const SearchIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16.2 16.2 20 20" {...stroke(c)} />
    </Svg>
  );
};

export const NoteIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM9 9.5l10-2"
        {...stroke(c)}
      />
    </Svg>
  );
};

// One solid note with a flag: music with no singing.
export const SoloNoteIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M10.9 3.4a1.1 1.1 0 0 1 2.2 0c.3 2.9 5.9 3.6 5.9 8 0 1.6-.6 2.9-1.3 3.8-.4.5-1.1.1-.9-.5.7-2.5-.8-4-3.7-4.5v7.6c0 2.3-2 4-4.4 4-2.1 0-3.7-1.2-3.7-3 0-2.2 2.1-3.8 4.3-3.8.6 0 1.1.1 1.6.3V3.4Z"
        fill={c}
      />
    </Svg>
  );
};

export const LibraryIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M5 4v16M9.5 4v16M14 5.2l4.6 14.5" {...stroke(c)} />
    </Svg>
  );
};

// Concentric arcs: "your sound".
export const PulseIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2v-3Zm16 0a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2v-3Z"
        {...stroke(c)}
      />
    </Svg>
  );
};

export const ArrowUpRightIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M7 17 17 7M9 7h8v8" {...stroke(c)} />
    </Svg>
  );
};

export const ChevronRightIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="m9 5 7 7-7 7" {...stroke(c)} />
    </Svg>
  );
};

export const ArrowUpIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M12 19V5M6 11l6-6 6 6" {...stroke(c, 2)} />
    </Svg>
  );
};

export const SparkleIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7ZM19 15c.3 2 1 2.7 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.3 2.7-1 3-3Z"
        fill={c}
      />
    </Svg>
  );
};

export const QuoteIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 14;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M4 17c0-5 2-8 6-10M14 17c0-5 2-8 6-10M4 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Zm10 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Z"
        {...stroke(c)}
      />
    </Svg>
  );
};

export const WaveIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" {...stroke(c)} />
    </Svg>
  );
};

export const SlidersIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" {...stroke(c)} />
    </Svg>
  );
};

// A window with a panel down its left side: open or close the sidebar.
export const SidebarIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 18;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11ZM9.5 4v16"
        {...stroke(c)}
      />
    </Svg>
  );
};

// A speech bubble: tell Tint what to play instead.
export const ChatIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" {...stroke(c)} />
    </Svg>
  );
};

// Thumbs down: "this doesn't fit the vibe".
export const ThumbDownIcon = (p: P & { filled?: boolean }) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M7 14V4M7 14l3.5 6.2a1.6 1.6 0 0 0 3-.9L13 15h5.2a2 2 0 0 0 2-2.3l-1.1-7A2 2 0 0 0 17.1 4H7M7 14H4.5A1.5 1.5 0 0 1 3 12.5v-7A1.5 1.5 0 0 1 4.5 4H7"
        {...stroke(c)}
        fill={p.filled ? c : 'none'}
      />
    </Svg>
  );
};

// A calendar page: your recaps.
export const CalendarIcon = (p: P) => {
  const c = useTone(p);
  const s = p.size ?? 16;
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path
        d="M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM4 10h16M8 4v4M16 4v4M8 14h3"
        {...stroke(c)}
      />
    </Svg>
  );
};
