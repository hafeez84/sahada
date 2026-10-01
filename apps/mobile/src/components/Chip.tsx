import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts, radii, sizes, space, themed } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { T } from './T';

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  const fg = selected ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.chip, selected ? styles.on : styles.off]}
    >
      <View style={styles.row}>
        {icon ? <Icon name={icon} size={16} color={fg} /> : null}
        <T v="chip" color={fg} style={selected ? { fontFamily: fonts.bodyBold } : undefined}>{label}</T>
      </View>
    </Pressable>
  );
}

type Tone = 'success' | 'accent' | 'muted' | 'light';
const TONE: Record<Tone, string> = themed(() => ({ success: colors.success, accent: colors.accent, muted: colors.textMuted, light: colors.text }));

export function StatusChip({ label, tone = 'success', icon }: { label: string; tone?: Tone; icon?: IconName | null }) {
  const c = TONE[tone];
  const ic = icon === undefined ? (tone === 'success' ? 'check' : null) : icon;
  return (
    <View style={[styles.status, { borderColor: c }]}>
      {ic ? <Icon name={ic} size={13} color={c} strokeWidth={2.5} /> : null}
      <T v="smallBold" color={c}>{label}</T>
    </View>
  );
}

export function ChipRow({ children, wrap }: { children: React.ReactNode; wrap?: boolean }) {
  return <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: wrap ? 'wrap' : 'nowrap' }}>{children}</View>;
}

const styles = themed(() => StyleSheet.create({
  chip: { height: sizes.chip, paddingHorizontal: 14, borderRadius: radii.pill, justifyContent: 'center' },
  on: { backgroundColor: colors.accent },
  off: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { height: sizes.statusChip, paddingHorizontal: 10, borderRadius: radii.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' },
}));
