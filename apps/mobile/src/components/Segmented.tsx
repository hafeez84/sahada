import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { T } from './T';

/** Row of angled options; the selected one is gold (Görünüm KOYU/AÇIK/SİSTEM, formats, durations). */
export function Segmented({ items, value, onChange, compact }: { items: readonly string[]; value: number; onChange?: (i: number) => void; compact?: boolean }) {
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {items.map((label, i) => {
        const on = i === value;
        return (
          <Pressable key={label} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => onChange?.(i)} style={{ flex: 1 }}>
            <AngledBox cut="button" gradient={on ? [colors.cardGoldA, colors.goldFillB] : undefined} fill={on ? undefined : colors.panel} stroke={on ? undefined : colors.line}
              style={[styles.item, { height: compact ? 40 : 46 }]}>
              <T v="chip" color={on ? colors.onAccent : colors.text} numberOfLines={1}>{label}</T>
            </AngledBox>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: space.sm },
  item: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
});
