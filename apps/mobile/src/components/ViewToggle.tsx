import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { AngledBox } from './Angled';
import { Icon } from './Icon';
import { T } from './T';
import { tabBarBottom } from './TabBar';

/** Keşfet's floating switch, bottom-right above the tab bar: on the list it offers the map, on the map the list. */
export function ViewToggle({ showing, onPress, raised = 0 }: { showing: 'list' | 'map'; onPress: () => void; raised?: number }) {
  const insets = useSafeAreaInsets();
  const toMap = showing === 'list';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={toMap ? tr.explore.mapA11y : tr.explore.listA11y} onPress={onPress}
      style={({ pressed }) => [styles.wrap, { bottom: tabBarBottom(insets.bottom) + sizes.tabBar + space.md + raised }, pressed && { opacity: 0.85 }]}>
      <AngledBox cut="button" gradient={[colors.cardGoldA, colors.goldFillB]} style={styles.btn}>
        <Icon name={toMap ? 'map' : 'list'} size={18} color={colors.onAccent} />
        <T v="chip" color={colors.onAccent}>{toMap ? tr.explore.map : tr.explore.list}</T>
      </AngledBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: space.lg },
  btn: { height: sizes.touch, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
