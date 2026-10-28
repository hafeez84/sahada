import { useContext } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, sizes, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { RevealFocusedContext } from './Layout';
import { T } from './T';

/** `sectionLabel` switches the label to the uppercase section style the designs use inside forms of sections. */
export function Field({ label, note, focused, sectionLabel, style, ...input }: TextInputProps & { label: string; note?: string; focused?: boolean; sectionLabel?: boolean }) {
  const reveal = useContext(RevealFocusedContext);
  return (
    <View style={{ gap: 6 }}>
      {sectionLabel ? <T v="kicker">{label}</T> : <T v="small" style={{ fontFamily: fonts.bodySemi }}>{label}</T>}
      {/* Multi-line notes get the panel cut; a parallelogram reads oddly when tall. */}
      <AngledBox cut={input.multiline ? 'panel' : 'button'} fill={colors.panel} stroke={focused ? colors.accent : colors.line} strokeWidth={focused ? 2 : 1}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          {...input}
          onFocus={(e) => { input.onFocus?.(e); reveal?.(); }}
          style={[styles.input, style]}
        />
      </AngledBox>
      {note ? <T v="small">{note}</T> : null}
    </View>
  );
}

/** A bare TextInput that, like Field, scrolls itself clear of the keyboard when focused inside a Screen. */
export function Input(props: TextInputProps) {
  const reveal = useContext(RevealFocusedContext);
  return <TextInput {...props} onFocus={(e) => { props.onFocus?.(e); reveal?.(); }} />;
}

export function SearchInput({ placeholder, label, left, value, onChangeText }: { placeholder: string; label: string; left?: React.ReactNode; value?: string; onChangeText?: (t: string) => void }) {
  return (
    <AngledBox cut="button" fill={colors.panel} stroke={colors.line} style={styles.search}>
      {left}
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} autoCorrect={false} placeholder={placeholder} placeholderTextColor={colors.textMuted} selectionColor={colors.accent} style={styles.searchInput} />
    </AngledBox>
  );
}

const styles = themed(() => StyleSheet.create({
  input: { height: sizes.input, paddingHorizontal: 18, color: colors.text, fontFamily: fonts.body, fontSize: 16 },
  search: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 18 },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 15, paddingVertical: space.sm },
}));
