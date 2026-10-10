import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';

/** Angled translucent panel with a gold hairline (FIFA look). highlight = coral edge, dashed = empty slot. */
export function Card({ children, style, onPress, accessibilityLabel, accessibilityState, dashed, highlight }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string; accessibilityState?: { selected?: boolean }; dashed?: boolean; highlight?: boolean;
}) {
  const box = (
    <AngledBox cut="panel" fill={dashed ? 'transparent' : colors.panel} stroke={highlight ? colors.accent : dashed ? colors.borderStrong : colors.line}
      strokeWidth={highlight ? 1.5 : 1} dashed={dashed} style={[styles.card, style]}>
      {children}
    </AngledBox>
  );
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={accessibilityState} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.9 }}>
        {box}
      </Pressable>
    );
  }
  return accessibilityLabel ? <AngledBoxA11y label={accessibilityLabel}>{box}</AngledBoxA11y> : box;
}

function AngledBoxA11y({ label, children }: { label: string; children: React.ReactNode }) {
  return <Pressable accessible accessibilityLabel={label} disabled>{children}</Pressable>;
}

const styles = themed(() => StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
}));
