import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { AngledBox, Button, Card, Header, Icon, IconButton, Screen, SearchInput, StepIndicator, StickyBottomBar, T } from '@/components';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { upperTR } from '@/lib/format';
import { CITIES, foldTR, provinceFrom } from '@/lib/cities';
import { signOut } from '@/lib/auth';
import { useAppFlag } from '@/lib/queries';

/**
 * Sign-up step 2 (10m): the city, from location or from the list. Location is asked here, once, so
 * the rest of the app has it; a refusal (or a place we can't map to a province) opens the list.
 */
export default function CityStep() {
  const router = useRouter();
  const { marketing } = useLocalSearchParams<{ marketing?: string }>();
  const [found, setFound] = useState<string>();
  const [list, setList] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');

  // app_config.signup_owner_role off: no role choice, everyone signs up as a player.
  const ownerRole = useAppFlag('signup_owner_role', true);
  const next = (city: string) => router.push({ pathname: ownerRole ? '/role' : '/profile-setup', params: { city, marketing: marketing ?? '0' } });

  const useLocation = async () => {
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setNote(tr.auth.cityDenied); setList(true); return; }
      const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      const city = place && provinceFrom(place.region, place.subregion, place.city);
      if (city) setFound(city);
      else { setNote(tr.auth.cityNotFound); setList(true); }
    } catch {
      setNote(tr.auth.cityNotFound);
      setList(true);
    } finally {
      setBusy(false);
    }
  };

  if (list) {
    const shown = CITIES.filter((c) => foldTR(c).includes(foldTR(q)));
    return (
      <Screen pad={sizes.authPad} style={{ gap: space.md }}>
        {/* Header's own back leaves for Explore when the stack is empty (it is, right after the OTP);
            this back only closes the list, so it sits in the title slot. */}
        <Header backLabel={tr.common.back} right={<StepIndicator step={2} total={4} />}
          title={<IconButton icon="back" label={tr.common.back} onPress={() => setList(false)} />} />
        <T v="h1">{tr.auth.cityPickTitle}</T>
        <T v="muted">{note ?? tr.auth.cityPickIntro}</T>
        <SearchInput label={tr.auth.citySearch} placeholder={tr.auth.citySearch} value={q} onChangeText={setQ}
          left={<Icon name="search" size={18} color={colors.textMuted} />} />
        <T v="kicker">{tr.auth.cityAll}</T>
        <View>
          {shown.length === 0 ? <T v="muted">{tr.auth.cityNoMatch}</T> : null}
          {shown.map((c) => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={c} onPress={() => next(c)} style={styles.row}>
              <T v="bodySemi" style={{ fontSize: 16 }}>{c}</T>
            </Pressable>
          ))}
        </View>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={150} style={{ gap: 14 }}>
        {/* Step 1 was the phone: back signs this half-made account out to enter another number. Header's own
            back can't do it: with nothing underneath (always, right after the OTP) it goes to the start route. */}
        <Header backLabel={tr.common.back} right={<StepIndicator step={2} total={4} />}
          title={<IconButton icon="back" label={tr.auth.changeNumber} onPress={() => signOut().finally(() => router.replace('/phone'))} />} />
        <T v="h1">{tr.auth.cityTitle}</T>
        <T v="muted">{tr.auth.cityIntro}</T>
        <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <AngledBox cut="icon" fill={colors.surface2} style={{ width: 72, height: 66, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="pin" size={32} color={colors.accent} />
          </AngledBox>
          <T v="condensed" style={{ fontSize: 22, lineHeight: 28 }}>{upperTR(tr.auth.cityLocTitle)}</T>
          <T v="muted" style={{ fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{tr.auth.cityLocBody}</T>
        </Card>
        {found ? (
          <Card highlight style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Icon name="check" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <T v="bodyBold">{tr.auth.cityFound(found)}</T>
              <T v="small">{tr.auth.cityFoundNote}</T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.cityChange} hitSlop={12} onPress={() => setList(true)}>
              <T v="bodyBold" color={colors.accent}>{tr.auth.cityChange}</T>
            </Pressable>
          </Card>
        ) : null}
      </Screen>
      <StickyBottomBar>
        {found ? <Button label={tr.common.continue} onPress={() => next(found)} />
          : <Button label={tr.auth.cityUseLocation} icon="pin" loading={busy} onPress={useLocation} />}
        {found ? null : <Button variant="ghost" small label={tr.auth.cityPickSelf} onPress={() => setList(true)} />}
      </StickyBottomBar>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.divider },
}));
