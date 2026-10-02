import { View } from 'react-native';
import { colors, radii } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { T } from './T';

/** Web fallback: react-native-maps is native-only; the address search still sets the location. */
export function LocationPicker(_: unknown) {
  return (
    <View style={{ height: 120, borderRadius: radii.card, backgroundColor: colors.mapBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
      <T v="small">{tr.explore.mapWebOnly}</T>
    </View>
  );
}
