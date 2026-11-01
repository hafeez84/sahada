import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { Icon, type IconName } from './Icon';
import { Ground, type Backdrop } from './Backgrounds';
import { IconButton } from './IconButton';
import { T } from './T';
import { OWNER_HOME, useAppMode } from '@/lib/mode';

/** Lets a field inside a Screen ask to be scrolled into view when it gains focus (the keyboard only
 *  reports opening once, so a second field focused while it stays open on Android needs this). */
export const RevealFocusedContext = createContext<(() => void) | null>(null);

/** Full-screen container with app background and top safe area. */
export function Screen({ children, scroll = true, pad = sizes.screenPad, bottomSpace = 0, backdrop = 'tactics', background, style }: {
  children: React.ReactNode; scroll?: boolean; pad?: number; bottomSpace?: number; backdrop?: Backdrop; background?: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  // iOS gets this from automaticallyAdjustKeyboardInsets; on Android the room has to be made by hand
  // so the ScrollView can scroll a focused field out from under the keyboard.
  const keyboardSpace = Platform.OS === 'android' && keyboard > 0 ? keyboard + insets.bottom : 0;
  // flexGrow lets a <Spacer /> push trailing content to the bottom, as the designs' `flex-grow: 1` does.
  // A focused field in the bottom half of the screen scrolls up to a third of the way down, clear of
  // the keyboard and the sticky action bar that rides on it. iOS's own inset adjustment only keeps it
  // above the keyboard, so the bar could still cover it.
  const scrollRef = useRef<ScrollView>(null);
  const keyboardOpen = useRef(false);
  keyboardOpen.current = keyboard > 0;
  const revealFocused = useCallback(() => {
    if (!keyboardOpen.current) return;
    const input = TextInput.State.currentlyFocusedInput();
    // getInnerViewRef exists at runtime (ScrollView.js) but is missing from RN's .d.ts.
    const content = (scrollRef.current as unknown as { getInnerViewRef(): View | null } | null)?.getInnerViewRef();
    // Fails (silently) on screens further back in the stack, whose content doesn't hold the field.
    if (!input || !content) return;
    const height = Dimensions.get('window').height;
    requestAnimationFrame(() => input.measureInWindow((_x, top, _w, h) => {
      if (top + h <= height / 2) return;
      input.measureLayout(content, (_x2, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - height / 3) }), () => {});
    }));
  }, []);
  // When the keyboard opens, and again each time focus moves to another field while it stays open:
  // iOS reports the keyboard again then; Android doesn't, so Field and Input call it on focus.
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', revealFocused);
    return () => shown.remove();
  }, [revealFocused]);
  useEffect(() => { revealFocused(); }, [keyboardSpace, revealFocused]);
  const inner = [{ flexGrow: 1, paddingTop: insets.top + space.sm, paddingHorizontal: pad, paddingBottom: bottomSpace + insets.bottom + space.xl + keyboardSpace, gap: space.lg }, style];
  return (
    <View style={styles.root}>
      <View style={StyleSheet.absoluteFill}>{background ?? <Ground kind={backdrop} />}</View>
      {scroll ? (
        <ScrollView ref={scrollRef} contentContainerStyle={inner} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
          <RevealFocusedContext.Provider value={revealFocused}>{children}</RevealFocusedContext.Provider>
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </View>
  );
}

/** Top bar: round back/close button, optional title and right slot. `backTo` replaces the screen
 * with that route instead (onboarding steps, where nothing is underneath to go back to). */
export function Header({ onBack, backTo, backIcon = 'back', title, right, backLabel, bigTitle }: {
  onBack?: () => void; backTo?: Href; backIcon?: IconName; title?: React.ReactNode; right?: React.ReactNode; backLabel: string; bigTitle?: boolean;
}) {
  const router = useRouter();
  const centred = right ? ({ textAlign: 'center' } as const) : null;
  const mode = useAppMode();
  // Opened from a link or a push there may be nothing to go back to: land on this mode's home instead of doing nothing.
  const back = () => (backTo ? router.replace(backTo) : router.canGoBack() ? onBack?.() : router.replace(mode === 'owner' ? OWNER_HOME : '/explore'));
  return (
    <View style={styles.header}>
      {onBack || backTo ? <IconButton icon={backIcon} label={backLabel} onPress={back} /> : null}
      {/* With an action on both sides the designs centre the title; otherwise it sits next to the back button. */}
      {typeof title !== 'string' && title ? (
        <View style={{ flex: 1 }}>{title}</View>
      ) : bigTitle ? (
        <T v="h1Sm" style={[{ flex: 1, fontSize: 28 }, centred]}>{title ?? ''}</T>
      ) : (
        <T v="h1Sm" numberOfLines={1} adjustsFontSizeToFit style={[{ flex: 1, fontSize: 24, lineHeight: 26 }, centred]}>{title ?? ''}</T>
      )}
      {right}
    </View>
  );
}

/** How far a Sheet has moved up for the keyboard (null outside a Sheet): its sticky bar rises that much less. */
export const SheetShiftContext = createContext<number | null>(null);

/** Keyboard height, so the sticky action bar sits above the keyboard instead of under it. */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}

