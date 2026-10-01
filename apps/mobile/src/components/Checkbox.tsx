import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space, themed } from '@/theme/tokens';
import { Icon } from './Icon';

export function Checkbox({ checked, onChange, children, accessibilityLabel }: {
  checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; accessibilityLabel: string;
}) {
  // The box is the accessible checkbox; the label toggles too but stays non-accessible so links
  // inside it (KVKK, terms) remain separately reachable.
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={accessibilityLabel} accessibilityState={{ checked }} hitSlop={11} onPress={() => onChange(!checked)}
        style={[styles.box, checked && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
        {checked ? <Icon name="check" size={14} color={colors.onAccent} strokeWidth={3} /> : null}
      </Pressable>
      <Pressable accessible={false} onPress={() => onChange(!checked)} style={{ flex: 1 }}>{children}</Pressable>
    </View>
  );
}

export function Radio({ selected }: { selected: boolean }) {
  return (
    <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.radioOff }]}>
      {selected ? <View style={styles.dot} /> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
}));
