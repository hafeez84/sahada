import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Chip, ChipRow, IconButton, Sheet, Stack, StickyBottomBar, Switch, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, type MatchFormat } from '@/lib/format';
import { setExploreFilters } from '@/lib/exploreFilters';
import type { MatchFilters } from '@/lib/queries';

const FORMAT_KEYS = Object.keys(FORMAT_LABEL) as MatchFormat[];
const FORMATS = Object.values(FORMAT_LABEL);
const DISTANCES = [2, 5, 10, 20];
const LEVEL_KEYS = [undefined, 'beginner', 'intermediate', 'advanced'] as const;

const IST = 3 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
/** [from, to) for the Istanbul calendar day `dayOffset` days from today. */
function istDayRange(dayOffset: number): { from: Date; to: Date } {
  const dayStart = Math.floor((Date.now() + IST) / DAY) * DAY;
  return { from: new Date(dayStart + dayOffset * DAY - IST), to: new Date(dayStart + (dayOffset + 1) * DAY - IST) };
}
/** The coming Saturday–Sunday in Istanbul (today, if today already is one of those days). */
function weekendRange(): { from: Date; to: Date } {
  const dow = new Date(Date.now() + IST).getUTCDay();
  const daysToSat = (6 - dow) % 7;
  return { from: istDayRange(daysToSat).from, to: istDayRange(daysToSat + 1).to };
}

export default function Filters() {
  const router = useRouter();
  const [when, setWhen] = useState(0);
  const [format, setFormat] = useState(2);
  const [dist, setDist] = useState(2);
  const [level, setLevel] = useState(0);
  const [women, setWomen] = useState(false);
  const [near, setNear] = useState(true);
  const [partner, setPartner] = useState(false);
  const clear = () => { setWhen(0); setFormat(2); setDist(2); setLevel(0); setWomen(false); setNear(false); setPartner(false); };

  const apply = () => {
    // "Tarih seç" (index 3) has no date-picker UI yet, so it applies no date bound.
    const range = when === 0 ? istDayRange(0) : when === 1 ? istDayRange(1) : when === 2 ? weekendRange() : undefined;
    const filters: MatchFilters = {
      from: range?.from,
      to: range?.to,
      format: FORMAT_KEYS[format],
      maxDistanceKm: DISTANCES[dist],
      level: LEVEL_KEYS[level],
      womenOnly: women,
      nearThreshold: near,
      partnerOnly: partner,
    };
    setExploreFilters(filters);
    router.back();
  };

  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={100} backdropText={tr.explore.title}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="titleLg">{tr.filters.title}</T>
        <IconButton icon="x" label={tr.common.close} onPress={() => router.back()} />
      </View>
      <Stack gap={space.sm}><T v="label">{tr.filters.when}</T><ChipRow wrap>{tr.filters.whenOptions.map((o, i) => <Chip key={o} label={o} selected={when === i} onPress={() => setWhen(i)} />)}</ChipRow></Stack>
      <Stack gap={space.sm}><T v="label">{tr.filters.format}</T><ChipRow wrap>{FORMATS.map((o, i) => <Chip key={o} label={o} selected={format === i} onPress={() => setFormat(i)} />)}</ChipRow></Stack>
      <Stack gap={space.sm}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="label">{tr.filters.distance}</T>
          <T v="bodyBold" style={{ fontSize: 14 }}>{tr.filters.within(DISTANCES[dist])}</T>
        </View>
        <ChipRow>{DISTANCES.map((d, i) => <Chip key={d} label={`${d} km`} selected={dist === i} onPress={() => setDist(i)} />)}</ChipRow>
      </Stack>
      <Stack gap={space.sm}><T v="label">{tr.filters.level}</T><ChipRow wrap>{tr.filters.levelOptions.map((o, i) => <Chip key={o} label={o} selected={level === i} onPress={() => setLevel(i)} />)}</ChipRow></Stack>
      <View>
        <Switch label={tr.filters.womenOnly} value={women} onValueChange={setWomen} />
        <Switch label={tr.filters.nearThreshold} value={near} onValueChange={setNear} />
        <Switch label={tr.filters.partnerOnly} value={partner} onValueChange={setPartner} />
      </View>
      <StickyBottomBar background={colors.sheet} row>
        <Button variant="secondary" label={tr.filters.clear} onPress={clear} style={{ flex: 1 }} />
        <Button label={tr.filters.show} onPress={apply} style={{ flex: 1 }} />
      </StickyBottomBar>
    </Sheet>
  );
}
