import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { T } from './T';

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

/** Number over a small caption in an angled box; three to a row (Kartım, Oyuncu profili). */
export function StatTile({ value, label, color = colors.text }: { value: string; label: string; color?: string }) {
  return (
    <AngledBox cut="button" fill={colors.panel} stroke={colors.line} style={styles.stat}>
      <T v="condensed" color={color} style={{ fontSize: 26, lineHeight: 28 }} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
      <T v="kicker" style={{ fontSize: 11, lineHeight: 13, letterSpacing: 1 }} numberOfLines={1}>{label}</T>
    </AngledBox>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  stat: { width: '32%', paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center' },
}));
