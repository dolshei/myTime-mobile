import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

export type Terms = { service: boolean; privacy: boolean };
export const noTerms: Terms = { service: false, privacy: false };
export const allAgreed = (terms: Terms) => terms.service && terms.privacy;

export function TermsAgreement({ value, onChange }: { value: Terms; onChange: (next: Terms) => void }) {
  const all = allAgreed(value);
  return (
    <View style={styles.box}>
      <Check label="모두 동의" bold checked={all} onPress={() => onChange({ service: !all, privacy: !all })} />
      <Check label="서비스 이용약관 (필수)" checked={value.service} onPress={() => onChange({ ...value, service: !value.service })} />
      <Check
        label="개인정보 수집 및 이용 (필수)"
        checked={value.privacy}
        onPress={() => onChange({ ...value, privacy: !value.privacy })}
      />
    </View>
  );
}

type CheckProps = { label: string; checked: boolean; bold?: boolean; onPress: () => void };

function Check({ label, checked, bold = false, onPress }: CheckProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={onPress}
      style={styles.row}>
      <View style={[styles.mark, checked && styles.marked]}>
        {checked ? (
          <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor={colors.paper} size={14} />
        ) : null}
      </View>
      <Text style={[styles.label, bold && styles.bold]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marked: { backgroundColor: colors.ink, borderColor: colors.ink },
  label: { fontSize: 15, color: colors.ink },
  bold: { fontWeight: '600' },
});
