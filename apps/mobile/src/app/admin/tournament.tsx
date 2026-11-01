import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Calendar, Chip, ChipRow, Field, Header, Loading, Screen, Stack, StickyBottomBar, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, istanbulDateAt, type MatchFormat } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useCreateTournament, usePitchSearch } from '@/lib/queries';

const FORMATS: MatchFormat[] = ['5v5', '6v6', '7v7'];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 9);
const DEADLINE_DAYS = [1, 2, 3, 7] as const;

/** Admin: "Kupa oluştur" at a partner pitch in my city (admin_create_tournament, 0047). */
export default function CreateTournament() {
  const router = useRouter();
  const loc = useMyLocation();
  const { data: pitches, isError, refetch } = usePitchSearch(loc, { partnerOnly: true, cityOnly: true });
  const create = useCreateTournament();
  const [title, setTitle] = useState<string>(tr.cup.name);
  const [pitchId, setPitchId] = useState<string>();
  const [day, setDay] = useState(14);
  const [hour, setHour] = useState(18);
  const [format, setFormat] = useState<MatchFormat>('5v5');
  const [teamCount, setTeamCount] = useState<4 | 8>(4);
  const [deadlineDays, setDeadlineDays] = useState<(typeof DEADLINE_DAYS)[number]>(2);
  const [prize, setPrize] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!pitches) return <Loading error={isError} onRetry={refetch} />;

  const startsAt = istanbulDateAt(day, hour);
  const deadline = new Date(startsAt.getTime() - deadlineDays * 86400e3);
  const pickedPitch = pitchId ?? pitches[0]?.id;
  const deadlineOk = deadline.getTime() > Date.now();
  const valid = !!pickedPitch && title.trim().length >= 3 && prize.trim().length > 0 && deadlineOk;

  const publish = () => {
    if (!pickedPitch) return;
    setError(null);
    create.mutate({ pitchId: pickedPitch, title: title.trim(), startsAt, format, teamCount, deadline, prize: prize.trim() }, {
      onSuccess: (id) => router.replace(`/tournament/${id}`),
      onError: (e: Error) => setError(tr.cup.admin.errors[e.message as keyof typeof tr.cup.admin.errors] ?? tr.cup.admin.errors.generic),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.cup.admin.create} />
        <Field sectionLabel label={tr.cup.admin.title} placeholder={tr.cup.admin.titlePlaceholder} value={title} onChangeText={setTitle} maxLength={60} />
        <Stack gap={6}>
          <T v="kicker">{tr.cup.admin.pitch}</T>
          {pitches.length === 0 ? <T v="small">{tr.cup.admin.noPartner}</T> : (
            <ChipRow wrap>{pitches.map((p) => <Chip key={p.id} label={p.name} selected={p.id === pickedPitch} onPress={() => setPitchId(p.id)} />)}</ChipRow>
          )}
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.cup.admin.date}</T>
          <Calendar value={day} maxDay={90} onPick={setDay} />
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.cup.admin.time}</T>
          <ChipRow wrap>{HOURS.map((h) => <Chip key={h} label={`${String(h).padStart(2, '0')}:00`} selected={h === hour} onPress={() => setHour(h)} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.cup.admin.format}</T>
          <ChipRow wrap>{FORMATS.map((f) => <Chip key={f} label={FORMAT_LABEL[f]} selected={f === format} onPress={() => setFormat(f)} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.cup.admin.teamCount}</T>
          <ChipRow>{([4, 8] as const).map((n) => <Chip key={n} label={tr.cup.admin.teamN(n)} selected={n === teamCount} onPress={() => setTeamCount(n)} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.cup.admin.deadline}</T>
          <ChipRow wrap>{DEADLINE_DAYS.map((d) => <Chip key={d} label={tr.cup.admin.deadlineValue(d)} selected={d === deadlineDays} onPress={() => setDeadlineDays(d)} />)}</ChipRow>
        </Stack>
        <Field sectionLabel label={tr.cup.admin.prize} placeholder={tr.cup.admin.prizePlaceholder} value={prize} onChangeText={setPrize}
          multiline maxLength={200} style={{ height: 90, paddingTop: 12, textAlignVertical: 'top' }} />
        {error ? <T v="smallBold" color={colors.danger} style={{ marginTop: space.xs }}>{error}</T>
          : !deadlineOk ? <T v="smallBold" color={colors.danger} style={{ marginTop: space.xs }}>{tr.cup.admin.deadlinePassed}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button variant="gold" label={tr.cup.admin.publish} disabled={!valid} loading={create.isPending} onPress={publish} />
      </StickyBottomBar>
    </View>
  );
}
