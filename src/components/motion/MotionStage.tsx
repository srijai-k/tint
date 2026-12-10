import type { MotionStageProps } from './types';

// Motion graphics are drawn with the browser's own effects, so for now they
// exist only on the computer (see MotionStage.web.tsx).
export const MOTION_AVAILABLE = false;

export function MotionStage(_props: MotionStageProps) {
  return null;
}
