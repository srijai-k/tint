import Svg, { Circle as Dot, Path } from 'react-native-svg';
import { colors, ink } from '@/lib/theme';

// The copper card's motif: a row of dots, a few lit, joined by arcs.
export function ArcDots({ width, lit = [6, 9, 12, 17, 21], height = 56 }: { width: number; lit?: number[]; height?: number }) {
  const gap = 14;
  const n = Math.floor(width / gap);
  const y = height - 6;
  const x = (i: number) => 6 + i * gap;
  const on = lit.filter((i) => i < n);
  const arcs = on.slice(1).map((b, k) => {
    const a = on[k];
    const r = (x(b) - x(a)) / 2;
    return `M ${x(a)} ${y} A ${r} ${Math.min(r, height - 10)} 0 0 1 ${x(b)} ${y}`;
  });
  return (
    <Svg width={width} height={height}>
      {arcs.map((d, i) => (
        <Path key={i} d={d} stroke={colors.copperGlow} strokeOpacity={0.75} strokeWidth={1.3} fill="none" />
      ))}
      {Array.from({ length: n }, (_, i) => (
        <Dot key={i} cx={x(i)} cy={y} r={on.includes(i) ? 3.4 : 2.2} fill={on.includes(i) ? colors.copperGlow : ink(0.18)} />
      ))}
    </Svg>
  );
}
