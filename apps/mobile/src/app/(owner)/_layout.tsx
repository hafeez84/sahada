import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { TabBar, type TabItem } from '@/components';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

// "İşletme modu" (10l): the owner's own tabs; the centre button opens a new match (10m).
const OWNER_TABS: TabItem[] = [
  { route: 'today', label: tr.ownerMode.tabs.today, icon: 'calendar' },
  { route: 'hours', label: tr.ownerMode.tabs.hours, icon: 'clock' },
  { route: 'report', label: tr.ownerMode.tabs.report, icon: 'trending' },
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
          center={{ label: tr.ownerMode.centre, onPress: () => router.push('/owner-create') }} />;
      }}
    >
      <Tabs.Screen name="today" />
      <Tabs.Screen name="hours" />
      <Tabs.Screen name="report" />
      <Tabs.Screen name="pitch" />
    </Tabs>
  );
}
