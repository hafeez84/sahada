import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space, themed } from '@/theme/tokens';
import { RevealFocusedContext, SheetShiftContext, useKeyboardHeight } from './Layout';

// Room kept under a focused field for a sheet's own sticky action bar riding on the keyboard.
const BAR_ROOM = 100;

/** Bottom sheet used by modal routes (presentation: 'transparentModal'). */
export function Sheet({ children, onClose, top = 140 }: {
  children: React.ReactNode; onClose: () => void; top?: number; label?: string;
}) {
  const insets = useSafeAreaInsets();
  // With the keyboard open, the sheet moves up just enough to keep the focused field (and the room for
  // a sticky bar) above it; a field near the sheet's top doesn't move it at all.
  const keyboard = useKeyboardHeight();
  const lift = keyboard > 0 ? keyboard + (Platform.OS === 'android' ? insets.bottom : 0) : 0;
  const [shift, setShift] = useState(0);
  const now = useRef({ lift, shift });
  now.current = { lift, shift };
  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    if (!now.current.lift || !input) return;
    requestAnimationFrame(() => input.measureInWindow((_x, top, _w, h) => {
      const { lift: kb, shift: was } = now.current;
      const bottom = top + h + was; // where the field sits with the sheet unmoved
      setShift(Math.min(kb, Math.max(0, bottom - (Dimensions.get('window').height - kb - BAR_ROOM))));
    }));
  }, []);
  useEffect(() => { if (lift) reveal(); else setShift(0); }, [lift, reveal]);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', reveal);
    return () => shown.remove();
  }, [reveal]);
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Tapping outside closes; screen readers use the sheet's own close button, so "Kapat" names one control. */}
      <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      {/* paddingBottom keeps a list in the sheet (city search) scrollable to its end above the keyboard. */}
      <View accessibilityViewIsModal style={[styles.sheet, { top: top + insets.top, paddingBottom: Math.max(0, lift - shift), transform: [{ translateY: -shift }] }]}>
        <View style={styles.handle} />
        <SheetShiftContext.Provider value={shift}>
          <RevealFocusedContext.Provider value={reveal}>{children}</RevealFocusedContext.Provider>
        </SheetShiftContext.Provider>
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.sheet, borderTopWidth: 1, borderColor: colors.line, paddingHorizontal: space.xl, paddingTop: 10, gap: 14 },
  handle: { alignSelf: 'center', width: 40, height: 4, backgroundColor: colors.goldFillB },
}));
