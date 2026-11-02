import { useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ClaimPrepared, Button, Card, Chip, ChipRow, ErrorState, GoalLoader, Header, Loading, Screen, StatusChip, T } from '@/components';
import { LocationPicker } from '@/components/LocationPicker';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAdminAction, useAdminCoverage, useAdminMetrics, useAdminQueue, useMyProfile } from '@/lib/queries';

/** auth.users stores phones without '+'; pitches with it. */
const e164 = (p: string) => (p.startsWith('+') ? p : `+${p}`);
const call = (p: string) => Linking.openURL(`tel:${e164(p)}`);
const openMap = (lat: number, lng: number, name: string) => Linking.openURL(Platform.OS === 'ios'
  ? `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(name)}`
  : `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(name)})`);

/** One tappable call button per number, so admins can verify by phone before approving. */
function CallButtons({ numbers }: { numbers: [label: string, phone: string | null][] }) {
  const shown = numbers.filter((n): n is [string, string] => !!n[1]);
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
      {shown.map(([label, phone]) => (
        <Button key={label} small variant="secondary" icon="phone" label={`${label} · ${e164(phone)}`}
          accessibilityLabel={tr.admin.callA11y(label, e164(phone))} onPress={() => call(phone)} style={{ flexGrow: 1 }} />
      ))}
    </View>
  );
}

const REASON_INDEX = { closed: 0, wrong_location: 1, wrong_phone: 2, not_a_pitch: 3, duplicate: 4, other: 5 } as const;
// Index-aligned with tr.report.reasons (same order as the report sheet).
const USER_REASON_INDEX = { no_show: 0, fake_match_fraud: 1, asked_money_iban: 2, abusive: 3, other: 4 } as const;

/** Asks first: for decisions that are hard to undo (a ban cancels the user's matches). */
const confirm = (title: string, body: string, cta: string, go: () => void) =>
  Alert.alert(title, body, [{ text: tr.common.cancel, style: 'cancel' }, { text: cta, style: 'destructive', onPress: go }]);

const loader = (
  <View accessible accessibilityRole="progressbar" accessibilityLabel={tr.common.loading} style={{ alignItems: 'center', paddingVertical: space.lg }}>
    <GoalLoader size={0.6} />
  </View>
);

