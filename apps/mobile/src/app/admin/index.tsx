import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Header, Screen, Segmented, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAdminAction, useAdminCoverage, useAdminQueue, useMyProfile } from '@/lib/queries';

const REASON_INDEX = { closed: 0, wrong_location: 1, wrong_phone: 2, not_a_pitch: 3, duplicate: 4, other: 5 } as const;

export default function Admin() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const { data: queue } = useAdminQueue();
  const { data: coverage = [] } = useAdminCoverage();
  const act = useAdminAction();
  const [tab, setTab] = useState(0);
  if (!profile?.isAdmin) return null;

  const claims = queue?.claims ?? [];
  const pitches = queue?.pitches ?? [];
  const reports = queue?.reports ?? [];
  const busy = act.isPending;
  const row = { flexDirection: 'row', gap: space.sm } as const;

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.admin.title} />
      <Segmented items={[tr.admin.claims(claims.length), tr.admin.pitches(pitches.length), tr.admin.reports(reports.length), tr.admin.coverage]} value={tab} onChange={setTab} />
      {act.isError ? <T v="smallBold" color={colors.accent}>{tr.admin.failed}</T> : null}

      {tab === 0 ? (claims.length === 0 ? <T v="muted">{tr.admin.empty}</T> : claims.map((c) => (
        <Card key={`${c.pitchId}-${c.userId}`} style={{ gap: 6 }}>
          <T v="bodyBold">{c.pitchName} · {c.city}</T>
          <T v="small">{tr.admin.claimBy(c.user)}</T>
          {c.note ? <T v="small">“{c.note}”</T> : null}
          {c.userPhone ? <T v="smallBold" color={colors.accent} accessibilityRole="link" onPress={() => Linking.openURL(`tel:+${c.userPhone}`)}>{tr.admin.callUser(`+${c.userPhone}`)}</T> : null}
          {c.pitchPhone ? <T v="small">{tr.admin.pitchPhone(c.pitchPhone)}</T> : null}
          <View style={row}>
            <Button small label={tr.admin.approve} disabled={busy} onPress={() => act.mutate({ kind: 'claim', pitchId: c.pitchId, userId: c.userId, approve: true })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.reject} disabled={busy} onPress={() => act.mutate({ kind: 'claim', pitchId: c.pitchId, userId: c.userId, approve: false })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))) : null}

      {tab === 1 ? (pitches.length === 0 ? <T v="muted">{tr.admin.empty}</T> : pitches.map((p) => (
        <Card key={p.id} style={{ gap: 6 }}>
          <T v="bodyBold">{p.name}</T>
          <T v="small">{[p.district, p.city, p.phone].filter(Boolean).join(' · ')}</T>
          {p.by ? <T v="small">{tr.admin.addedBy(p.by)}</T> : null}
          {p.nearby > 0 ? <T v="smallBold" color={colors.accent}>{tr.admin.nearby(p.nearby)}</T> : null}
          <View style={row}>
            <Button small label={tr.admin.approve} disabled={busy} onPress={() => act.mutate({ kind: 'pitch', pitchId: p.id, approve: true })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.reject} disabled={busy} onPress={() => act.mutate({ kind: 'pitch', pitchId: p.id, approve: false })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))) : null}

      {tab === 2 ? (reports.length === 0 ? <T v="muted">{tr.admin.empty}</T> : reports.map((r) => (
        <Card key={r.id} style={{ gap: 6 }}>
          <T v="bodyBold">{r.pitchName} · {r.city}</T>
          <T v="small">{tr.reportPitch.reasons[REASON_INDEX[r.reason]]}{r.count > 1 ? ` · ${tr.admin.reportCount(r.count)}` : ''}</T>
          {r.details ? <T v="small">“{r.details}”</T> : null}
          <View style={row}>
            <Button small label={tr.admin.hidePitch} disabled={busy} onPress={() => act.mutate({ kind: 'report', reportId: r.id, action: 'hide_pitch' })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.fixed} disabled={busy} onPress={() => act.mutate({ kind: 'report', reportId: r.id, action: 'resolved' })} style={{ flex: 1 }} />
            <Button small variant="secondary" label={tr.admin.dismiss} disabled={busy} onPress={() => act.mutate({ kind: 'report', reportId: r.id, action: 'dismissed' })} style={{ flex: 1 }} />
          </View>
        </Card>
      ))) : null}

      {tab === 3 ? (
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
    </Screen>
  );
}
