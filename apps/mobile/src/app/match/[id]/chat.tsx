import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FieldBackdrop, Header, Icon, Loading, T } from '@/components';
import { colors, fonts, radii, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTime } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useAuthState } from '@/lib/auth';
import { useMatch, useMatchMessages, usePublicNames, useSendMessage, type ChatMessage } from '@/lib/queries';

/** Match chat: everyone holding a seat plus the organizer (send_match_message / RLS decide). */
export default function MatchChat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m } = useMatch(id, loc);
  const { data: messages = [] } = useMatchMessages(id);
  const { data: names } = usePublicNames(messages.map((msg) => msg.userId));
  const send = useSendMessage();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!m) return <Loading />;
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const body = text.trim();
  const newestFirst = [...messages].reverse();

  const submit = () => {
    if (!body) return;
    setError(null);
    send.mutate({ matchId: m.id, body }, {
      onSuccess: () => setText(''),
      onError: (e: Error) => setError(tr.chat.errors[e.message as keyof typeof tr.chat.errors] ?? tr.chat.errors.generic),
    });
  };

  const report = (msg: ChatMessage) =>
    router.push({ pathname: '/report/[userId]', params: { userId: msg.userId, matchId: m.id, quote: msg.body.slice(0, 300) } });

  const bubble = ({ item, index }: { item: ChatMessage; index: number }) => {
    const mine = item.userId === myId;
    // Newest first (inverted list): show the name only above the first of a run by the same person.
    const next = newestFirst[index + 1];
    const showName = !mine && next?.userId !== item.userId;
    return (
      <View style={[styles.row, mine && { alignItems: 'flex-end' }]}>
        {showName ? <T v="smallBold" style={{ marginLeft: space.sm }}>{names?.get(item.userId) ?? tr.chat.leftPlayer}</T> : null}
        <Pressable
          disabled={mine}
          accessibilityRole="text"
          accessibilityHint={mine ? undefined : tr.chat.reportHint}
          onLongPress={() => report(item)}
          accessibilityActions={mine ? undefined : [{ name: 'report', label: tr.report.submit }]}
          onAccessibilityAction={() => report(item)}
          style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
          <T v="body" color={mine ? colors.onAccent : colors.text}>{item.body}</T>
          <T v="small" color={mine ? colors.onAccent : colors.textMuted} style={{ fontSize: 11, alignSelf: 'flex-end' }}>{formatTime(item.createdAt)}</T>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={StyleSheet.absoluteFill}><FieldBackdrop /></View>
      {/* The bar's home-indicator padding slides under the keyboard instead of leaving a gap above it. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={-insets.bottom}>
        <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: sizes.screenPad, gap: 2 }}>
          <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.chat.title} />
          <T v="small" style={{ marginLeft: sizes.touch + space.md }}>{m.pitch.name} · {formatDayTime(m.startsAt)}</T>
        </View>
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(msg) => msg.id}
          renderItem={bubble}
          contentContainerStyle={{ padding: sizes.screenPad, gap: space.xs, flexGrow: 1 }}
          ListEmptyComponent={<T v="muted" style={{ textAlign: 'center', transform: [{ scaleY: -1 }] }}>{tr.chat.empty}</T>}
          keyboardShouldPersistTaps="handled"
        />
        {error ? <T v="smallBold" color={colors.accent} style={{ paddingHorizontal: sizes.screenPad }}>{error}</T> : null}
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <TextInput
            accessibilityLabel={tr.chat.placeholder}
            placeholder={tr.chat.placeholder}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
            style={styles.input}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={tr.chat.send} accessibilityState={{ disabled: !body || send.isPending }}
            disabled={!body || send.isPending} onPress={submit}
            style={[styles.send, (!body || send.isPending) && { opacity: 0.5 }]}>
            <Icon name="send" size={20} color={colors.onAccent} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { alignItems: 'flex-start', gap: 2 },
  bubble: { maxWidth: '80%', paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radii.lg, gap: 2 },
  mine: { backgroundColor: colors.accent, borderBottomRightRadius: radii.xs },
  theirs: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: radii.xs },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, paddingHorizontal: sizes.screenPad, paddingTop: space.sm, backgroundColor: colors.tabBar, borderTopWidth: 1, borderTopColor: colors.divider },
  input: { flex: 1, minHeight: sizes.touch, maxHeight: 120, paddingHorizontal: space.md, paddingTop: 12, paddingBottom: 12, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.body, fontSize: 15 },
  send: { width: sizes.touch, height: sizes.touch, borderRadius: sizes.touch / 2, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
}));
