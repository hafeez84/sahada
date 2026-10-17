import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AngledBox, Avatar, AvatarStack, Button, Calendar, Card, Checkbox, Chip, ChipRow, ClubCrest, Field, Header, IconButton, Logo, LogoMark, MatchCard, NoticeBox,
  MiniCard, OtpInput, ProgressBar, Radio, Screen, Segmented, StatusChip, StepIndicator, Switch, T,
} from '@/components';
import { colors, space } from '@/theme/tokens';
import type { Backdrop } from '@/components/Backgrounds';
import { matches } from '@/lib/mock';

/** Dev-only gallery of every component and variant (Phase 1). Not linked from the app UI; open /dev/components. */
export default function ComponentGallery() {
  const router = useRouter();
  const [seg, setSeg] = useState(1);
  const [sw, setSw] = useState(true);
  const [cb, setCb] = useState(true);
  const [otp, setOtp] = useState('4819');
  const [ground, setGround] = useState(0);
  const [day, setDay] = useState(1);
  const grounds: Backdrop[] = ['tactics', 'lines', 'night'];
  const section = (title: string) => <T v="label" style={{ marginTop: space.md }}>{title}</T>;
  return (
    <Screen backdrop={grounds[ground]}>
      <Header onBack={() => router.back()} backLabel="Geri" title="Components" />
      <Segmented items={['Taktik', 'Çizgiler', 'Gece']} value={ground} onChange={setGround} />
      {section('Logo')}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <Logo />
        <View style={{ backgroundColor: colors.accent, padding: 8, borderRadius: 16 }}><LogoMark size={44} variant="dark" /></View>
        <View style={{ backgroundColor: colors.text, padding: 8, borderRadius: 16 }}><LogoMark size={44} variant="light" /></View>
      </View>
      {section('Type')}
      <T v="kicker" color={colors.gold}>Malatya · 5 maç açık</T><T v="hero">Hero</T><T v="h1">Maç seç</T><T v="condensed">Perşembe 18:00</T><T v="cardTime">Bugün 20:00</T><T v="bigNumber">11</T><T v="title">Title</T><T v="body">Body text</T><T v="small">Small muted</T><T v="label">Label</T>
      {section('Buttons')}
      <Button label="Primary" /><Button variant="gold" label="Lobiye gir" /><Button variant="secondary" label="Secondary" icon="share" /><Button variant="light" label="Light" />
      <Button variant="outlineAccent" label="Outline accent" /><Button variant="ghost" label="Ghost" /><Button label="Disabled" disabled /><Button label="Loading" loading />
      <View style={{ flexDirection: 'row', gap: space.sm }}><IconButton icon="back" label="Geri" /><IconButton icon="bell" label="Bildirim" /><IconButton icon="x" label="Kapat" /></View>
      {section('Chips')}
      <ChipRow wrap><Chip label="Seçili" selected /><Chip label="Normal" /><Chip label="Filtre" icon="filter" /></ChipRow>
      <ChipRow wrap><StatusChip label="Onaylandı" /><StatusChip tone="accent" icon={null} label="Toplanıyor 11/14" /><StatusChip tone="muted" icon="refund" label="İade edildi" /><StatusChip tone="light" icon="users" label="Organizatör" /></ChipRow>
      {section('Controls')}
      <Segmented items={['Yeni başladım', 'Orta', 'İddialıyım']} value={seg} onChange={setSeg} />
      <Switch label="Switch" value={sw} onValueChange={setSw} />
      <Checkbox checked={cb} onChange={setCb} accessibilityLabel="Checkbox"><T>Checkbox</T></Checkbox>
      <View style={{ flexDirection: 'row', gap: space.md }}><Radio selected /><Radio selected={false} /></View>
      <Field label="Field" placeholder="Placeholder" />
      <OtpInput value={otp} onChange={setOtp} label="OTP" />
      <StepIndicator step={2} />
      <Calendar value={day} maxDay={30} onPick={setDay} />
      {section('Data')}
      <ProgressBar value={11 / 14} markerAt={12 / 14} height={8} />
      <ProgressBar value={0.43} color={colors.success} />
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}><Avatar text="EA" tone="accent" size={44} /><Avatar text="MK" size={44} /><Avatar empty emptyAccent size={44} /><Avatar empty size={44} /><AvatarStack items={['EA', 'MK', 'BY']} /></View>
      <NoticeBox icon="refund">Success notice</NoticeBox>
      <NoticeBox icon="lock" tone="dashed">Dashed notice</NoticeBox>
      <Card><T>Card</T></Card>
      <Card dashed><T>Dashed card</T></Card>
      <MatchCard match={matches[0]} />
      {section('Shapes')}
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        {(['panel', 'button', 'icon', 'hex', 'card', 'shield', 'tab'] as const).map((c) => (
          <AngledBox key={c} cut={c} fill={colors.panel} stroke={colors.line} style={{ width: 70, height: 70, alignItems: 'center', justifyContent: 'center' }}><T v="small">{c}</T></AngledBox>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
        <ClubCrest club="Galatasaray" /><ClubCrest club="Fenerbahçe" /><ClubCrest club="Beşiktaş" /><ClubCrest club="Trabzonspor" /><ClubCrest club="Başakşehir" /><ClubCrest club={null} /><ClubCrest club="Bursaspor" size={18} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <MiniCard overall={84} label="EA" a11y="EA 84" /><MiniCard overall={72} label="SEN" a11y="Sen 72" /><MiniCard overall={61} label="BY" a11y="BY 61" /><MiniCard label="KATIL" a11y="Katıl" onPress={() => {}} />
      </View>
    </Screen>
  );
}
