import { Pressable, StyleSheet, View } from 'react-native';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { Icon, type IconName } from './Icon';
import { T } from './T';

export function Chip({ label, selected, onPress, icon, leading }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; leading?: React.ReactNode }) {
  // Selected = gold fill with dark ink; otherwise a hairline parallelogram.
  const fg = selected ? colors.onAccent : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress} hitSlop={{ top: 5, bottom: 5 }}
      style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <AngledBox cut="button" gradient={selected ? [colors.cardGoldA, colors.goldFillB] : undefined} fill={selected ? undefined : colors.panel}
        stroke={selected ? undefined : colors.borderStrong} style={styles.chip}>
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={16} color={fg} /> : null}
          {leading}
          <T v="chip" color={fg}>{label}</T>
        </View>
      </AngledBox>
    </Pressable>
  );
}

// live = the red "CANLI" badge of camera pitches (0045/0051).
type Tone = 'success' | 'accent' | 'muted' | 'light' | 'live';
const TONE: Record<Tone, string> = themed(() => ({ success: colors.success, accent: colors.accent, muted: colors.textMuted, light: colors.text, live: colors.danger }));

export function StatusChip({ label, tone = 'success', icon }: { label: string; tone?: Tone; icon?: IconName | null }) {
  const c = TONE[tone];
  const ic = icon === undefined ? (tone === 'success' ? 'check' : null) : icon;
  return (
    <AngledBox cut="button" stroke={c} style={styles.status}>
      {ic ? <Icon name={ic} size={13} color={c} strokeWidth={2.5} /> : null}
      <T v="chip" color={c} style={{ fontSize: 13 }}>{label}</T>
    </AngledBox>
  );
}

export function ChipRow({ children, wrap }: { children: React.ReactNode; wrap?: boolean }) {
  return <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: wrap ? 'wrap' : 'nowrap' }}>{children}</View>;
}

const styles = themed(() => StyleSheet.create({
  chip: { height: sizes.chip + 2, paddingHorizontal: 16, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  status: { height: sizes.statusChip, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start' },
}));
