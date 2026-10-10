import { View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { AngledBox } from './Angled';
import { T } from './T';

/** Full-width angled step bars with "ADIM n/3" under them (design: CreateDetails). */
export function StepIndicator({ step, total = 3, caption }: { step: number; total?: number; caption?: string }) {
  return (
    <View style={{ gap: 6, alignSelf: 'stretch', minWidth: 96 }} accessible accessibilityLabel={tr.auth.step(step)}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: total }, (_, i) => <AngledBox key={i} cut="button" fill={i < step ? colors.gold : colors.track} style={{ flex: 1, height: 6 }} />)}
      </View>
      <T v="kicker" style={{ fontSize: 12, marginTop: space.xs / 2 }}>{caption ? `${tr.auth.step(step)} · ${caption}` : tr.auth.step(step)}</T>
    </View>
  );
}
