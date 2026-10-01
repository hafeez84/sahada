import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space, themed } from '@/theme/tokens';
import { T } from './T';

export function Switch({ label, value, onValueChange }: { label: string; value: boolean; onValueChange?: (v: boolean) => void }) {
  // The whole row is the switch: tapping the label toggles too, and VoiceOver reads one control.
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange?.(!value)}
      style={styles.row}
    >
      <T v="bodySemi" style={{ flex: 1 }}>{label}</T>
      <View style={[styles.track, { backgroundColor: value ? colors.accent : colors.borderStrong, alignItems: value ? 'flex-end' : 'flex-start' }]}>
        <View style={styles.thumb} />
      </View>
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.thumb },
}));
