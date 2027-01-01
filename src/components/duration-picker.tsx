import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Choices } from '@/components/choice';
import { Wheel } from '@/components/wheel';
import { colors, radius } from '@/constants/theme';
import { MINUTE_STEP } from '@/lib/planner-day';
import { formatDuration } from '@/lib/week';

const PRESETS = [10, 20, 30, 60, 90, 120, 180];
const DEFAULT_CUSTOM = 60;
const CUSTOM = -1;
const HOURS = Array.from({ length: 12 }, (_, i) => `${i}시간`);
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => `${i * MINUTE_STEP}분`);

type Props = { value: number | null; onChange: (minutes: number | null) => void };

/** 자주 쓰는 시간은 눌러서 고르고, 나머지는 시간과 분 다이얼로 맞춘다. 다이얼은 0분도 될 수 있다. */
export function DurationPicker({ value, onChange }: Props) {
  const [custom, setCustom] = useState(value !== null && !PRESETS.includes(value));
  const minutes = value ?? DEFAULT_CUSTOM;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  // 두 다이얼이 거의 동시에 멈춰도 먼저 바뀐 값을 잃지 않도록 최신 값에 이어서 바꾼다.
  const latest = useRef(minutes);

  useEffect(() => {
    latest.current = minutes;
  }, [minutes]);

  function turn(update: (current: number) => number) {
    latest.current = update(latest.current);
    onChange(latest.current);
  }

  return (
    <View style={styles.picker}>
      <Choices<number | null>
        options={[
          { value: null, label: '모르겠어요' },
          ...PRESETS.map((preset) => ({ value: preset, label: formatDuration(preset) })),
          { value: CUSTOM, label: '직접 정하기' },
        ]}
        selected={(option) => (custom ? option === CUSTOM : option === value)}
        onPress={(option) => {
          setCustom(option === CUSTOM);
          onChange(option === CUSTOM ? minutes || DEFAULT_CUSTOM : option);
        }}
      />
      {custom ? (
        <>
          <View style={styles.dial}>
            <Wheel label="걸리는 시간" items={HOURS} index={hour} onChange={(i) => turn((current) => i * 60 + (current % 60))} />
            <Wheel
              label="걸리는 분"
              items={MINUTES}
              index={minute / MINUTE_STEP}
              onChange={(i) => turn((current) => current - (current % 60) + i * MINUTE_STEP)}
            />
          </View>
          <Text accessibilityLiveRegion="polite" style={[styles.summary, !minutes && styles.invalid]}>
            {minutes ? formatDuration(minutes) : `${MINUTE_STEP}분 이상으로 맞춰 주세요.`}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 12 },
  dial: { flexDirection: 'row', gap: 10, backgroundColor: colors.ground, borderRadius: radius.button, padding: 12 },
  summary: { textAlign: 'center', fontSize: 15, fontWeight: '600', color: colors.ink },
  invalid: { color: colors.freeText },
});
