import { useState } from 'react';
import { View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { GAMER_ACCOUNTS, GAMES, type Game, type GamerAccount } from '@/lib/profileOptions';
import { AngledBox } from './Angled';
import { Card } from './Card';
import { StatusChip } from './Chip';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { T } from './T';

/** "Oyunda" (0049): the games a player plays and their account names, each one copyable. `onEdit` = my own card. */
export function OyundaCard({ games, tags, onEdit }: { games: Game[]; tags: Partial<Record<GamerAccount, string>>; onEdit?: () => void }) {
  const [copied, setCopied] = useState<GamerAccount | null>(null);
  const accounts = (Object.keys(GAMER_ACCOUNTS) as GamerAccount[]).filter((k) => tags[k]);
  if (games.length === 0 && accounts.length === 0) return null;
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <AngledBox cut="icon" fill={colors.surface2} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gamepad" size={20} color={colors.gold} />
        </AngledBox>
        <T v="kicker" color={colors.gold} style={{ flex: 1 }}>{tr.oyunda.title}</T>
        {onEdit ? (
          <T v="smallBold" color={colors.accent} style={{ textDecorationLine: 'underline', paddingVertical: space.sm }}
            accessibilityRole="button" accessibilityLabel={tr.oyunda.editA11y} onPress={onEdit}>{tr.oyunda.edit}</T>
        ) : null}
      </View>
      {games.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {games.map((g) => <StatusChip key={g} label={GAMES[g]} tone="light" icon={null} />)}
        </View>
      ) : null}
      {accounts.map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <T v="bodyBold" style={{ flex: 1 }} numberOfLines={1} selectable>
            <T v="small" color={colors.textMuted}>{`${GAMER_ACCOUNTS[k]} · `}</T>{tags[k]}
          </T>
          {copied === k ? <T v="small" color={colors.success}>{tr.oyunda.copied}</T> : null}
          <IconButton icon={copied === k ? 'check' : 'copy'} label={tr.oyunda.copyA11y(GAMER_ACCOUNTS[k])}
            onPress={async () => { await Clipboard.setStringAsync(tags[k] ?? ''); setCopied(k); }} />
        </View>
      ))}
    </Card>
  );
}
