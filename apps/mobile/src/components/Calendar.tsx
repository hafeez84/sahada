import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { colors, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatLongDate, istanbulDateAt, monthGrid, monthOffsetOf } from '@/lib/format';
import { AngledBox } from './Angled';
import { IconButton } from './IconButton';
import { T } from './T';

// A hair under 1/7 so seven cells never wrap on rounding.
const COL = '14.28%';

/** Month grid date picker. Days are offsets from today (Istanbul); only days 0…`maxDay` where `enabled` says yes can be picked. */
export function Calendar({ value, maxDay, enabled = () => true, onPick }: {
  value: number; maxDay: number; enabled?: (day: number) => boolean; onPick: (day: number) => void;
}) {
  const lastMonth = monthOffsetOf(maxDay);
  const [month, setMonth] = useState(Math.min(monthOffsetOf(Math.max(0, value)), lastMonth));
  const { title, cells } = monthGrid(month);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="back" label={tr.create.prevMonth} disabled={month === 0} onPress={() => setMonth(month - 1)} />
        <T v="condensed" style={{ fontSize: 20 }} accessibilityRole="header">{title}</T>
        <IconButton icon="chevron" label={tr.create.nextMonth} disabled={month >= lastMonth} onPress={() => setMonth(month + 1)} />
      </View>
      <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {tr.create.weekdaysShort.map((w) => <T key={w} v="label" color={colors.textMuted} style={{ width: COL, textAlign: 'center' }}>{w}</T>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((c, i) => {
          if (!c) return <View key={`p${i}`} style={{ width: COL }} />;
          const on = c.offset === value;
          const ok = c.offset >= 0 && c.offset <= maxDay && enabled(c.offset);
          const at = istanbulDateAt(c.offset, 12);
          return (
            <Pressable key={c.offset} disabled={!ok} onPress={() => onPick(c.offset)} accessibilityRole="button"
              // "Bugün"/"Yarın" first so the label reads naturally (and e2e flows can tap them).
              accessibilityLabel={c.offset >= 0 && c.offset < 2 ? formatDayLabel(at) : formatLongDate(at)}
              accessibilityState={{ selected: on, disabled: !ok }} style={{ width: COL, height: sizes.touch, padding: 2 }}>
              <AngledBox cut="button" gradient={on ? [colors.cardGoldA, colors.goldFillB] : undefined} stroke={c.offset === 0 && !on ? colors.line : undefined}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <T v="condensed" color={on ? colors.onAccent : ok ? colors.text : colors.textMuted} style={{ fontSize: 18, opacity: ok ? 1 : 0.45 }}>{c.day}</T>
              </AngledBox>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
