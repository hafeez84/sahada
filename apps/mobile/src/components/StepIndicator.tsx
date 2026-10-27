import { Pressable, View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { AngledBox } from './Angled';
import { T } from './T';

/** Full-width angled step bars with "ADIM n/3" under them (design: CreateDetails). */
export function StepIndicator({ step, total = 3, caption }: { step: number; total?: number; caption?: string }) {
  return (
    <View style={{ gap: 6, alignSelf: 'stretch', minWidth: 96 }} accessible accessibilityLabel={tr.auth.step(step, total)}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: total }, (_, i) => <AngledBox key={i} cut="button" fill={i < step ? colors.gold : colors.track} style={{ flex: 1, height: 6 }} />)}
      </View>
      <T v="kicker" style={{ fontSize: 12, marginTop: space.xs / 2 }}>{caption ? `${tr.auth.step(step, total)} · ${caption}` : tr.auth.step(step, total)}</T>
    </View>
  );
}

/** Create-match steps as angled bars with their names under them; tapping one opens that step. */
export function StepTabs({ steps, step, onStep }: { steps: readonly string[]; step: number; onStep?: (i: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityRole="tablist">
      {steps.map((label, i) => (
        <Pressable key={label} accessibilityRole="tab" accessibilityLabel={`${i + 1}. ${label}`} accessibilityState={{ selected: i === step }}
          disabled={!onStep} onPress={() => onStep?.(i)} style={{ flex: 1, gap: 6, paddingVertical: 8 }}>
          <AngledBox cut="button" fill={i <= step ? colors.gold : colors.track} style={{ height: 6 }} />
          <T v="kicker" color={i === step ? colors.text : colors.textMuted} style={{ fontSize: 12 }}>{`${i + 1} · ${label}`}</T>
        </Pressable>
      ))}
    </View>
  );
}
