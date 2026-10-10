import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { Icon, type IconName } from './Icon';
import { T } from './T';

type Variant = 'primary' | 'gold' | 'secondary' | 'light' | 'outlineAccent' | 'ghost';

// FIFA look: angled (parallelogram) buttons with italic condensed labels. Coral = the main action,
// gold = the big "go" action (join, publish), secondary = translucent panel with a gold hairline.
const V: Record<Variant, { gradient?: [string, string]; fill?: string; fg: string; stroke?: string }> = themed(() => ({
  primary: { gradient: [colors.accentFill, colors.accentFillDeep], fg: colors.onAccent },
  gold: { gradient: [colors.cardGoldA, colors.goldFillB], fg: colors.onAccent },
  light: { gradient: [colors.cardGoldA, colors.goldFillB], fg: colors.onAccent },
  secondary: { fill: colors.panel, fg: colors.text, stroke: colors.line },
  outlineAccent: { fill: 'transparent', fg: colors.accent, stroke: colors.accent },
  ghost: { fill: 'transparent', fg: colors.textMuted },
}));

/** `sub` adds a small second line under the label (design: MAÇA KATIL / ŞİMDİLİK ÜCRETSİZ · SAHADA 200 ₺). */
export function Button({ label, sub, onPress, variant = 'primary', icon, iconRight, disabled, loading, small, style, accessibilityLabel }: {
  label: string; sub?: string; onPress?: () => void; variant?: Variant; icon?: IconName; iconRight?: IconName; disabled?: boolean; loading?: boolean;
  small?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const v = V[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [(pressed || disabled) && { opacity: disabled ? 0.45 : 0.85 }, pressed && { transform: [{ scale: 0.98 }] }, style]}
    >
      <AngledBox cut="button" gradient={v.gradient} fill={v.fill} stroke={v.stroke} style={[styles.base, { height: small ? sizes.ctaSm : sub ? sizes.cta + 6 : sizes.cta }]}>
        {loading ? (
          <ActivityIndicator color={v.fg} />
        ) : (
          <View style={styles.row}>
            {icon ? <Icon name={icon} size={18} color={v.fg} /> : null}
            <T v="button" color={v.fg} style={small ? { fontSize: 18, lineHeight: 20 } : undefined} numberOfLines={1}>{label}</T>
            {iconRight ? <Icon name={iconRight} size={18} color={v.fg} /> : null}
          </View>
        )}
        {sub && !loading ? <T v="label" color={v.fg} numberOfLines={1} style={{ fontSize: 11, lineHeight: 13, letterSpacing: 0.5 }}>{sub}</T> : null}
      </AngledBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
