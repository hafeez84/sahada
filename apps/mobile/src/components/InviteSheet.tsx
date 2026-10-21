import { useState } from 'react';
import { Linking, Platform, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { tr } from '@/i18n/tr';
import { formatLongDateTime } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import type { Match } from '@/lib/types';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { Sheet } from './Sheet';
import { T } from './T';

/** "Davet et": sends the match link from the user's own phone (WhatsApp, SMS, copy, share sheet), so it costs nothing and needs no İYS. */
export function InviteSheet({ match, onClose }: { match: Match; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const url = `https://sahada.app/m/${match.shareCode}`;
  const message = tr.invite.message(match.pitch.name, formatLongDateTime(match.startsAt), url, match.capacity - confirmedCount(match));
  // The share sheet is the fallback when WhatsApp or Messages can't be opened (e.g. a simulator).
  const open = (link: string) => Linking.openURL(link).catch(() => Share.share({ message }));
  return (
    <Sheet onClose={onClose} label={tr.common.close} top={300}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="titleLg">{tr.invite.title}</T>
        <IconButton icon="x" label={tr.common.close} onPress={onClose} />
      </View>
      <T v="small">{tr.invite.note}</T>
      <Button icon="chat" label={tr.invite.whatsapp} onPress={() => open(`https://wa.me/?text=${encodeURIComponent(message)}`)} />
      <Button variant="secondary" icon="send" label={tr.invite.sms} onPress={() => open(`sms:${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(message)}`)} />
      <Button variant="secondary" icon={copied ? 'check' : 'copy'} label={copied ? tr.create.copied : tr.create.copyA11y}
        onPress={async () => { await Clipboard.setStringAsync(url); setCopied(true); }} />
      <Button variant="secondary" icon="share" label={tr.invite.more} onPress={() => Share.share({ message })} />
    </Sheet>
  );
}
