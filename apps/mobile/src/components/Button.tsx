import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, sizes, space, themed } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { T } from './T';

type Variant = 'primary' | 'secondary' | 'light' | 'outlineAccent' | 'ghost';

const V: Record<Variant, { bg: string; fg: string; border?: string }> = themed(() => ({
  primary: { bg: colors.accent, fg: colors.onAccent },
  secondary: { bg: colors.surface, fg: colors.text, border: colors.borderStrong },
  light: { bg: colors.text, fg: colors.onAccent },
  outlineAccent: { bg: 'transparent', fg: colors.accent, border: colors.accent },
  ghost: { bg: 'transparent', fg: colors.textMuted },
}));

export function Button({ label, onPress, variant = 'primary', icon, iconRight, disabled, loading, small, style, accessibilityLabel }: {
  label: string; onPress?: () => void; variant?: Variant; icon?: IconName; iconRight?: IconName; disabled?: boolean; loading?: boolean;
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
      style={({ pressed }) => [
        styles.base,
        { height: small ? sizes.ctaSm : sizes.cta, backgroundColor: v.bg, borderColor: v.border ?? 'transparent', borderWidth: v.border ? 1 : 0 },
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.85 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={18} color={v.fg} /> : null}
          <T v="button" color={v.fg} style={small ? { fontSize: 15 } : undefined}>{label}</T>
          {iconRight ? <Icon name={iconRight} size={18} color={v.fg} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
