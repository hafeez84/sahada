import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, FutMini, Avatar, Button, Card, Chip, ChipRow, Header, Icon, Screen, showToast, StickyBottomBar, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, initials, publicName } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { CARD_ATTRS, useCreateCrewFromMatch, useMatch, useMatchCards, useRatePitch, useRepeatMatch, useSubmitRatings } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function RateMatch() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const { data: cards } = useMatchCards(id);
  const submitRatings = useSubmitRatings();
  const repeatMatch = useRepeatMatch();
  const createCrew = useCreateCrewFromMatch();
  const [stars, setStars] = useState<Record<string, number>>({});
  const [noShow, setNoShow] = useState<Record<string, boolean>>({});
  // Optional skill ratings (1–5) per teammate; they move that player's card.
  const [skills, setSkills] = useState<Record<string, Partial<Record<string, number>>>>({});
  const [skillsOpen, setSkillsOpen] = useState<string | null>(null);
  // "Maçın oyuncusu": one vote, for someone who came (0040).
  const [mvp, setMvp] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ratePitch = useRatePitch();
  const [pitchStars, setPitchStars] = useState(0);
  const [infoOk, setInfoOk] = useState<boolean | undefined>(undefined);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const mates = m.participants.filter((p) => p.person.id !== myId);
  // An old link or notification can still open this after the rating window (48 h) closed.
  const closed = Date.now() > m.endsAt.getTime() + 48 * 3600 * 1000;
  // Say up front what submit_ratings would refuse, instead of after everything is filled in.
  const blocked = closed ? tr.rate.errors.rating_window_closed
    : Date.now() < m.endsAt.getTime() ? tr.rate.errors.not_played
    : m.participants.find((p) => p.person.id === myId)?.status !== 'checked_in' ? tr.rate.errors.not_checked_in : null;

  const done = () => { showToast(tr.rate.sentToast); router.replace('/profile'); };
  const submit = () => {
    setError(null);
    const ratings = mates
      // submit_ratings matches ratee_id against participants.user_id, not the participant row id.
      .map((p) => ({ rateeId: p.person.id, fairPlay: noShow[p.person.id] ? undefined : stars[p.person.id], showedUp: p.status === 'checked_in' && !noShow[p.person.id],
        skills: noShow[p.person.id] ? undefined : skills[p.person.id] }));
    submitRatings.mutate(
      { matchId: m.id, ratings, mvp: mvp && !noShow[mvp] ? mvp : undefined },
      {
        // The pitch rating is optional and must not block the teammate ratings that already saved.
        onSuccess: () => (pitchStars
          ? ratePitch.mutate({ matchId: m.id, overall: pitchStars, infoAccurate: infoOk }, { onSettled: done })
          : done()),
        onError: (err: Error) => setError(tr.rate.errors[err.message as keyof typeof tr.rate.errors] ?? tr.rate.errors.generic),
      },
    );
  };

  const repeat = () => {
    setError(null);
    repeatMatch.mutate(m.id, {
      onSuccess: (newId) => router.push(`/create/published?id=${newId}`),
      onError: (err: Error) => setError(tr.rate.repeatErrors[err.message as keyof typeof tr.rate.repeatErrors] ?? tr.rate.repeatErrors.generic),
    });
  };

  const saveCrew = () => {
    setError(null);
    createCrew.mutate(
      { matchId: m.id, name: tr.rate.crewName(m.pitch.name.replace(' Halı Saha', '')) },
      {
        onSuccess: () => router.push('/favorites'),
        onError: (err: Error) => setError(tr.rate.crewErrors[err.message as keyof typeof tr.rate.crewErrors] ?? tr.rate.crewErrors.generic),
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen backdrop="lines" bottomSpace={110} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} title={<T v="small" style={{ fontSize: 14 }}>{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)}</T>} />
        <T v="h1" style={{ fontSize: 34 }}>{tr.rate.title}</T>
        <T v="muted" style={{ fontSize: 14 }}>{tr.rate.intro}</T>
        <Card style={{ gap: 10 }}>
          <T v="bodyBold">{tr.rate.pitchTitle(m.pitch.name.replace(' Halı Saha', ''))}</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={tr.rate.pitchStarA11y(n)} accessibilityState={{ selected: n === pitchStars }} hitSlop={{ top: 9, bottom: 9, left: 3, right: 3 }} onPress={() => setPitchStars(n)}>
                <Icon name="star" size={26} filled color={n <= pitchStars ? colors.gold : colors.borderStrong} />
              </Pressable>
            ))}
          </View>
          <ChipRow wrap>
            <Chip label={tr.rate.infoOk} selected={infoOk === true} onPress={() => setInfoOk(infoOk === true ? undefined : true)} />
            <Chip label={tr.rate.infoWrong} selected={infoOk === false} onPress={() => setInfoOk(infoOk === false ? undefined : false)} />
          </ChipRow>
        </Card>
        {mates.map((p, idx) => {
          const pid = p.person.id;
          const name = publicName(p.person.firstName, p.person.lastName);
          const wasAbsent = p.status !== 'checked_in';
          const absent = wasAbsent || !!noShow[pid];
          return (
            <Card key={pid} style={{ paddingVertical: 10, paddingHorizontal: space.md, gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Avatar text={initials(p.person.firstName, p.person.lastName)} tone={idx} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="bodyBold">{name}</T>
                {absent ? (
                  <T v="small">{tr.rate.cantRate}</T>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 3 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable key={n} accessibilityRole="button" accessibilityLabel={tr.rate.starA11y(name, n)} accessibilityState={{ selected: n === stars[pid] }} hitSlop={{ top: 12, bottom: 12, left: 1, right: 1 }} onPress={() => setStars((s) => ({ ...s, [pid]: n }))}>
                        <Icon name="star" size={20} filled color={n <= (stars[pid] ?? 0) ? colors.gold : colors.borderStrong} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr.rate.attendA11y(name, absent ? tr.rate.noShow : tr.rate.came)}
                accessibilityState={{ selected: absent }}
                disabled={wasAbsent}
                onPress={() => setNoShow((s) => ({ ...s, [pid]: !s[pid] }))}
                hitSlop={6}
              >
                <AngledBox cut="button" stroke={absent ? colors.danger : colors.success} style={{ height: 32, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  {!absent ? <Icon name="check" size={13} color={colors.success} strokeWidth={2.5} /> : null}
                  <T v="chip" color={absent ? colors.danger : colors.success} style={{ fontSize: 13 }}>{absent ? tr.rate.noShow : tr.rate.came}</T>
                </AngledBox>
              </Pressable>
            </View>
            {absent ? null : skillsOpen === pid ? (
              <View style={{ gap: 2 }}>
                {CARD_ATTRS.map((a) => (
                  <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <T v="small" style={{ width: 84 }}>{tr.card.attrNames[a]}</T>
                    {[1, 2, 3, 4, 5].map((n) => {
                      const on = n <= (skills[pid]?.[a] ?? 0);
                      return (
                        <Pressable key={n} accessibilityRole="button" accessibilityLabel={tr.rate.skillA11y(name, tr.card.attrNames[a], n)}
                          accessibilityState={{ selected: skills[pid]?.[a] === n }} hitSlop={{ top: 6, bottom: 6 }}
                          onPress={() => setSkills((s) => ({ ...s, [pid]: { ...s[pid], [a]: n } }))}
                          style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                          <AngledBox cut="icon" fill={on ? colors.goldFillB : 'transparent'} stroke={on ? undefined : colors.borderStrong} strokeWidth={2} style={{ width: 22, height: 16 }} />
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            ) : (
              <T v="smallBold" color={colors.accent} accessibilityRole="button" onPress={() => setSkillsOpen(pid)}>{tr.rate.rateSkills(name)}</T>
            )}
            </Card>
          );
        })}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="star" size={18} color={colors.gold} filled />
            <T v="condensed" style={{ fontSize: 20 }}>{tr.rate.mvpTitle}</T>
          </View>
          <T v="small">{tr.rate.mvpNote}</T>
          {/* Pick the MVP from the cards of the players who came; the chosen card gets a volt edge. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {mates.filter((p) => p.status === 'checked_in' && !noShow[p.person.id]).map((p) => {
              const who = publicName(p.person.firstName, p.person.lastName);
              const on = mvp === p.person.id;
              return (
                <Pressable key={p.person.id} accessibilityRole="button" accessibilityLabel={who} accessibilityState={{ selected: on }} style={{ width: 76, opacity: mvp && !on ? 0.6 : 1 }}
                  onPress={() => setMvp((cur) => (cur === p.person.id ? null : p.person.id))}>
                  <FutMini scale={0.92} overall={cards?.[p.person.id]} pos={p.person.positions?.[0] ? tr.card.positions[p.person.positions[0]] : undefined}
                    initials={initials(p.person.firstName, p.person.lastName)} name={who} highlight={on} avatar={p.person.avatar} />
                </Pressable>
              );
            })}
          </View>
        </Card>
        {/* repeat_match is organizer-only. */}
        {m.organizer.id === myId ? <Card highlight>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <AngledBox cut="icon" fill={colors.surface2} style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="repeat" size={20} color={colors.accent} />
            </AngledBox>
            <View style={{ gap: 2 }}>
              <T v="title">{tr.rate.repeatTitle}</T>
              <T v="small">{formatDayTime(new Date(m.startsAt.getTime() + 7 * 864e5))} · {m.pitch.name.replace(' Halı Saha', '')}</T>
            </View>
          </View>
          <T v="small">{tr.rate.repeatNote}</T>
          <Button small label={tr.rate.repeat} loading={repeatMatch.isPending} onPress={repeat} />
        </Card> : null}
        <Button variant="secondary" small icon="users" label={tr.rate.saveCrew} loading={createCrew.isPending} onPress={saveCrew} />
      </Screen>
      <StickyBottomBar>
        {error || blocked ? <T v="smallBold" color={colors.danger}>{error ?? blocked}</T> : null}
        <Button variant="gold" label={tr.rate.submit} disabled={!!blocked} loading={submitRatings.isPending || ratePitch.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
