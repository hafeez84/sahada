import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, radii, sizes, space } from '@/theme/tokens';
import { T } from './T';

export function Field({ label, note, focused, style, ...input }: TextInputProps & { label: string; note?: string; focused?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        {...input}
        style={[styles.input, focused && { borderColor: colors.accent, borderWidth: 2 }, style]}
      />
      {note ? <T v="small">{note}</T> : null}
    </View>
  );
}

export function SearchInput({ placeholder, label, left }: { placeholder: string; label: string; left?: React.ReactNode }) {
  return (
    <View style={styles.search}>
      {left}
      <TextInput accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={colors.textMuted} selectionColor={colors.accent} style={styles.searchInput} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { height: sizes.input, paddingHorizontal: 14, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.body, fontSize: 16 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 15, paddingVertical: space.sm },
});
