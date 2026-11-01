import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, OwnerNoPitch, Screen, Segmented, StatTile, T, Loading } from '@/components';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatMonthYear, istanbulDateAt } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useOwnerPitch, useOwnerReport } from '@/lib/owner';

/** First day of this month or the previous one (Istanbul), as owner_report's p_month. */
const monthStart = (back: number) => {
  const d = istanbulDateAt(0, 12);
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1, 12));
  return { date: m, iso: m.toISOString().slice(0, 10) };
};

/** Owner mode → Maçlar → Rapor: what Sahada brought to the pitch this month (the renewal talk's numbers). */
export default function OwnerReportScreen() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitch, loading, isError, refetch } = useOwnerPitch(loc);
  const [back, setBack] = useState(0);
  const month = monthStart(back);
  const { data: r, isError: rError, refetch: rRefetch } = useOwnerReport(pitch?.id, month.iso);

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;

  const tile = (value: number | undefined, label: string, color?: string) => <StatTile key={label} value={value == null ? '–' : String(value)} label={label} color={color} />;
  return (
    <Screen backdrop="lines" style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.ownerMode.reportTitle} />
      <T v="muted">{pitch.name}</T>
      <Segmented items={[formatMonthYear(monthStart(0).date), formatMonthYear(monthStart(1).date)]} value={back} onChange={setBack} />
      {!r ? <Loading error={rError} onRetry={rRefetch} /> : (
        <View style={styles.grid}>
          {tile(r.played, tr.ownerMode.report.played)}
          {tile(r.players, tr.ownerMode.report.players, colors.success)}
        </View>
      )}
      {r && !r.played ? <T v="muted">{tr.ownerMode.report.empty}</T> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 6 } });
