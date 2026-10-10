import { StyleSheet, View } from 'react-native';
import { colors, themed } from '@/theme/tokens';

export function ProgressBar({ value, color = colors.accent, height = 6, markerAt, track }: { value: number; color?: string; height?: number; markerAt?: number; track?: string }) {
  const pct = `${Math.max(0, Math.min(1, value)) * 100}%` as const;
  return (
    <View style={[styles.track, { height }, track ? { backgroundColor: track } : null]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={{ width: pct, height, backgroundColor: color }} />
      {markerAt !== undefined ? <View style={[styles.marker, { left: `${markerAt * 100}%`, top: -4, height: height + 8 }]} /> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  track: { backgroundColor: colors.track, width: '100%' },
  marker: { position: 'absolute', width: 2, backgroundColor: colors.text },
}));
