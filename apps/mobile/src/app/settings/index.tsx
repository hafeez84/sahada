import { Alert, Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Header, Icon, Screen, Segmented, Switch, T, type IconName } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { supabase } from '@/lib/supabase';
import { signOut as endSession, useAuthState } from '@/lib/auth';
import { useMyProfile, useSetPushPrefs } from '@/lib/queries';
import { maskPhone } from '@/lib/format';
import { setThemePref, themePref, THEME_PREFS } from '@/lib/theme';

function Row({ icon, label, value, valueColor, href, onPress, danger, last }: { icon: IconName; label: string; value?: string; valueColor?: string; href?: Href; onPress?: () => void; danger?: boolean; last?: boolean }) {
  const router = useRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} onPress={() => (onPress ? onPress() : href && router.push(href))} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 50, paddingHorizontal: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.divider }}>
      <Icon name={icon} size={19} color={colors.textMuted} />
      <T v="bodySemi" color={danger ? colors.danger : colors.text} style={{ flex: 1 }}>{label}</T>
      {value ? <T v="small" color={valueColor ?? colors.textMuted} style={{ fontSize: 14 }}>{value}</T> : null}
      {href || onPress ? <Icon name="chevron" size={16} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {title ? <T v="label">{title}</T> : null}
      <View style={{ borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

export default function Settings() {
  const router = useRouter();
  const auth = useAuthState();
  const { data: profile } = useMyProfile();
  const phone = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.phone : undefined;

  // Signed out, no old screen stays underneath the welcome screen.
  const toWelcome = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/welcome');
  };
  // One tap is enough: a second while the first is on the network would run it twice.
  const [leaving, setLeaving] = useState(false);
  const signOut = async () => {
    if (leaving) return;
    setLeaving(true);
    await endSession();
    toWelcome();
  };
  // A pitch admin without a player card (10m) sees only what applies to them.
  const player = profile?.isPlayer !== false;

  // App Store requires in-app deletion (SPEC §3). The RPC anonymises rather than erases,
  // because payment rows have to survive for accounting.
  const confirmDelete = () =>
    Alert.alert(tr.settings.deleteTitle, tr.settings.deleteBody, [
      { text: tr.common.cancel, style: 'cancel' },
      {
        text: tr.settings.deleteConfirm,
        style: 'destructive',
        onPress: async () => {
          if (leaving) return;
          setLeaving(true);
          const { error } = await supabase.rpc('delete_account');
          if (error) { setLeaving(false); Alert.alert(error.message.includes('has_upcoming_matches') ? tr.settings.deleteHasMatches : tr.settings.deleteFailed); return; }
          // The auth user is gone, so a server sign-out fails; clear the stored session locally.
          await supabase.auth.signOut({ scope: 'local' });
          toWelcome();
        },
      },
    ]);
  const setPushPrefs = useSetPushPrefs();
  // The switch moves on tap; a failed save puts it back and says so.
  const pendingPrefs = setPushPrefs.isPending ? setPushPrefs.variables : undefined;
  const [theme, setTheme] = useState(themePref);
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.settings.title} />
      <Group title={tr.settings.account}>
        {player ? <Row icon="user" label={tr.settings.editProfile} href="/profile-setup?edit=1" />
          : <Row icon="user" label={tr.settings.name} value={profile ? `${profile.firstName} ${profile.lastName}` : undefined} href="/profile-setup?edit=1" />}
        {profile?.isAdmin ? <Row icon="shield" label={tr.admin.title} href="/admin" /> : null}
        <Row icon="phone" label={tr.settings.phone} value={phone ? maskPhone(phone) : undefined} last={!player} />
        {/* Receipts were reachable only from a payment's success screen. */}
        {player ? <Row icon="card" label={tr.settings.history} href="/settings/payments" /> : null}
        {player ? <Row icon="shield" label={tr.settings.verification} value={profile?.verified ? tr.settings.verified : tr.settings.notVerified} valueColor={profile?.verified ? colors.success : undefined} last /> : null}
      </Group>
      <View style={{ gap: 6 }}>
        <T v="label">{tr.settings.notifications}</T>
        <View style={{ paddingHorizontal: 14, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <Switch label={player ? tr.settings.reminders : tr.settings.ownerReminders} value={pendingPrefs?.reminders ?? profile?.pushReminders ?? true} onValueChange={(v) => setPushPrefs.mutate({ reminders: v })} />
          {player ? <Switch label={tr.settings.nearby} value={pendingPrefs?.nearby ?? profile?.pushNearby ?? true} onValueChange={(v) => setPushPrefs.mutate({ nearby: v })} /> : null}
        </View>
        {setPushPrefs.isError ? <T v="smallBold" color={colors.danger}>{tr.settings.prefsFailed}</T> : null}
      </View>
      <View style={{ gap: 6 }}>
        <T v="label">{tr.settings.appearance}</T>
        <Segmented items={tr.settings.themes} value={THEME_PREFS.indexOf(theme)} onChange={(i) => { setTheme(THEME_PREFS[i]); setThemePref(THEME_PREFS[i]); }} />
      </View>
      <Group title={tr.settings.legal}>
        <Row icon="doc" label={tr.settings.kvkk} href="/legal/kvkk" />
        <Row icon="doc" label={tr.settings.terms} href="/legal/terms" />
        <Row icon="lock" label={tr.settings.consent} href="/settings/consent" last={!player} />
        {player ? <Row icon="flag" label={tr.settings.blocked} href="/settings/blocked" last /> : null}
      </Group>
      <Group>
        <Row icon="logout" label={tr.settings.logout} onPress={signOut} />
        <Row icon="trash" label={tr.settings.delete} onPress={confirmDelete} danger last />
      </Group>
      <T v="small" style={{ textAlign: 'center' }}>{tr.settings.version}</T>
    </Screen>
  );
}
