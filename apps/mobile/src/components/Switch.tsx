import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { T } from './T';

export function Switch({ label, value, onValueChange }: { label: string; value: boolean; onValueChange?: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <T v="bodySemi" style={{ flex: 1 }}>{label}</T>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        onPress={() => onValueChange?.(!value)}
        hitSlop={8}
        style={[styles.track, { backgroundColor: value ? colors.accent : colors.borderStrong, alignItems: value ? 'flex-end' : 'flex-start' }]}
      >
        <View style={styles.thumb} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.text },
});
