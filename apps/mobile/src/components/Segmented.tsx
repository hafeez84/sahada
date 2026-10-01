import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts, radii, space, themed } from '@/theme/tokens';
import { T } from './T';

export function Segmented({ items, value, onChange, compact }: { items: readonly string[]; value: number; onChange?: (i: number) => void; compact?: boolean }) {
  return (
    <View style={[styles.wrap, compact && { borderRadius: radii.md }]} accessibilityRole="tablist">
      {items.map((label, i) => {
        const on = i === value;
        return (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange?.(i)}
            style={[styles.item, { height: compact ? 36 : 40, borderRadius: compact ? radii.xs : radii.sm }, on && { backgroundColor: colors.accent }]}
          >
            <T v="chip" color={on ? colors.onAccent : colors.text} style={on ? { fontFamily: fonts.bodyBold } : undefined}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { flexDirection: 'row', gap: 6, padding: space.xs, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
