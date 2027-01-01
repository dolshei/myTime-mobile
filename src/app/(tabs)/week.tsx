import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { LoadState } from '@/components/load-state';
import { Screen } from '@/components/screen';
import { WeekGrid } from '@/components/week-grid';
import { colors } from '@/constants/theme';
import { availableMinutes, planWeek } from '@/lib/plan';
import { plannerDateOf } from '@/lib/planner-day';
import { useMe, usePlan } from '@/lib/queries';
import { addDays, formatDuration, formatWeek, weekStartOf } from '@/lib/week';

export default function WeekScreen() {
  const params = useLocalSearchParams<{ week?: string }>();
  const me = useMe();
  const today = plannerDateOf(new Date());
  const current = me.data && weekStartOf(today, me.data.weekStartDay);
  const start = params.week ?? current;
  const { data, error, retry } = usePlan(start);
  if (!data || !start || !current) {
    return <LoadState error={error} retry={retry} />;
  }
  const days = planWeek(data.week, data.me);
  const available = availableMinutes(days);
  const left = days.reduce((sum, day) => sum + day.free.reduce((total, slot) => total + slot.end - slot.start, 0), 0);
  const eyebrow = start === current ? '이번 주' : start === addDays(current, 7) ? '다음 주' : start < current ? '지난 주' : '앞으로의 주';
  const show = (week: string) => router.setParams({ week });

  return (
    <Screen eyebrow={eyebrow} title={formatWeek(start)}>
      <View style={styles.nav}>
        <View style={styles.fill}>
          <Button kind="secondary" label="이전 주" onPress={() => show(addDays(start, -7))} />
        </View>
        <View style={styles.fill}>
          <Button kind="secondary" label="다음 주" onPress={() => show(addDays(start, 7))} />
        </View>
      </View>
      <View style={styles.stats}>
        <Stat label="가용 시간" minutes={available} />
        <Stat label="배치한 시간" minutes={available - left} />
        <Stat label="남은 시간" minutes={left} />
      </View>
      <WeekGrid mode="plan" days={days} sleep={data.me} todos={data.week.todos} categories={data.categories} today={today} />
      <Button
        label={data.week.blocks.length ? '계획 고치기' : '이 주 계획하기'}
        onPress={() => router.push({ pathname: '/plan/[step]', params: { step: 1, week: start } })}
      />
    </Screen>
  );
}

function Stat({ label, minutes }: { label: string; minutes: number }) {
  return (
    <View style={styles.fill}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{formatDuration(minutes)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', gap: 8 },
  fill: { flex: 1 },
  stats: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  statLabel: { fontSize: 13, color: colors.sub },
  statValue: { fontSize: 17, lineHeight: 25, fontWeight: '700', color: colors.ink },
});
