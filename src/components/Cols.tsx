import { ReactNode } from 'react';
import { View } from 'react-native';
import { useLayout } from '@/lib/layout';

// Two things side by side on a computer, one under the other on a phone.
export function Cols({
  children,
  gap = 36,
  ratio = [1, 1],
  stretch,
}: {
  children: [ReactNode, ReactNode];
  gap?: number;
  ratio?: [number, number];
  stretch?: boolean; // both columns as tall as the taller one
}) {
  const { wide } = useLayout();
  if (!wide) return <>{children}</>;
  return (
    <View style={{ flexDirection: 'row', gap, alignItems: stretch ? 'stretch' : 'flex-start' }}>
      <View style={{ flex: ratio[0], minWidth: 0 }}>{children[0]}</View>
      <View style={{ flex: ratio[1], minWidth: 0 }}>{children[1]}</View>
    </View>
  );
}
