import type { Clock } from '@/lib/clock';
import type { Lyrics } from '@/lib/lyrics';
import type { Track } from '@/lib/taste';

export type MotionStageProps = {
  track: Track;
  lyrics: Lyrics | null;
  clock: Clock;
  playing: boolean;
  palette: readonly string[];
  demo: boolean;
  onToggle: () => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (ms: number) => void;
};