/** Sticky bottom bar for the primary action. */
export function StickyBottomBar({ children, background = colors.tabBar, row }: { children: React.ReactNode; background?: string; row?: boolean }) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  // Android reports the keyboard height without the navigation-bar inset, but the root view is
  // edge-to-edge, so that inset has to be added back. iOS already includes the home indicator.
  const sheetShift = useContext(SheetShiftContext) ?? 0;
  const lift = keyboard > 0 ? Math.max(0, keyboard + (Platform.OS === 'android' ? insets.bottom : 0) - sheetShift) : 0;
  // The designs allow ~28pt under the action; the bottom inset already covers that.
  const paddingBottom = keyboard > 0 ? space.md : Math.max(insets.bottom, space.xxl);
  return (
    <View style={[styles.bottom, { bottom: lift, backgroundColor: background, paddingBottom, flexDirection: row ? 'row' : 'column' }]}>
      {children}
    </View>
  );
}

/** Eats the leftover vertical space, pushing what follows to the bottom of the screen. */
export function Spacer() {
  return <View style={{ flexGrow: 1 }} />;
}

export function InfoRow({ icon, children, right, color = colors.textMuted }: { icon: IconName; children: React.ReactNode; right?: React.ReactNode; color?: string }) {
  return (
    <View style={styles.info}>
      <View style={{ marginTop: 2 }}><Icon name={icon} size={17} color={color} /></View>
      <View style={{ flex: 1 }}>{children}</View>
      {right}
    </View>
  );
}

export function NoticeBox({ icon, children, tone = 'success' }: { icon: IconName; children: React.ReactNode; tone?: 'success' | 'dashed' | 'danger' }) {
  const success = tone === 'success';
  const fg = success ? colors.success : tone === 'danger' ? colors.danger : colors.textMuted;
  return (
    <AngledBox cut="panel" fill={success ? colors.successBg : 'transparent'} stroke={success ? undefined : tone === 'danger' ? colors.danger : colors.borderStrong} dashed={tone === 'dashed'} style={styles.notice}>
      <Icon name={icon} size={18} color={fg} />
      <T v="body" color={fg} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{children}</T>
    </AngledBox>
  );
}

export function Row({ children, gap = space.md, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Stack({ children, gap = space.md, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: -8, marginBottom: -space.xs },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.xl, paddingTop: space.md, gap: 10, borderTopWidth: 1, borderTopColor: colors.divider },
  // flex-start like the designs, so the icon stays on the first line when the text wraps.
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  notice: { flexDirection: 'row', gap: space.sm, padding: 14, paddingRight: 22, alignItems: 'flex-start' },
}));
