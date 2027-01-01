import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

type Props<T> = {
  options: { value: T; label: string; detail?: string; color?: string }[];
  selected: (value: T) => boolean;
  onPress: (value: T) => void;
  /** 한 줄을 똑같이 나눠 채운다. 요일처럼 개수가 정해진 곳에 쓴다. */
  fill?: boolean;
};

export function Choices<T extends string | number | null>({ options, selected, onPress, fill = false }: Props<T>) {
  return (
    <View style={[styles.row, fill ? styles.fillRow : styles.wrap]}>
      {options.map(({ value, label, detail, color }) => {
        const on = selected(value);
        return (
          <Pressable
            key={String(value)}
            accessibilityRole="button"
            accessibilityLabel={detail ? `${label} ${detail}` : label}
            accessibilityState={{ selected: on }}
            aria-pressed={on}
            onPress={() => onPress(value)}
            style={[
              styles.choice,
              fill ? styles.fill : styles.chip,
              color ? { backgroundColor: color, borderColor: color } : null,
              on && (color ? styles.outlined : styles.on),
            ]}>
            <Text style={[styles.label, on && !color && styles.onText]}>{label}</Text>
            {detail ? <Text style={[styles.detail, on && !color && styles.onText]}>{detail}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  fillRow: { gap: 4 },
  wrap: { flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { flex: 1, paddingVertical: 6 },
  chip: { paddingHorizontal: 14 },
  on: { backgroundColor: colors.ink, borderColor: colors.ink },
  outlined: { borderColor: colors.ink },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  detail: { fontSize: 11, color: colors.sub },
  onText: { color: colors.paper },
});
