import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { StepProps } from '@/components/plan/step-props';
import { Button } from '@/components/button';
import { categoryColor } from '@/components/category-choices';
import { Choices } from '@/components/choice';
import { DayTimeline } from '@/components/day-timeline';
import { ErrorText } from '@/components/error-text';
import { colors, radius } from '@/constants/theme';
import { api } from '@/lib/api';
import { minutesFor, planDay, remaining, unplacedTodos } from '@/lib/plan';
import { formatPlannerDate, type TimeRange } from '@/lib/planner-day';
import { useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { dayName, dayOfWeek, formatDuration, totalMinutes, weekDates } from '@/lib/week';

/** STEP 4. 할 일을 고른 뒤 빈 시간을 누르면 그 시간의 처음에 넣는다. */
export function StepPlace({ me, week, categories, today }: StepProps) {
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const dates = weekDates(week.startDate);
  const [date, setDate] = useState(dates.includes(today) ? today : dates[0]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const unplaced = unplacedTodos(week.todos);
  const selected = unplaced.find((todo) => todo.id === selectedId) ?? unplaced[0];
  const day = planDay(week, me, date);

  const place = (slot: TimeRange) =>
    submit(async () => {
      await api('POST', '/api/plan-blocks', {
        todoId: selected.id,
        date,
        startMinute: slot.start,
        endMinute: Math.min(slot.end, slot.start + minutesFor(selected)),
      });
      await refreshPlan();
    });

  return (
    <>
      <Choices
        fill
        options={dates.map((value) => {
          const free = totalMinutes(planDay(week, me, value).free);
          return { value, label: dayName(dayOfWeek(value)), detail: free < 60 ? `${free}분` : `${Math.floor(free / 60)}시간` };
        })}
        selected={(value) => value === date}
        onPress={setDate}
      />
      <View style={styles.unplaced}>
        <Text accessibilityRole="header" style={styles.heading}>
          {unplaced.length ? '아직 배치하지 않은 일' : '모든 할 일을 배치했어요'}
        </Text>
        {unplaced.length ? <Text style={styles.hint}>할 일을 고른 뒤 아래의 빈 시간을 누르세요.</Text> : null}
        {unplaced.map((todo) => {
          const on = todo.id === selected?.id;
          return (
            <Pressable
              key={todo.id}
              accessibilityRole="radio"
              accessibilityLabel={`${todo.important ? '중요, ' : ''}${todo.title}, ${remaining(todo)}회 남음`}
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => setSelectedId(todo.id)}
              style={[styles.todo, on && styles.selected]}>
              <View style={[styles.swatch, { backgroundColor: categoryColor(categories, todo.categoryId) }]} />
              <Text style={styles.title}>
                {todo.important ? '★ ' : ''}
                {todo.title}
              </Text>
              <Text style={styles.hint}>
                {formatDuration(minutesFor(todo))} · {remaining(todo)}회 남음
              </Text>
            </Pressable>
          );
        })}
        {selected ? (
          <Button
            kind="plain"
            label="고른 할 일 고치기 · 다음 주로 미루기"
            onPress={() => router.push({ pathname: '/todo', params: { week: week.startDate, id: selected.id } })}
          />
        ) : null}
      </View>
      <ErrorText message={error} />
      <Text accessibilityRole="header" style={styles.heading}>
        {formatPlannerDate(date)}
      </Text>
      <DayTimeline
        day={day}
        todos={week.todos}
        categories={categories}
        placing={selected?.title}
        onPressFree={busy ? undefined : place}
        onPressBlock={(block) => router.push({ pathname: '/block', params: { week: week.startDate, id: block.id } })}
      />
      <Text style={styles.hint}>배치한 일을 누르면 시간을 바꾸거나 뺄 수 있어요.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  unplaced: { gap: 6, backgroundColor: colors.ground, borderRadius: radius.button, padding: 12 },
  heading: { fontSize: 15, fontWeight: '700', color: colors.ink },
  hint: { fontSize: 13, lineHeight: 19, color: colors.sub },
  todo: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  selected: { borderColor: colors.ink },
  swatch: { width: 14, height: 14, borderRadius: 3 },
  title: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.ink },
});
