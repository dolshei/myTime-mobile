import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { categoryColor } from '@/components/category-choices';
import { Bar, SplitBar } from '@/components/charts';
import { EmptyState } from '@/components/empty-state';
import { ReflectionField } from '@/components/reflection-field';
import { reportStyles, CategoryTag } from '@/components/report/shared';
import { Section } from '@/components/section';
import { WeekGrid } from '@/components/week-grid';
import { colors } from '@/constants/theme';
import type { Category, Member } from '@/lib/api';
import { planWeek, type Week } from '@/lib/plan';
import { formatTime } from '@/lib/planner-day';
import { categoryTimes, countStatus, summarize, type Now } from '@/lib/report';
import { addDays, dayName, dayOfWeek, formatDuration } from '@/lib/week';

type Props = { me: Member; categories: Category[]; week: Week; now: Now };

/** STEP 5. 한 주의 PLAN과 DO를 비교한다. */
export function WeekReport({ me, categories, week, now }: Props) {
  const days = planWeek(week, me);
  const nextWeek = addDays(week.startDate, 7);
  const planNext = (
    <Button label="다음 주 계획하기" onPress={() => router.push({ pathname: '/plan/[step]', params: { step: 1, week: nextWeek } })} />
  );
  if (!week.records.length) {
    return (
      <>
        <EmptyState title="비교할 기록이 아직 없어요" description="오늘 화면에서 실제 시간을 기록하면 계획과 나란히 비교해 드려요." />
        {planNext}
      </>
    );
  }
  const sum = summarize(days, now);
  const counts = countStatus(days, now);
  const times = categoryTimes(days, week, now);
  const longest = Math.max(...times.flatMap(({ plan, actual }) => [plan, actual]));
  const ongoing = now.date < nextWeek;
  const countText = [
    `${counts.total}번 중 완료 ${counts.done}번`,
    counts.partial && `일부 완료 ${counts.partial}번`,
    counts.missed && `미완료 ${counts.missed}번`,
    counts.unmarked && `표시 없음 ${counts.unmarked}번`,
  ];

  return (
    <View style={reportStyles.report}>
      <View>
        <Text style={reportStyles.step}>STEP 5</Text>
        <Text accessibilityRole="header" style={reportStyles.headline}>
          {ongoing ? '지금까지 ' : ''}가용 시간 {formatDuration(sum.available)} 중{'\n'}
          {sum.leak ? (
            <Text style={{ backgroundColor: colors.free }}>{formatDuration(sum.leak)}이 샜어요</Text>
          ) : (
            <Text style={{ backgroundColor: colors.fixed }}>{formatDuration(sum.todo)}을 할 일에 썼어요</Text>
          )}
        </Text>
      </View>
      <SplitBar
        parts={[
          { label: '할 일', value: sum.todo, color: colors.ink },
          { label: '길어진 고정 일정', value: sum.fixed, color: colors.fixed },
          { label: '계획에 없던 일', value: sum.leak, color: colors.free },
          { label: '미기록', value: sum.unrecorded, color: colors.sleep },
        ].map((part) => ({ ...part, text: formatDuration(part.value) }))}
      />
      <Section title="계획과 실제 나란히 보기" hint="요일마다 왼쪽이 PLAN, 오른쪽이 DO예요.">
        <WeekGrid mode="compare" days={days} sleep={me} todos={week.todos} categories={categories} today={now.date} />
      </Section>
      {sum.leaks.length ? (
        <Section title="시간이 많이 샌 구간">
          <View>
            {sum.leaks.slice(0, 3).map((leak) => (
              <View key={`${leak.date}-${leak.start}`} style={reportStyles.line}>
                <Text style={reportStyles.lineText}>
                  {dayName(dayOfWeek(leak.date))} {formatTime(leak.start)}~{formatTime(leak.end)} {leak.title}
                </Text>
                <Text style={styles.leak}>{formatDuration(leak.end - leak.start)}</Text>
              </View>
            ))}
          </View>
        </Section>
      ) : null}
      {times.length ? (
        <Section title="영역별 시간" hint={counts.total ? countText.filter(Boolean).join(', ') : undefined}>
          {times.map(({ categoryId, plan, actual }) => (
            <View key={String(categoryId)} style={styles.category}>
              <CategoryTag categories={categories} id={categoryId} />
              <View style={styles.bars}>
                <BarLine label="PLAN" value={plan} max={longest} color={colors.paper} outlined />
                <BarLine label="DO" value={actual} max={longest} color={categoryColor(categories, categoryId)} />
              </View>
            </View>
          ))}
        </Section>
      ) : null}
      <ReflectionField
        key={week.startDate}
        title="한 주 돌아보기"
        placeholder="다음 주에 바꿔볼 점을 적어보세요"
        week={week}
        period="WEEK"
        startDate={week.startDate}
      />
      {planNext}
    </View>
  );
}

function BarLine({ label, value, max, color, outlined }: { label: string; value: number; max: number; color: string; outlined?: boolean }) {
  return (
    <View style={styles.barLine}>
      <Text style={styles.barLabel}>{label}</Text>
      <Bar value={value} max={max} color={color} outlined={outlined} />
      <Text style={styles.barValue}>{formatDuration(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  leak: { backgroundColor: colors.free, paddingHorizontal: 8, paddingVertical: 2, fontSize: 15, fontWeight: '700', color: colors.ink },
  category: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bars: { flex: 1, gap: 4 },
  barLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barLabel: { width: 36, fontSize: 12, color: colors.sub },
  barValue: { width: 84, fontSize: 13, color: colors.ink },
});
