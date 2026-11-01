import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Chip, ChipRow, IconButton, Sheet, Stack, StickyBottomBar, Switch, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, type MatchFormat } from '@/lib/format';
import { setExploreFilters, useExploreFilters } from '@/lib/exploreFilters';
import { hasFix, useMyLocation } from '@/lib/location';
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

// -1 = no selection. Kept at module level so reopening the sheet shows what is applied.
const NONE = { when: -1, format: -1, dist: -1, level: 0, women: false, near: false, partner: false };
let applied = NONE;
const toggle = (set: (v: number) => void, cur: number, i: number) => set(cur === i ? -1 : i);

export default function Filters() {
  const router = useRouter();
  // Keşfet's "Filtreleri temizle" empties the store: start from nothing then.
  const init = Object.keys(useExploreFilters()).length ? applied : NONE;
  const [when, setWhen] = useState(init.when);
  const [format, setFormat] = useState(init.format);
  const [dist, setDist] = useState(init.dist);
  const [level, setLevel] = useState(init.level);
  const [women, setWomen] = useState(init.women);
  const [near, setNear] = useState(init.near);
  const [partner, setPartner] = useState(init.partner);
  // Without a position fix, distances would be measured from İstanbul: no distance filter then.
  const fix = hasFix(useMyLocation());
  const clear = () => { setWhen(-1); setFormat(-1); setDist(-1); setLevel(0); setWomen(false); setNear(false); setPartner(false); };

  const apply = () => {
    applied = { when, format, dist, level, women, near, partner };
    const range = when === 0 ? istDayRange(0) : when === 1 ? istDayRange(1) : when === 2 ? weekendRange() : undefined;
    const filters: MatchFilters = {
      from: range?.from,
      to: range?.to,
      format: format >= 0 ? FORMAT_KEYS[format] : undefined,
      maxDistanceKm: fix && dist >= 0 ? DISTANCES[dist] : undefined,
      level: LEVEL_KEYS[level],
      womenOnly: women,
      nearThreshold: near,
      partnerOnly: partner,
    };
    setExploreFilters(filters);
    router.back();
  };

  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={100}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="titleLg">{tr.filters.title}</T>
        <IconButton icon="x" label={tr.common.close} onPress={() => router.back()} />
      </View>
      <Stack gap={space.sm}><T v="label">{tr.filters.when}</T><ChipRow wrap>{tr.filters.whenOptions.map((o, i) => <Chip key={o} label={o} selected={when === i} onPress={() => toggle(setWhen, when, i)} />)}</ChipRow></Stack>
      <Stack gap={space.sm}><T v="label">{tr.filters.format}</T><ChipRow wrap>{FORMATS.map((o, i) => <Chip key={o} label={o} selected={format === i} onPress={() => toggle(setFormat, format, i)} />)}</ChipRow></Stack>
      {fix ? <Stack gap={space.sm}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="label">{tr.filters.distance}</T>
          {dist >= 0 ? <T v="bodyBold" style={{ fontSize: 14 }}>{tr.filters.within(DISTANCES[dist])}</T> : null}
        </View>
        <ChipRow>{DISTANCES.map((d, i) => <Chip key={d} label={`${d} km`} selected={dist === i} onPress={() => toggle(setDist, dist, i)} />)}</ChipRow>
      </Stack> : null}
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
