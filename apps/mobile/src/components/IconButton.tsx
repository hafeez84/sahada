import { Pressable, StyleSheet } from 'react-native';
import { colors, sizes, themed } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';

export function IconButton({ icon, label, onPress, size = sizes.touch, square }: {
  icon: IconName; label: string; onPress?: () => void; size?: number; square?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { width: size, height: size, borderRadius: square ? 12 : size / 2 }, pressed && { opacity: 0.8 }]}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  btn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
}));
