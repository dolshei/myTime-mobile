import { StyleSheet, Text, View } from 'react-native';

import type { StepProps } from '@/components/plan/step-props';
import { WeekGrid } from '@/components/week-grid';
import { colors } from '@/constants/theme';
import { availableMinutes, planWeek } from '@/lib/plan';
import { formatTime } from '@/lib/planner-day';
import { formatDuration } from '@/lib/week';

/** STEP 3. 수면과 고정 일정을 뺀 시간을 보여준다. */
export function StepFree({ me, week, categories, today }: StepProps) {
  const days = planWeek(week, me);
  return (
    <>
      <View style={styles.total}>
        <Text style={styles.hours}>{formatDuration(availableMinutes(days))}</Text>
        <Text style={styles.caption}>이번 주에 자유롭게 쓸 수 있는 시간</Text>
      </View>
      <WeekGrid mode="free" days={days} sleep={me} todos={week.todos} categories={categories} today={today} />
      <Text style={styles.caption}>
        붉은색이 가용 시간, 노란색이 고정 시간이에요. 수면 시간({formatTime(me.sleepStartMinute)}~{formatTime(me.sleepEndMinute)})은 빼고
        계산했어요.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  total: { gap: 2 },
  hours: { fontSize: 36, lineHeight: 44, fontWeight: '700', color: colors.ink },
  caption: { fontSize: 14, lineHeight: 21, color: colors.sub },
});
