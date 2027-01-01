import { StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/constants/theme';

const percent = (value: number, max: number) => `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` as const;

/** 막대 하나를 비율대로 나누고 아래에 이름과 값을 적는다. 0인 항목은 뺀다. */
export function SplitBar({ parts }: { parts: { label: string; value: number; text: string; color: string }[] }) {
  const shown = parts.filter((part) => part.value > 0);
  return (
    <View style={styles.gap}>
      <View style={styles.split}>
        {shown.map(({ label, value, color }) => (
          <View key={label} style={{ flex: value, backgroundColor: color }} />
        ))}
      </View>
      <View style={styles.legend}>
        {shown.map(({ label, text, color }) => (
          <View key={label} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
            <Text style={styles.text}>
              {label} {text}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Bar({ value, max, color, outlined = false }: { value: number; max: number; color: string; outlined?: boolean }) {
  return (
    <View style={styles.track}>
      <View style={[styles.bar, { width: percent(value, max), backgroundColor: color }, outlined && value > 0 && styles.outlined]} />
    </View>
  );
}

/** 0~100% 세로 막대. rate가 null이면 계획이 없던 주다. */
export function RateColumns({ items }: { items: { label: string; rate: number | null }[] }) {
  return (
    <View style={styles.columns}>
      {items.map(({ label, rate }, i) => (
        <View key={label} accessible accessibilityLabel={`${label} ${rate === null ? '계획 없음' : `${rate}%`}`} style={styles.column}>
          <View style={styles.columnArea}>
            <Text style={rate === null ? styles.none : styles.rate}>{rate === null ? '계획 없음' : `${rate}%`}</Text>
            <View style={{ height: rate ?? 0, backgroundColor: i === items.length - 1 ? colors.fixed : colors.sleep }} />
          </View>
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const HEAT = [colors.ground, '#FFE4DA', '#FFB8A3', '#F0835C'];

/** 값이 클수록 진해지는 표. */
export function HeatTable({ columns, rows }: { columns: string[]; rows: { label: string; values: number[]; describe: (i: number) => string }[] }) {
  const max = Math.max(...rows.flatMap((row) => row.values));
  const level = (value: number) => (value > 0 ? Math.max(1, Math.ceil((value / max) * 3)) : 0);
  return (
    <View style={styles.heat}>
      <View style={styles.heatRow}>
        <Text style={styles.heatLabel} />
        {columns.map((name) => (
          <Text key={name} style={[styles.cell, styles.columnName]}>
            {name}
          </Text>
        ))}
      </View>
      {rows.map(({ label, values, describe }) => (
        <View key={label} style={styles.heatRow}>
          <Text style={styles.heatLabel}>{label}</Text>
          {values.map((value, i) => (
            <View key={i} accessible accessibilityLabel={describe(i)} style={[styles.cell, styles.heatCell, { backgroundColor: HEAT[level(value)] }]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  split: { flexDirection: 'row', gap: 2, height: 24 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: 3 },
  text: { fontSize: 14, color: colors.ink },
  track: { flex: 1, height: 14, justifyContent: 'center' },
  bar: { height: 14, borderRadius: 2 },
  outlined: { borderWidth: 1, borderColor: colors.ink },
  columns: { flexDirection: 'row', gap: 8 },
  column: { flex: 1, gap: 6 },
  columnArea: { height: 126, justifyContent: 'flex-end', gap: 4 },
  rate: { textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.ink },
  none: { textAlign: 'center', fontSize: 11, color: colors.sub },
  label: { textAlign: 'center', fontSize: 12, color: colors.sub },
  heat: { gap: 3 },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  heatLabel: { width: 36, fontSize: 13, color: colors.sub },
  cell: { flex: 1 },
  columnName: { textAlign: 'center', fontSize: 13, color: colors.ink },
  heatCell: { height: 32, borderRadius: radius.block },
});
