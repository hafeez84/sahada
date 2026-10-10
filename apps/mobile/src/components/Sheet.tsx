import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space, themed } from '@/theme/tokens';

/** Bottom sheet used by modal routes (presentation: 'transparentModal'). */
export function Sheet({ children, onClose, top = 140 }: {
  children: React.ReactNode; onClose: () => void; top?: number; label?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Tapping outside closes; screen readers use the sheet's own close button, so "Kapat" names one control. */}
      <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      <View accessibilityViewIsModal style={[styles.sheet, { top: top + insets.top }]}>
        <View style={styles.handle} />
        {children}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.sheet, borderTopWidth: 1, borderColor: colors.line, paddingHorizontal: space.xl, paddingTop: 10, gap: 14 },
  handle: { alignSelf: 'center', width: 40, height: 4, backgroundColor: colors.goldFillB },
}));