export default function Admin() {
  const router = useRouter();
  const { data: profile, isError: profileError, refetch: refetchProfile } = useMyProfile();
  const { data: queue, isError: queueError, refetch: refetchQueue } = useAdminQueue();
  const { data: coverage, isError: coverageError, refetch: refetchCoverage } = useAdminCoverage();
  const [tab, setTab] = useState(0);
  const { data: metrics, isError: metricsError, refetch: refetchMetrics } = useAdminMetrics(tab === 5);
  const act = useAdminAction();
  if (!profile) return <Loading error={profileError} onRetry={refetchProfile} />;
  if (!profile.isAdmin) return <ErrorState full />;

  const claims = queue?.claims ?? [];
  const pitches = queue?.pitches ?? [];
  const reports = queue?.reports ?? [];
  const userReports = queue?.userReports ?? [];
  const accounts = queue?.accounts ?? [];
  const busy = act.isPending;
  // Someone else may have decided first (not_pending): the queue reloads so the card goes away.
  const run = (a: Parameters<typeof act.mutate>[0]) => act.mutate(a, { onError: () => refetchQueue() });
  const actError = act.error ? tr.admin.errors[act.error.message] ?? tr.admin.failed : null;
  const row = { flexDirection: 'row', gap: space.sm } as const;
  // The queue tabs are empty when it failed to load: say so instead of "nothing to review".
  const empty = !queue ? (queueError ? <ErrorState onRetry={refetchQueue} /> : loader) : <T v="muted">{tr.admin.empty}</T>;

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.admin.title} />
      <View style={row}>
        <Button small icon="trophy" label={tr.cup.admin.create} onPress={() => router.push('/admin/tournament')} style={{ flex: 1 }} />
        <Button small variant="secondary" label={tr.cup.listTitle} onPress={() => router.push('/tournaments')} style={{ flex: 1 }} />
      </View>
      {/* Six tabs don't fit a segmented control: wrapping chips keep the counts readable. */}
      <ChipRow wrap>
        {[tr.admin.claims(claims.length), tr.admin.pitches(pitches.length), tr.admin.reports(reports.length + userReports.length), tr.admin.accounts(accounts.length), tr.admin.coverage, tr.admin.metrics]
          .map((label, i) => <Chip key={label} label={label} selected={tab === i} onPress={() => setTab(i)} />)}
      </ChipRow>
      {actError ? <T v="smallBold" color={colors.danger}>{actError}</T> : null}

      {tab === 0 ? (claims.length === 0 ? empty : claims.map((c) => (
        <Card key={`${c.pitchId}-${c.userId}`} style={{ gap: 6 }}>
          <T v="bodyBold">{c.pitchName} · {c.city}</T>
          <T v="small">{tr.admin.claimBy(c.user)}</T>
          {c.escalated ? <StatusChip tone="accent" icon={null} label={tr.admin.escalated} /> : c.atSahip ? <StatusChip tone="muted" icon={null} label={tr.admin.atSahip} /> : null}
          {c.note ? <T v="small">“{c.note}”</T> : null}
          <ClaimPrepared pitchId={c.pitchId} userId={c.userId} />
          <CallButtons numbers={[[tr.admin.callClaimant, c.userPhone], [tr.admin.callPitch, c.pitchPhone]]} />
          <View style={row}>
            <Button small label={tr.admin.approve} disabled={busy} onPress={() => run({ kind: 'claim', pitchId: c.pitchId, userId: c.userId, approve: true })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.reject} disabled={busy} onPress={() => run({ kind: 'claim', pitchId: c.pitchId, userId: c.userId, approve: false })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))) : null}

      {tab === 1 ? (pitches.length === 0 ? empty : pitches.map((p) => (
        <Card key={p.id} style={{ gap: 6 }}>
          <T v="bodyBold">{p.name}</T>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {p.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : null}
            <StatusChip tone="light" icon={null} label={p.indoor ? tr.explore.indoor : tr.explore.outdoor} />
            {p.phoneVerified ? <StatusChip label={tr.admin.phoneVerifiedNote} /> : null}
          </View>
          <T v="small">{[p.district, p.city].filter(Boolean).join(' · ')}</T>
          {p.address ? <T v="small">{p.address}</T> : null}
          <LocationPicker readOnly height={140} value={{ lat: p.lat, lng: p.lng }} label={tr.admin.pinA11y(p.name)} />
          <Button small variant="secondary" icon="map" label={tr.admin.openMap} onPress={() => openMap(p.lat, p.lng, p.name)} />
          {p.by ? <T v="small">{tr.admin.addedBy(p.by)}</T> : null}
          <CallButtons numbers={[[tr.admin.callPitch, p.phone], [tr.admin.callAdder, p.byPhone]]} />
          {p.nearby > 0 ? <T v="smallBold" color={colors.accent}>{tr.admin.nearby(p.nearby)}</T> : null}
          <View style={row}>
            <Button small label={tr.admin.approve} disabled={busy} onPress={() => run({ kind: 'pitch', pitchId: p.id, approve: true })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.reject} disabled={busy} onPress={() => run({ kind: 'pitch', pitchId: p.id, approve: false })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))) : null}

      {tab === 2 && reports.length + userReports.length === 0 ? empty : null}
      {tab === 2 && userReports.length > 0 ? <T v="title">{tr.admin.userReportsTitle}</T> : null}
      {tab === 2 ? userReports.map((r) => (
        <Card key={r.id} style={{ gap: 6 }}>
          <T v="bodyBold">{tr.admin.userReport(r.reporter, r.reported)}</T>
          <T v="small">{tr.report.reasons[USER_REASON_INDEX[r.reason]]}{r.count > 1 ? ` · ${tr.admin.reportCount(r.count)}` : ''}</T>
          {r.details ? <T v="small">“{r.details}”</T> : null}
          <CallButtons numbers={[[tr.admin.callReported, r.reportedPhone]]} />
          <View style={row}>
            <Button small label={tr.admin.confirmReport} disabled={busy} onPress={() => run({ kind: 'userReport', reportId: r.id, action: 'actioned' })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.dismiss} disabled={busy} onPress={() => run({ kind: 'userReport', reportId: r.id, action: 'dismissed' })} style={{ flex: 1 }} />
          </View>
        </Card>
      )) : null}
      {tab === 2 && reports.length > 0 && userReports.length > 0 ? <T v="title">{tr.admin.pitchReportsTitle}</T> : null}
      {tab === 2 ? (reports.length === 0 ? null : reports.map((r) => (
        <Card key={r.id} style={{ gap: 6 }}>
          <T v="bodyBold">{r.pitchName} · {r.city}</T>
          <T v="small">{tr.reportPitch.reasons[REASON_INDEX[r.reason]]}{r.count > 1 ? ` · ${tr.admin.reportCount(r.count)}` : ''}</T>
          {r.details ? <T v="small">“{r.details}”</T> : null}
          <View style={row}>
            <Button small label={tr.admin.hidePitch} disabled={busy} onPress={() => confirm(tr.admin.hideTitle, tr.admin.hideBody, tr.admin.hidePitch, () => run({ kind: 'report', reportId: r.id, action: 'hide_pitch' }))} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.fixed} disabled={busy} onPress={() => run({ kind: 'report', reportId: r.id, action: 'resolved' })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.dismiss} disabled={busy} onPress={() => run({ kind: 'report', reportId: r.id, action: 'dismissed' })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))) : null}

      {tab === 3 ? (accounts.length === 0 ? empty : accounts.map((a) => (
        <Card key={a.userId} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <T v="bodyBold" style={{ flex: 1 }}>{a.name}</T>
            <StatusChip tone="muted" icon={null} label={a.banned ? tr.admin.banned : tr.admin.onHold} />
          </View>
          <T v="smallBold" color={colors.accent}>{tr.admin.score(a.score)}</T>
          {a.reasons.map((r) => <T key={r.rule} v="small">• {tr.admin.riskRules[r.rule] ?? r.rule} (+{r.points})</T>)}
          <CallButtons numbers={[[tr.admin.callUser, a.phone]]} />
          <View style={row}>
            <Button small label={tr.admin.clearAccount} disabled={busy} onPress={() => run({ kind: 'account', userId: a.userId, action: 'clear' })} style={{ flex: 1 }} />
            {a.banned ? null : <Button small variant="secondary" label={tr.admin.banAccount} disabled={busy} onPress={() => confirm(tr.admin.banTitle(a.name), tr.admin.banBody, tr.admin.banAccount, () => run({ kind: 'account', userId: a.userId, action: 'ban' }))} style={{ flex: 1 }} />}
          </View>
        </Card>
      ))) : null}

      {tab === 4 && !coverage ? (coverageError ? <ErrorState onRetry={refetchCoverage} /> : loader) : null}
      {tab === 4 && coverage ? (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', paddingVertical: 6 }}>
            {tr.admin.coverageHead.map((h, i) => <T key={h} v="label" style={{ flex: i === 0 ? 2 : 1, textAlign: i === 0 ? 'left' : 'right' }}>{h}</T>)}
          </View>
          {coverage.map((c) => (
            <View key={c.city} accessibilityLabel={tr.admin.coverageA11y(c)} style={{ flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              {[c.city, c.pitches, c.verified, c.withPhone, c.rated, c.owned, c.matches].map((v, i) => (
                <T key={i} v={i === 0 ? 'bodySemi' : 'small'} style={{ flex: i === 0 ? 2 : 1, textAlign: i === 0 ? 'left' : 'right' }}>{String(v)}</T>
              ))}
            </View>
          ))}
        </View>
      ) : null}
      {tab === 5 && !metrics ? (metricsError ? <ErrorState onRetry={refetchMetrics} /> : loader) : null}
      {tab === 5 && metrics ? (
        <View style={{ gap: space.sm }}>
          <T v="small">{tr.admin.metricsIntro(metrics.days, metrics.matchesEnded)}</T>
          {([
            [tr.admin.metricConfirm, tr.admin.pct(metrics.confirmation), tr.admin.metricConfirmGoal],
            [tr.admin.metricRepeat, tr.admin.pct(metrics.repeat14), tr.admin.metricRepeatGoal],
            [tr.admin.metricNoShow, tr.admin.pct(metrics.noShow), tr.admin.metricNoShowGoal],
            [tr.admin.metricTimeouts, String(metrics.bookingTimeouts), tr.admin.metricTimeoutsNote],
          ] as const).map(([label, value, note]) => (
            <Card key={label} accessibilityLabel={`${label}: ${value}, ${note}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodySemi">{label}</T>
                <T v="small">{note}</T>
              </View>
              <T v="priceLg">{value}</T>
            </Card>
          ))}
          {metrics.sources.length ? <T v="label" style={{ paddingTop: space.sm }}>{tr.admin.sourcesTitle}</T> : null}
          {metrics.sources.map((r) => (
            <View key={r.source} style={{ flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              <T v="bodySemi" style={{ flex: 1 }}>{r.source === 'none' ? tr.admin.sourceNone : tr.auth.heardFrom[r.source] ?? r.source}</T>
              <T v="small">{String(r.signups)}</T>
            </View>
          ))}
          <View style={{ flexDirection: 'row', paddingVertical: 6 }}>
            {tr.admin.weeksHead.map((h, i) => <T key={h} v="label" style={{ flex: 1, textAlign: i === 0 ? 'left' : 'right' }}>{h}</T>)}
          </View>
          {metrics.weeks.map((w) => (
            <View key={w.week} style={{ flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              {[w.week, w.signups, w.matches, w.checkins].map((v, i) => (
                <T key={i} v={i === 0 ? 'bodySemi' : 'small'} style={{ flex: 1, textAlign: i === 0 ? 'left' : 'right' }}>{String(v)}</T>
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
