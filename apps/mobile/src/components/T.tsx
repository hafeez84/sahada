import { StyleSheet, Text, useWindowDimensions, type TextProps, type TextStyle } from 'react-native';
import { type as typeStyles, type TypeVariant } from '@/theme/tokens';
import { upperTR } from '@/lib/format';

// RN's textTransform uppercases with the default locale, which turns "i" into "I" instead of "İ".
// Every display heading is Turkish, so do the casing in JS and let the style through as 'none'.
const upperChildren = (node: React.ReactNode): React.ReactNode =>
  typeof node === 'string' ? upperTR(node) : Array.isArray(node) ? node.map(upperChildren) : node;

// The text of string / number children joined, or undefined when there are elements inside.
const plain = (node: React.ReactNode): string | undefined => {
  const parts = Array.isArray(node) ? node : [node];
  return parts.every((x) => typeof x === 'string' || typeof x === 'number') ? parts.join('') : undefined;
};

// Dynamic Type goes up to ~3.6×; uncapped, display headings break mid-word and fixed-height
// controls clip. Scale font size and line height together here, capped per variant
// (maxFontSizeMultiplier overrides the cap).
const MAX_SCALE: Partial<Record<TypeVariant, number>> = {
  hero: 1.15, h1: 1.15, h1Sm: 1.15, cardTime: 1.15, bigNumber: 1.15, countdown: 1.15, price: 1.15, priceLg: 1.15,
  tab: 1.15, chip: 1.2, button: 1.2, label: 1.3, kicker: 1.3, condensed: 1.2,
};

export function T({ v = 'body', color, style, children, ...rest }: TextProps & { v?: TypeVariant; color?: string }) {
  const flat: TextStyle = StyleSheet.flatten([typeStyles[v], style]);
  const upper = flat.textTransform === 'uppercase';
  const k = Math.min(useWindowDimensions().fontScale, rest.maxFontSizeMultiplier ?? MAX_SCALE[v] ?? 1.4);
  const scaled = { fontSize: flat.fontSize && flat.fontSize * k, lineHeight: flat.lineHeight && flat.lineHeight * k };
  return (
    // Screen readers spell out ALL-CAPS words, so an uppercased string keeps its own case as the label
    // (this is also what UI tests match on).
    <Text accessibilityLabel={upper ? plain(children) : undefined} {...rest} allowFontScaling={false}
      style={[typeStyles[v], color ? { color } : null, style, scaled, upper ? { textTransform: 'none' } : null]}>
      {upper ? upperChildren(children) : children}
    </Text>
  );
}
