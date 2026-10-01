import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, space, themed } from '@/theme/tokens';
import { T } from './T';

/** Bottom sheet used by modal routes (presentation: 'transparentModal'). */
export function Sheet({ children, onClose, top = 140, label, backdropText }: {
  children: React.ReactNode; onClose: () => void; top?: number; label: string; backdropText?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}>
        {backdropText ? <T v="h1" color={colors.textFaint} style={{ paddingTop: insets.top + 40, paddingHorizontal: space.xl }}>{backdropText}</T> : null}
      </Pressable>
      <View accessibilityViewIsModal style={[styles.sheet, { top: top + insets.top }]}>
        <View style={styles.handle} />
        {children}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.sheet, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: space.xl, paddingTop: 10, gap: 14 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong },
}));
