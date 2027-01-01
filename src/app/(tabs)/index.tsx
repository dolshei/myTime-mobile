import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { DayCompare } from '@/components/day-compare';
import { EmptyState } from '@/components/empty-state';
import { ErrorText } from '@/components/error-text';
import { IconButton, PeriodArrows } from '@/components/icon-button';
import { LoadState } from '@/components/load-state';
import { ReflectionField } from '@/components/reflection-field';
import { Screen } from '@/components/screen';
import { colors } from '@/constants/theme';
import { api } from '@/lib/api';
import { planDay } from '@/lib/plan';
import { formatPlannerDate, plannerDateOf } from '@/lib/planner-day';
import { useMark, useMe, usePlan, useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { addDays, weekStartOf } from '@/lib/week';

/** 하루의 PLAN과 DO. 지난날로 옮겨 빠뜨린 기록을 채울 수도 있다. */
export default function TodayScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const me = useMe();
  const today = plannerDateOf(new Date());
  const date = params.date ?? today;
  const start = me.data && weekStartOf(date, me.data.weekStartDay);
  const { data, error, retry } = usePlan(start);
  const mark = useMark(start);
  const refreshPlan = useRefreshPlan();
  const { busy, error: fillError, submit } = useSubmit();
  const [notice, setNotice] = useState<string | null>(null);
  if (!data || !start) {
    return <LoadState error={error} retry={retry} />;
  }
  const day = planDay(data.week, data.me, date);
  const planned = day.fixed.length + day.blocks.length > 0;
  const eyebrow = date === today ? '오늘' : date === addDays(today, -1) ? '어제' : date === addDays(today, 1) ? '내일' : date < today ? '지난날' : '앞으로의 날';

  const fill = () =>
    submit(async () => {
      setNotice(null);
      const { count } = await api<{ count: number }>('POST', `/api/do-records/fill?date=${date}`);
      await refreshPlan();
      setNotice(count ? `끝난 계획 ${count}개를 실제 시간으로 옮겼어요.` : '옮길 계획이 없어요. 이미 끝났고 아직 기록하지 않은 계획만 옮겨요.');
    });

  return (
    <Screen
      eyebrow={eyebrow}
      title={formatPlannerDate(date)}
      action={
        <>
          <PeriodArrows
            unit="날"
            onMove={(step) => {
              setNotice(null);
              router.setParams({ date: addDays(date, step) });
            }}
          />
          <IconButton
            label="설정"
            icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
            onPress={() => router.push('/settings')}
          />
        </>
      }>
      {planned ? null : (
        <>
          <EmptyState title="아직 이날의 계획이 없어요" description="할 일을 꺼내고 빈 시간에 넣어 한 주를 계획해 보세요." />
          <Button label="이 주 계획하기" onPress={() => router.push({ pathname: '/plan/[step]', params: { step: 1, week: start } })} />
        </>
      )}
      {date <= today ? (
        <View style={styles.actions}>
          {planned ? (
            <View style={styles.fill}>
              <Button kind="secondary" label="PLAN대로 채우기" busy={busy} onPress={fill} />
            </View>
          ) : null}
          <View style={styles.fill}>
            <Button
              kind={planned ? 'primary' : 'secondary'}
              label="+ 실제 시간 기록"
              onPress={() => router.push({ pathname: '/record', params: { date } })}
            />
          </View>
        </View>
      ) : null}
      <ErrorText message={fillError ?? mark.error} />
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {notice}
        </Text>
      ) : null}
      {planned ? (
        <Text style={styles.hint}>PLAN을 누를 때마다 ✓ 완료, △ 일부, ✕ 미완료로 바뀌어요. 할 일을 길게 누르면 시간을 바꿀 수 있어요.</Text>
      ) : null}
      <DayCompare
        day={day}
        week={data.week}
        sleep={data.me}
        categories={data.categories}
        onMarkFixed={(fixed, status) => mark.markFixed(fixed, date, status)}
        onMarkBlock={mark.markBlock}
        onEditBlock={(block) => router.push({ pathname: '/block', params: { week: start, id: block.id } })}
        onPressRecord={(record) => router.push({ pathname: '/record', params: { date, id: record.id } })}
        onPressEmpty={
          date <= today ? (minute) => router.push({ pathname: '/record', params: { date, start: minute } }) : undefined
        }
      />
      {date <= today ? (
        <ReflectionField
          key={date}
          title={date === today ? '오늘 돌아보기' : '하루 돌아보기'}
          placeholder="잘한 점, 아쉬운 점을 적어보세요"
          week={data.week}
          period="DAY"
          startDate={date}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8 },
  fill: { flex: 1 },
  notice: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.ink },
  hint: { fontSize: 13, lineHeight: 19, color: colors.sub },
});
