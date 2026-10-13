import { Pressable, StyleSheet } from 'react-native';
import { colors, sizes } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { Icon, type IconName } from './Icon';

/** Angled square with a gold icon (back, close, share…). `square` is kept for old call sites; all are angled now. */
export function IconButton({ icon, label, onPress, size = sizes.touch, disabled }: {
  icon: IconName; label: string; onPress?: () => void; size?: number; square?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} hitSlop={6} disabled={disabled}
      onPress={onPress} style={({ pressed }) => (disabled ? { opacity: 0.35 } : pressed && { opacity: 0.8 })}>
      <AngledBox cut="icon" fill={colors.panel} stroke={colors.line} style={[styles.btn, { width: size, height: size }]}>
        <Icon name={icon} size={20} color={colors.gold} />
      </AngledBox>
    </Pressable>
  );
}

/** Heart toggle for favorites; the label says what a tap does / what the state is. */
export function FavoriteButton({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} hitSlop={6} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.8 }}>
      <AngledBox cut="icon" fill={colors.panel} stroke={on ? colors.accent : colors.line} style={[styles.btn, { width: sizes.touch, height: sizes.touch }]}>
        <Icon name="heart" size={20} color={on ? colors.accent : colors.textMuted} filled={on} />
      </AngledBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center' },
});
