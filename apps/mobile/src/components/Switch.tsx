import { Pressable, StyleSheet } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { T } from './T';

/** On/off row in the app's angled look: gold slanted track when on, dark panel when off. */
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
      <AngledBox cut="button" gradient={value ? [colors.cardGoldA, colors.goldFillB] : undefined} fill={value ? undefined : colors.panel}
        stroke={value ? undefined : colors.borderStrong} style={[styles.track, { alignItems: value ? 'flex-end' : 'flex-start' }]}>
        <AngledBox cut="icon" fill={value ? colors.onAccent : colors.textMuted} style={styles.thumb} />
      </AngledBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  track: { width: 58, height: 30, paddingHorizontal: 7, justifyContent: 'center' },
  thumb: { width: 22, height: 20 },
});
