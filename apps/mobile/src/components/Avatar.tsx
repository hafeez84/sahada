import { StyleSheet, View } from 'react-native';
import { colors, sizes } from '@/theme/tokens';
import { Icon } from './Icon';
import { T } from './T';

export function Avatar({ text, size = sizes.avatarMd, tone = 0, ring, empty, emptyAccent }: {
  text?: string; size?: number; tone?: number | 'accent'; ring?: string; empty?: boolean; emptyAccent?: boolean;
}) {
  if (empty) {
    return (
      <View style={[styles.base, { width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: emptyAccent ? colors.accent : colors.borderStrong }]}>
        {emptyAccent ? <Icon name="plus" size={18} color={colors.accent} /> : null}
      </View>
    );
  }
  const bg = tone === 'accent' ? colors.accent : tone % 2 === 0 ? colors.avatarA : colors.avatarB;
  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }, ring ? { borderWidth: 2, borderColor: ring } : null]}>
      <T v="smallBold" maxFontSizeMultiplier={1} color={tone === 'accent' ? colors.onAccent : colors.text} style={{ fontSize: Math.max(11, Math.round(size / 3)) }}>{text}</T>
    </View>
  );
}

export function AvatarStack({ items, size = sizes.avatarSm, ringColor = colors.surface }: { items: string[]; size?: number; ringColor?: string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {items.map((t, i) => (
        <View key={`${t}-${i}`} style={{ marginLeft: i === 0 ? 0 : -8 }}>
          <Avatar text={t} size={size} tone={i} ring={ringColor} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center' } });
