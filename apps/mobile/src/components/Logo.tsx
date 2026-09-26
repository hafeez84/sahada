import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, fonts, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { T } from './T';

/** Map pin containing a pitch centre circle. variant: 'accent' (default), 'dark' (on coral), 'light' (on light). */
export function LogoMark({ size = 64, variant = 'accent' }: { size?: number; variant?: 'accent' | 'dark' | 'light' }) {
  const pin = variant === 'accent' ? colors.accent : colors.onAccent;
  const line = variant === 'accent' ? colors.onAccent : variant === 'dark' ? colors.accent : colors.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="M32 3C19.3 3 9 13.1 9 25.6 9 42.4 32 61 32 61s23-18.6 23-35.4C55 13.1 44.7 3 32 3z" fill={pin} />
      <Circle cx={32} cy={25} r={10} fill="none" stroke={line} strokeWidth={3.5} />
      <Path d="M17 25h30" stroke={line} strokeWidth={3.5} strokeLinecap="round" />
      <Circle cx={32} cy={25} r={2.5} fill={line} />
    </Svg>
  );
}

export function Logo({ size = 32, wordSize = 26 }: { size?: number; wordSize?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessible accessibilityLabel={tr.brand.name}>
      <LogoMark size={size} />
      <T style={{ fontFamily: fonts.display, fontSize: wordSize, letterSpacing: 2, color: colors.text }}>{tr.brand.name}</T>
    </View>
  );
}
