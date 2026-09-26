import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, sizes, space } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { T } from './T';

/** Full-screen container with app background and top safe area. */
export function Screen({ children, scroll = true, pad = sizes.screenPad, bottomSpace = 0, background, style }: {
  children: React.ReactNode; scroll?: boolean; pad?: number; bottomSpace?: number; background?: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const inner = [{ paddingTop: insets.top + space.sm, paddingHorizontal: pad, paddingBottom: bottomSpace + insets.bottom + space.xl, gap: space.lg }, style];
  return (
    <View style={styles.root}>
      {background ? <View style={StyleSheet.absoluteFill}>{background}</View> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </View>
  );
}

/** Top bar: round back/close button, optional title and right slot. */
export function Header({ onBack, backIcon = 'back', title, right, backLabel, bigTitle }: {
  onBack?: () => void; backIcon?: IconName; title?: string; right?: React.ReactNode; backLabel: string; bigTitle?: boolean;
}) {
  return (
    <View style={styles.header}>
      {onBack ? <IconButton icon={backIcon} label={backLabel} onPress={onBack} /> : null}
      {bigTitle ? <T v="h1Sm" style={{ flex: 1, fontSize: 28 }}>{title ?? ''}</T> : <T v="bodySemi" style={{ flex: 1, fontSize: 16 }}>{title ?? ''}</T>}
      {right}
    </View>
  );
}

/** Sticky bottom bar for the primary action. */
export function StickyBottomBar({ children, background = colors.tabBar, row }: { children: React.ReactNode; background?: string; row?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bottom, { backgroundColor: background, paddingBottom: Math.max(insets.bottom, space.md) + space.md, flexDirection: row ? 'row' : 'column' }]}>
      {children}
    </View>
  );
}

export function InfoRow({ icon, children, right, color = colors.textMuted }: { icon: IconName; children: React.ReactNode; right?: React.ReactNode; color?: string }) {
  return (
    <View style={styles.info}>
      <Icon name={icon} size={17} color={color} />
      <View style={{ flex: 1 }}>{children}</View>
      {right}
    </View>
  );
}

export function NoticeBox({ icon, children, tone = 'success' }: { icon: IconName; children: React.ReactNode; tone?: 'success' | 'dashed' }) {
  const success = tone === 'success';
  return (
    <View style={[styles.notice, success ? { backgroundColor: colors.successBg } : { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong }]}>
      <Icon name={icon} size={18} color={success ? colors.success : colors.textMuted} />
      <T v="body" color={success ? colors.success : colors.textMuted} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{children}</T>
    </View>
  );
}

export function Row({ children, gap = space.md, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Stack({ children, gap = space.md, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: -8, marginBottom: -space.xs },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.xl, paddingTop: space.md, gap: 10, borderTopWidth: 1, borderTopColor: colors.divider },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  notice: { flexDirection: 'row', gap: space.sm, padding: 14, borderRadius: 12, alignItems: 'flex-start' },
});
