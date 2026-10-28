import { View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { upperTR } from '@/lib/format';
import { AngledBox } from './Angled';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { T } from './T';

/** A big choice: sign-up's Oyuncuyum / Saha yöneticisiyim, and the mode switches in Kartım and Tesis (10n). */
export function ChoiceCard({ icon, title, body, gold, onPress }: { icon: IconName; title: string; body: string; gold?: boolean; onPress: () => void }) {
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}. ${body}`} highlight={gold}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg }}>
      <AngledBox cut="icon" fill={colors.surface2} style={{ width: 56, height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={gold ? colors.gold : colors.accent} />
      </AngledBox>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="condensed" style={{ fontSize: 24, lineHeight: 30 }}>{upperTR(title)}</T>
        <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{body}</T>
      </View>
      <Icon name="chevron" size={20} color={gold ? colors.gold : colors.textMuted} />
    </Card>
  );
}
