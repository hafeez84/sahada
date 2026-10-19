import { Alert, View } from 'react-native';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { Button } from './Button';
import { Field } from './Field';
import { IconButton } from './IconButton';
import { T } from './T';

/** Names as sent to claim_pitch (0054): empty boxes become "Saha N". */
export const fieldLabelsOf = (names: string[]) => names.map((n, i) => n.trim() || tr.create.fieldN(i + 1));
export const fieldLabelsValid = (names: string[]) => {
  const labels = fieldLabelsOf(names);
  return new Set(labels.map((l) => l.toLocaleLowerCase('tr'))).size === labels.length;
};

/** Sign-up owner step, after a claim went through: another pitch, or on to the card step. */
export const askAnotherPitch = (another: () => void, done: () => void) =>
  Alert.alert(tr.owner.anotherTitle, tr.owner.anotherBody, [
    { text: tr.owner.anotherYes, onPress: another },
    { text: tr.owner.anotherNo, style: 'cancel', onPress: done },
  ], { cancelable: false });

/** One name per field at an owner's pitch (at least one, up to 20), for the sign-up claim. */
export function FieldNames({ value, onChange }: { value: string[]; onChange: (names: string[]) => void }) {
  return (
    <View style={{ gap: 10 }}>
      <T v="kicker">{tr.owner.fieldNames}</T>
      <T v="small">{tr.owner.fieldsNote}</T>
      {value.map((n, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field label={tr.owner.fieldNameA11y(i + 1)} placeholder={tr.create.fieldN(i + 1)} value={n} maxLength={20}
              onChangeText={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />
          </View>
          {value.length > 1 ? (
            <IconButton icon="x" label={tr.owner.removeFieldA11y(i + 1)} onPress={() => onChange(value.filter((_, j) => j !== i))} />
          ) : null}
        </View>
      ))}
      {value.length < 20 ? (
        <Button small variant="secondary" icon="plus" label={tr.owner.addField} onPress={() => onChange([...value, ''])} />
      ) : null}
      {fieldLabelsValid(value) ? null : <T v="smallBold" color={colors.danger}>{tr.owner.errors.invalid_field_labels}</T>}
    </View>
  );
}
