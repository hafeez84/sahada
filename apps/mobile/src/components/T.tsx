import { Text, type TextProps } from 'react-native';
import { type as typeStyles, type TypeVariant } from '@/theme/tokens';

export function T({ v = 'body', color, style, ...rest }: TextProps & { v?: TypeVariant; color?: string }) {
  return <Text {...rest} style={[typeStyles[v], color ? { color } : null, style]} />;
}
