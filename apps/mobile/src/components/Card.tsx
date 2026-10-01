import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, space, themed } from '@/theme/tokens';

export function Card({ children, style, onPress, accessibilityLabel, accessibilityState, dashed, highlight }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string; accessibilityState?: { selected?: boolean }; dashed?: boolean; highlight?: boolean;
}) {
  const s = [styles.card, dashed && styles.dashed, highlight && { borderColor: colors.accent }, style];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={accessibilityState} onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.9 }]}>
        {children}
      </Pressable>
    );
  }
  return <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={s}>{children}</View>;
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.card, padding: space.lg, gap: space.md },
  dashed: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: colors.borderStrong, borderWidth: 1.5 },
}));
