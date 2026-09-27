import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Header, Icon, Screen, Switch, T, type IconName } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { supabase } from '@/lib/supabase';

function Row({ icon, label, value, valueColor, href, onPress, danger, last }: { icon: IconName; label: string; value?: string; valueColor?: string; href?: Href; onPress?: () => void; danger?: boolean; last?: boolean }) {
  const router = useRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => (onPress ? onPress() : href && router.push(href))} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 50, paddingHorizontal: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.divider }}>
      <Icon name={icon} size={19} color={colors.textMuted} />
      <T v="bodySemi" color={danger ? colors.accent : colors.text} style={{ flex: 1 }}>{label}</T>
      {value ? <T v="small" color={valueColor ?? colors.textMuted} style={{ fontSize: 14 }}>{value}</T> : null}
      <Icon name="chevron" size={16} color={colors.textMuted} />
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

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace('/welcome');
  };

  // App Store requires in-app deletion (SPEC §3). The RPC anonymises rather than erases,
  // because payment rows have to survive for accounting.
  const confirmDelete = () =>
    Alert.alert(tr.settings.deleteTitle, tr.settings.deleteBody, [
      { text: tr.common.cancel, style: 'cancel' },
      {
        text: tr.settings.deleteConfirm,
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.rpc('delete_account');
          if (error) { Alert.alert(tr.settings.deleteFailed); return; }
          await supabase.auth.signOut();
          router.replace('/welcome');
        },
      },
    ]);
  const [rem, setRem] = useState(true);
  const [near, setNear] = useState(true);
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.settings.title} />
      <Group title={tr.settings.account}>
        <Row icon="user" label={tr.settings.editProfile} href="/profile-setup" />
        <Row icon="phone" label={tr.settings.phone} value="+90 532 ••• •• 47" />
        <Row icon="shield" label={tr.settings.verification} value={tr.settings.verified} valueColor={colors.success} last />
      </Group>
      <Group title={tr.settings.payments}>
        <Row icon="card" label={tr.settings.cards} value="•••• 2081" />
        <Row icon="doc" label={tr.settings.history} href="/settings/payments" last />
      </Group>
      <View style={{ gap: 6 }}>
        <T v="label">{tr.settings.notifications}</T>
        <View style={{ paddingHorizontal: 14, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <Switch label={tr.settings.reminders} value={rem} onValueChange={setRem} />
          <Switch label={tr.settings.nearby} value={near} onValueChange={setNear} />
        </View>
      </View>
      <Group title={tr.settings.legal}>
        <Row icon="doc" label={tr.settings.kvkk} />
        <Row icon="lock" label={tr.settings.consent} />
        <Row icon="flag" label={tr.settings.blocked} last />
      </Group>
      <Group>
        <Row icon="logout" label={tr.settings.logout} onPress={signOut} />
        <Row icon="trash" label={tr.settings.delete} onPress={confirmDelete} danger last />
      </Group>
      <T v="small" style={{ textAlign: 'center' }}>{tr.settings.version}</T>
    </Screen>
  );
}
