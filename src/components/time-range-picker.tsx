import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Wheel } from '@/components/wheel';
import { colors, radius } from '@/constants/theme';
import {
  MINUTES_PER_DAY,
  MINUTE_STEP,
  formatTime,
  fromOffset,
  isAfterMidnight,
  toEndOffset,
  toOffset,
  type DialTime,
  type TimeRange,
} from '@/lib/planner-day';
import { formatDuration } from '@/lib/week';

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => String(i * MINUTE_STEP).padStart(2, '0'));
const MERIDIEMS = [
  { value: 'am', label: '오전' },
  { value: 'pm', label: '오후' },
] as const;

type Props = {
  value: TimeRange;
  onChange: (next: TimeRange) => void;
  /** sleep은 취침이 기상보다 늦어도 되고, 다음 날 표시를 하지 않는다. */
  kind?: 'range' | 'sleep';
};

/** 시작과 종료를 오전/오후, 시, 분 다이얼로 맞춘다. */
export function TimeRangePicker({ value, onChange, kind = 'range' }: Props) {
  const [field, setField] = useState<'start' | 'end'>('start');
  const time = fromOffset(value[field]);
  const labels = kind === 'sleep' ? { start: '취침', end: '기상' } : { start: '시작', end: '종료' };

  // 두 다이얼이 거의 동시에 멈춰도 먼저 바뀐 값을 잃지 않도록 최신 값에 이어서 바꾼다.
  const latest = useRef(value);

  useEffect(() => {
    latest.current = value;
  }, [value]);

  function change(part: Partial<DialTime>) {
    latest.current = moved(latest.current, part);
    onChange(latest.current);
  }

  function moved(current: TimeRange, part: Partial<DialTime>): TimeRange {
    const next = { ...fromOffset(current[field]), ...part };
    if (field === 'end') {
      return { ...current, end: kind === 'sleep' ? toOffset(next) : toEndOffset(next) };
    }
    const start = toOffset(next);
    if (kind === 'sleep' || start < current.end) {
      return { ...current, start };
    }
    // 시작이 종료를 지나가면 길이를 유지한 채 종료도 함께 옮긴다.
    const length = Math.max(MINUTE_STEP, current.end - current.start);
    return { start, end: Math.min(MINUTES_PER_DAY, start + length) };
  }

  return (
    <View style={styles.picker}>
      <View style={styles.fields}>
        {(['start', 'end'] as const).map((name) => {
          const text = formatTime(value[name]);
          const nextDay = kind === 'range' && isAfterMidnight(value[name]);
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`${labels[name]} ${text}`}
              accessibilityState={{ selected: field === name }}
              onPress={() => setField(name)}
              style={[styles.field, field === name && styles.activeField]}>
              <Text style={styles.fieldLabel}>
                {labels[name]} {nextDay ? <Text style={styles.nextDay}>다음 날 새벽</Text> : null}
              </Text>
              <Text style={styles.fieldValue}>{text}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.dial}>
        <View style={styles.meridiems}>
          {MERIDIEMS.map(({ value: meridiem, label }) => {
            const selected = time.meridiem === meridiem;
            return (
              <Pressable
                key={meridiem}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => change({ meridiem })}
                style={[styles.meridiem, selected && styles.selected]}>
                <Text style={[styles.meridiemText, selected && styles.selectedText]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Wheel
          key={`${field}-hour`}
          label={`${labels[field]} 시`}
          items={HOURS}
          index={time.hour - 1}
          onChange={(i) => change({ hour: i + 1 })}
        />
        <Text style={styles.colon}>:</Text>
        <Wheel
          key={`${field}-minute`}
          label={`${labels[field]} 분`}
          items={MINUTES}
          index={time.minute / MINUTE_STEP}
          onChange={(i) => change({ minute: i * MINUTE_STEP })}
        />
      </View>
      {kind === 'range' ? (
        <Text accessibilityLiveRegion="polite" style={[styles.summary, value.start >= value.end && styles.invalid]}>
          {value.start < value.end ? formatDuration(value.end - value.start) : '종료 시각을 시작보다 늦게 맞춰 주세요.'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 12 },
  fields: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, borderWidth: 1, borderColor: colors.control, borderRadius: radius.control, paddingVertical: 10, paddingHorizontal: 14 },
  activeField: { borderColor: colors.ink, borderWidth: 2, paddingVertical: 9, paddingHorizontal: 13 },
  fieldLabel: { fontSize: 13, color: colors.sub },
  nextDay: { color: colors.freeText },
  fieldValue: { fontSize: 18, lineHeight: 26, fontWeight: '600', color: colors.ink },
  dial: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.ground, borderRadius: radius.button, padding: 12 },
  meridiems: { gap: 8 },
  meridiem: {
    width: 72,
    height: 48,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.control,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
  meridiemText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  selectedText: { color: colors.paper },
  colon: { fontSize: 22, fontWeight: '700', color: colors.ink },
  summary: { textAlign: 'center', fontSize: 15, fontWeight: '600', color: colors.ink },
  invalid: { color: colors.freeText },
});
