import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { type as typeStyles, type TypeVariant } from '@/theme/tokens';
import { upperTR } from '@/lib/format';

// RN's textTransform uppercases with the default locale, which turns "i" into "I" instead of "İ".
// Every display heading is Turkish, so do the casing in JS and let the style through as 'none'.
const upperChildren = (node: React.ReactNode): React.ReactNode =>
  typeof node === 'string' ? upperTR(node) : Array.isArray(node) ? node.map(upperChildren) : node;

export function T({ v = 'body', color, style, children, ...rest }: TextProps & { v?: TypeVariant; color?: string }) {
  const flat: TextStyle = StyleSheet.flatten([typeStyles[v], style]);
  const upper = flat.textTransform === 'uppercase';
  return (
    <Text {...rest} style={[typeStyles[v], color ? { color } : null, style, upper ? { textTransform: 'none' } : null]}>
      {upper ? upperChildren(children) : children}
    </Text>
  );
}
