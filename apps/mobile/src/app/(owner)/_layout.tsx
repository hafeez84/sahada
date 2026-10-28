import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar, type TabItem } from '@/components';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

// "İşletme modu" (10l): Maçlar · AI ile maç kur (centre) · Tesis (10n: no posted hours, Rapor opens from Maçlar).
const OWNER_TABS: TabItem[] = [
  { route: 'today', label: tr.ownerMode.tabs.today, icon: 'calendar' },
  { route: 'pitch', label: tr.ownerMode.tabs.pitch, icon: 'pin' },
];

export default function OwnerLayout() {
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={(props) => {
        const navigation = props.navigation as unknown as { navigate: (n: string) => void };
        return <TabBar state={props.state} navigation={navigation} tabs={OWNER_TABS}
          center={{ label: tr.ownerMode.centre, icon: 'sparkles', onPress: () => router.push('/owner-ai') }} />;
      }}
    >
      <Tabs.Screen name="today" />
      <Tabs.Screen name="pitch" />
    </Tabs>
  );
}
