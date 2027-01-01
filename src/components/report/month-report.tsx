import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { categoryColor } from '@/components/category-choices';
import { Bar, HeatTable, RateColumns } from '@/components/charts';
import { EmptyState } from '@/components/empty-state';
import { CategoryTag, reportStyles, Tag } from '@/components/report/shared';
import { Section } from '@/components/section';
import { colors } from '@/constants/theme';
import type { Category, Member } from '@/lib/api';
import type { Period } from '@/lib/plan';
import { categoryTimes, DAY_PARTS, goalRates, leakHeat, planDays, summarize, weeklyRates, type Now } from '@/lib/report';
import { DAY_NAMES, dayOfMonth, formatDuration, monthDates, monthOf } from '@/lib/week';

type Props = { me: Member; categories: Category[]; month: Period; previous: Period; now: Now };

export function MonthReport({ me, categories, month, previous, now }: Props) {
  if (!month.records.length && !month.blocks.length) {
    return <EmptyState title="이 달의 기록이 아직 없어요" description="한 주를 계획하고 실제 시간을 기록하면 한 달의 변화를 보여드려요." />;
  }
  const dates = monthDates(monthOf(month.startDate));
  const ongoing = dates.includes(now.date);
  const days = planDays(month, me, dates);
  // 이번 달은 아직 끝나지 않았으므로 지난달도 같은 날짜까지만 비교한다.
  const previousDates = monthDates(monthOf(previous.startDate)).filter((date) => !ongoing || dayOfMonth(date) <= dayOfMonth(now.date));
  const previousDays = planDays(previous, me, previousDates);

  const rates = weeklyRates(days, me.weekStartDay, now).map(({ start, total, done }) => ({
    label: `${dayOfMonth(start)}일~`,
    rate: total ? Math.round((done / total) * 100) : null,
  }));
  const known = rates.filter((item) => item.rate !== null).map((item) => item.rate as number);
  const [first, last] = [known[0], known[known.length - 1]];
  const sum = summarize(days, now);
  const previousLeak = summarize(previousDays, now).leak;
  const times = categoryTimes(days, month, now).filter(({ actual }) => actual > 0);
  const previousTimes = categoryTimes(previousDays, previous, now);
  const goals = goalRates(month);

  return (
    <View style={reportStyles.report}>
      <Text accessibilityRole="header" style={reportStyles.headline}>
        {known.length > 1 && first !== last ? (
          <>
            계획 완료율이{'\n'}
            <Text style={{ backgroundColor: last > first ? colors.fixed : colors.free }}>
              {first}%에서 {last}%로
            </Text>{' '}
            {last > first ? '올랐어요' : '내렸어요'}
          </>
        ) : known.length ? (
          <>
            계획 완료율은 <Text style={{ backgroundColor: colors.fixed }}>{last}%</Text>예요
          </>
        ) : (
          '아직 끝난 계획이 없어요'
        )}
      </Text>
      {known.length ? <RateColumns items={rates} /> : null}
      <Section
        title="영역별 사용 시간"
        hint={previous.records.length ? `지난달${ongoing ? ' 같은 기간' : ''}과 비교했어요.` : undefined}>
        <View>
          {times.map(({ categoryId, actual }) => (
            <TimeLine
              key={String(categoryId)}
              tag={<CategoryTag categories={categories} id={categoryId} />}
              minutes={actual}
              before={previous.records.length ? (previousTimes.find((item) => item.categoryId === categoryId)?.actual ?? 0) : null}
            />
          ))}
          <TimeLine
            tag={<Tag label="새는 시간" color={colors.free} />}
            minutes={sum.leak}
            before={previous.records.length ? previousLeak : null}
          />
        </View>
      </Section>
      {sum.leak ? (
        <Section title="자주 새는 요일과 시간" hint="색이 진할수록 새는 시간이 많아요.">
          <HeatTable
            columns={DAY_NAMES}
            rows={leakHeat(sum.leaks).map((values, i) => ({
              label: DAY_PARTS[i].label,
              values,
              describe: (day) => `${DAY_NAMES[day]}요일 ${DAY_PARTS[i].label} ${formatDuration(values[day])}`,
            }))}
          />
        </Section>
      ) : null}
      {goals.length ? (
        <Section title="횟수 목표 달성률" hint="이 달에 시작한 주의 할 일을 모았어요.">
          {goals.map(({ categoryId, done, target }) => (
            <View key={String(categoryId)} style={styles.goal}>
              <CategoryTag categories={categories} id={categoryId} />
              <View style={styles.track}>
                <Bar value={done} max={target} color={categoryColor(categories, categoryId)} outlined={categoryId === null} />
              </View>
              <Text style={styles.goalText}>
                <Text style={reportStyles.value}>{Math.round((done / target) * 100)}%</Text> {done}/{target}회
              </Text>
            </View>
          ))}
        </Section>
      ) : null}
    </View>
  );
}

function TimeLine({ tag, minutes, before }: { tag: ReactNode; minutes: number; before: number | null }) {
  const change = before === null ? 0 : minutes - before;
  return (
    <View style={reportStyles.line}>
      <View style={styles.fill}>{tag}</View>
      <Text style={reportStyles.value}>{formatDuration(minutes)}</Text>
      {before === null ? null : (
        <Text style={reportStyles.sub}>
          {change ? `${formatDuration(Math.abs(change))} ${change > 0 ? '늘었어요' : '줄었어요'}` : '그대로예요'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, flexDirection: 'row', backgroundColor: colors.ground },
  goalText: { width: 96, textAlign: 'right', fontSize: 13, color: colors.sub },
});
