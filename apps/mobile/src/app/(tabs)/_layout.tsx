import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components';
import { colors } from '@/theme/tokens';
import { ReviewPrompt } from '@/lib/review';
import { AutoCheckIn } from '@/lib/autoCheckin';

export default function TabsLayout() {
  return (
    <>
      <ReviewPrompt />
      <AutoCheckIn />
      <Tabs
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
        tabBar={(props) => <TabBar state={props.state} navigation={props.navigation as unknown as { navigate: (n: string) => void }} />}
      >
        <Tabs.Screen name="explore" />
        <Tabs.Screen name="matches" />
        <Tabs.Screen name="favorites" />
        <Tabs.Screen name="profile" />
        <Tabs.Screen name="map" />
      </Tabs>
    </>
  );
}
