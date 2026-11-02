import { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { Button, Header, Loading, LogoMark, NightBackdrop, PlayerCard, Screen, StickyBottomBar, T } from '@/components';
import { colors, fonts, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAuthState } from '@/lib/auth';
import { inTR, initials, publicName } from '@/lib/format';
import { useMyProfile, usePlayerCard } from '@/lib/queries';
import { avatarUrl } from '@/lib/supabase';

/**
 * "Kartını paylaş" (from Kartım): the card on a 9:16 Story canvas, saved as a 1080×1920 JPEG and handed
 * to the system share sheet (Instagram → Hikâye, WhatsApp, …). Nothing is uploaded by us.
 */
export default function ShareCard() {
  const router = useRouter();
  const auth = useAuthState();
  const { data: profile, isError, refetch } = useMyProfile();
  const { data: card } = usePlayerCard(auth.status === 'ready' ? auth.session.user.id : undefined);
  const { width, height } = useWindowDimensions();
  const story = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!profile || !card) return <Loading error={isError} onRetry={refetch} />;
  // As big as fits between the header and the share button.
  const w = Math.min(width - 2 * sizes.screenPad, (height - 260) * 9 / 16);

  const share = async () => {
    setError(null);
    setBusy(true);
    try {
      const uri = await captureRef(story, { format: 'jpg', quality: 0.9, width: 1080, height: 1920 });
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: tr.card.share });
    } catch {
      setError(tr.card.shareFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen backdrop="lines" bottomSpace={120} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} title={<T v="condensed" style={{ fontSize: 18 }}>{tr.card.shareTitle}</T>} />
        {/* The Story itself: everything inside this view ends up in the image. */}
        <View ref={story} collapsable={false} style={{ alignSelf: 'center', width: w, height: w * 16 / 9, overflow: 'hidden', alignItems: 'center', justifyContent: 'space-between', paddingVertical: w * 0.1 }}>
          <NightBackdrop />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: w * 0.03 }}>
            <LogoMark size={w * 0.09} />
            <T style={{ fontFamily: fonts.display, fontSize: w * 0.075, lineHeight: w * 0.09, letterSpacing: 2, color: colors.text }}>{tr.brand.name}</T>
          </View>
          <PlayerCard card={card} name={publicName(profile.firstName, profile.lastName)} initials={initials(profile.firstName, profile.lastName)}
            photoUri={profile.photoPath ? avatarUrl(profile.photoPath) : null} avatar={profile.avatar} width={w * 0.72} />
          <View style={{ alignItems: 'center', gap: w * 0.02, paddingHorizontal: w * 0.08 }}>
            <T v="condensed" style={{ fontSize: w * 0.075, lineHeight: w * 0.085, textAlign: 'center' }}>{tr.card.storyLine(inTR(profile.city))}</T>
            <T v="kicker" color={colors.gold} style={{ fontSize: w * 0.045, letterSpacing: 2, textAlign: 'center' }}>{tr.card.storyCta}</T>
          </View>
        </View>
        <T v="small" style={{ textAlign: 'center' }}>{tr.card.shareBody}</T>
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button variant="gold" icon="share" label={tr.card.shareCta} loading={busy} onPress={share} />
      </StickyBottomBar>
    </View>
  );
}
