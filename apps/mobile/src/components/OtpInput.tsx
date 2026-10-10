import { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, fonts, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { T } from './T';

export function OtpInput({ value, onChange, label, length = 6 }: { value: string; onChange: (v: string) => void; label: string; length?: number }) {
  const ref = useRef<TextInput>(null);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel={label}>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus
        style={styles.hidden}
        accessibilityLabel={label}
      />
      <View style={styles.row}>
        {digits.map((d, i) => {
          const focused = i === Math.min(value.length, length - 1) && value.length < length;
          return (
            <AngledBox key={i} cut="button" fill={colors.panel} stroke={focused ? colors.accent : d ? colors.goldFillB : colors.line} strokeWidth={focused ? 2 : 1} style={styles.box}>
              {d ? <T style={styles.digit}>{d}</T> : focused ? <View style={styles.caret} /> : null}
            </AngledBox>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  row: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, height: 58, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: colors.text, textAlign: 'center' },
  caret: { width: 2, height: 28, backgroundColor: colors.accent },
}));
