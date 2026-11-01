import { useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TacticsBackdrop, ErrorState, Header, Icon, Loading, T } from '@/components';
import { colors, fonts, radii, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTime } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useAuthState } from '@/lib/auth';
import { uploadChatPhoto, useChatPhotoUrls, useMatch, useMatchMessages, usePublicNames, useSendMessage, type ChatMessage } from '@/lib/queries';

/** Match chat: everyone holding a seat plus the organizer (send_match_message / RLS decide). */
export default function MatchChat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const { data: messages = [], isPending: loadingMessages, isError: messagesFailed, refetch: refetchMessages } = useMatchMessages(id);
  const { data: names } = usePublicNames(messages.map((msg) => msg.userId));
  const send = useSendMessage();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const { data: photoUrls } = useChatPhotoUrls(messages.flatMap((msg) => (msg.imagePath ? [msg.imagePath] : [])));

  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const body = text.trim();
  const newestFirst = [...messages].reverse();

  const submit = () => {
    if (!body) return;
    setError(null);
    send.mutate({ matchId: m.id, body }, {
      onSuccess: () => setText(''),
      onError: (e: Error) => setError(errorText(e)),
    });
  };

  const errorText = (e: Error) => tr.chat.errors[e.message as keyof typeof tr.chat.errors] ?? tr.chat.errors.generic;
  // A photo goes out with whatever is typed as its caption.
  const sendPhoto = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = picked.canceled ? undefined : picked.assets[0];
    if (!asset) return;
    setError(null);
    setUploading(true);
    try {
      const imagePath = await uploadChatPhoto(m.id, asset.uri, asset.width, asset.height);
      await send.mutateAsync({ matchId: m.id, body, imagePath });
      setText('');
    } catch (e) {
      setError(errorText(e as Error));
    } finally {
      setUploading(false);
    }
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
          {item.imagePath ? (
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={tr.chat.photoOpen} onPress={() => setViewing(item.imagePath)}>
              <Image source={photoUrls?.get(item.imagePath)} style={styles.photo} contentFit="cover" transition={150} accessibilityLabel={tr.chat.photo} />
            </Pressable>
          ) : null}
          {item.body ? <T v="body" color={mine ? colors.onAccent : colors.text}>{item.body}</T> : null}
          <T v="small" color={mine ? colors.onAccent : colors.textMuted} style={{ fontSize: 11, alignSelf: 'flex-end' }}>{formatTime(item.createdAt)}</T>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={StyleSheet.absoluteFill}><TacticsBackdrop /></View>
      {/* The bar's home-indicator padding slides under the keyboard instead of leaving a gap above it.
          Padding on Android too: edge-to-edge windows no longer resize for the keyboard. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={-insets.bottom}>
        <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: sizes.screenPad, gap: 2 }}>
          <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.chat.title} />
          <T v="small" style={{ marginLeft: sizes.touch + space.md }}>{m.pitch.name} · {formatDayTime(m.startsAt)}</T>
        </View>
        {/* Empty state outside the list: an inverted list flips its content differently per platform. */}
        {newestFirst.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'flex-end', padding: sizes.screenPad }}>
            {/* Not "no messages yet" while they're still loading or failed to load. */}
            {loadingMessages ? <ActivityIndicator color={colors.accent} accessibilityLabel={tr.common.loading} />
              : messagesFailed ? <ErrorState onRetry={refetchMessages} />
              : <T v="muted" style={{ textAlign: 'center' }}>{tr.chat.empty}</T>}
          </View>
        ) : (
          <FlatList
            inverted
            data={newestFirst}
            keyExtractor={(msg) => msg.id}
            renderItem={bubble}
            contentContainerStyle={{ padding: sizes.screenPad, gap: space.xs, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
          />
        )}
        {error ? <T v="smallBold" color={colors.danger} style={{ paddingHorizontal: sizes.screenPad }}>{error}</T> : null}
        {/* A cancelled match's chat is read-only (send_match_message refuses it). */}
        {m.status === 'cancelled' ? (
          <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
            <T v="muted" style={{ flex: 1, textAlign: 'center', paddingVertical: space.sm }}>{tr.chat.errors.match_cancelled}</T>
          </View>
        ) : (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr.chat.addPhoto} accessibilityState={{ disabled: uploading, busy: uploading }}
            disabled={uploading} onPress={sendPhoto} style={styles.attach}>
            {uploading ? <ActivityIndicator color={colors.accent} /> : <Icon name="image" size={22} color={colors.text} />}
          </Pressable>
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
        )}
      </KeyboardAvoidingView>
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.chat.photoClose} onPress={() => setViewing(null)} style={styles.viewer}>
          <Image source={viewing ? photoUrls?.get(viewing) : undefined} style={StyleSheet.absoluteFill} contentFit="contain" />
        </Pressable>
      </Modal>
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
  photo: { width: 220, height: 220, borderRadius: radii.md, backgroundColor: colors.surface2 },
  attach: { width: sizes.touch, height: sizes.touch, alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: colors.bg },
  send: { width: sizes.touch, height: sizes.touch, borderRadius: sizes.touch / 2, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
}));
