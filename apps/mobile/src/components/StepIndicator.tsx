import { View } from 'react-native';
import { colors, fonts, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { T } from './T';

export function StepIndicator({ step, total = 3 }: { step: number; total?: number }) {
  return (
    <View style={{ alignItems: 'flex-end', gap: 6, paddingRight: space.sm }} accessible accessibilityLabel={tr.auth.step(step)}>
      <T v="small" style={{ fontFamily: fonts.bodySemi }}>{tr.auth.step(step)}</T>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: total }, (_, i) => <View key={i} style={{ width: 22, height: 4, borderRadius: 2, backgroundColor: i < step ? colors.accent : colors.borderStrong }} />)}
      </View>
    </View>
  );
}
