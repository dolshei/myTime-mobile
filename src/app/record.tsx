import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { recordColor, todoColor } from '@/components/category-choices';
import { Choices } from '@/components/choice';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { TimeRangePicker } from '@/components/time-range-picker';
import { colors } from '@/constants/theme';
import { api, type Category, type Member } from '@/lib/api';
import { goBack } from '@/lib/navigation';
import { DEFAULT_MINUTES, planDay, rangeOf, suggestRecordTime, type DoRecord, type Week } from '@/lib/plan';
import { formatPlannerDate, isValidRange, offsetOf, plannerDateOf, type TimeRange } from '@/lib/planner-day';
import { elapsedUntil } from '@/lib/report';
import { useMe, usePlan, useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { weekStartOf } from '@/lib/week';

/** 실제로 보낸 시간을 더하거나 고친다. start는 오늘 화면에서 누른 빈 시간이다. */
export default function RecordScreen() {
  const { date, id, start } = useLocalSearchParams<{ date: string; id?: string; start?: string }>();
  const me = useMe();
  const { data, error, retry } = usePlan(me.data && weekStartOf(date, me.data.weekStartDay));
  if (!data) {
    return <LoadState error={error} retry={retry} />;
  }
  return (
    <RecordForm
      {...data}
      date={date}
      record={data.week.records.find((item) => String(item.id) === id)}
      pressedStart={start ? Number(start) : undefined}
    />
  );
}

type FormProps = { me: Member; categories: Category[]; week: Week; date: string; record?: DoRecord; pressedStart?: number };
type Area = Pick<DoRecord, 'kind' | 'categoryId'>;
const keyOf = ({ kind, categoryId }: Area) => `${kind}:${categoryId ?? ''}`;

function RecordForm({ me, categories, week, date, record, pressedStart }: FormProps) {
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const day = planDay(week, me, date);
  const [title, setTitle] = useState(record?.title ?? '');
  const [area, setArea] = useState<Area | null>(record ?? null);
  const [time, setTime] = useState<TimeRange>(() => {
    if (record) {
      return rangeOf(record);
    }
    if (pressedStart === undefined) {
      const now = new Date();
      return suggestRecordTime(day, me, elapsedUntil(date, { date: plannerDateOf(now), offset: offsetOf(now) }));
    }
    const next = Math.min(1440, ...day.records.map((item) => item.startMinute).filter((minute) => minute > pressedStart));
    return { start: pressedStart, end: Math.min(next, pressedStart + DEFAULT_MINUTES) };
  });

  const plans = [
    ...day.fixed.map((item) => ({ ...item, key: `f${item.id}`, color: colors.fixed as string, area: { kind: 'FIXED', categoryId: null } as Area })),
    ...day.blocks.map((item) => ({
      ...item,
      key: `b${item.id}`,
      color: todoColor(categories, week.todos, item.todoId),
      area: { kind: 'TODO', categoryId: week.todos.find((todo) => todo.id === item.todoId)?.categoryId ?? null } as Area,
    })),
  ].sort((a, b) => a.startMinute - b.startMinute);
  const areas: { label: string; area: Area }[] = [
    ...categories.map(({ id, name }) => ({ label: name, area: { kind: 'TODO', categoryId: id } as Area })),
    { label: '영역 없음', area: { kind: 'TODO', categoryId: null } },
    { label: '고정 일정', area: { kind: 'FIXED', categoryId: null } },
    { label: '계획에 없던 일', area: { kind: 'OTHER', categoryId: null } },
  ];

  const pick = (key: string) => {
    const plan = plans.find((item) => item.key === key);
    if (plan) {
      setTitle(plan.title);
      setArea(plan.area);
      // 빈 시간을 직접 눌러 왔거나 고치는 중이면 이미 맞춘 시간을 지킨다.
      if (!record && pressedStart === undefined) {
        setTime(rangeOf(plan));
      }
    }
  };
  const finish = (action: () => Promise<unknown>) =>
    submit(async () => {
      await action();
      goBack();
      await refreshPlan();
    });
  const save = () =>
    finish(() =>
      api(record ? 'PUT' : 'POST', record ? `/api/do-records/${record.id}` : '/api/do-records', {
        title,
        kind: area?.kind,
        categoryId: area?.categoryId ?? null,
        date,
        startMinute: time.start,
        endMinute: time.end,
      }),
    );

  return (
    <FormScreen
      title={record ? '실제 시간 고치기' : '실제 시간 기록'}
      description={formatPlannerDate(date)}
      onBack={goBack}
      footer={
        <>
          <ErrorText message={error} />
          <Button label="저장" busy={busy} disabled={!title.trim() || !area || !isValidRange(time)} onPress={save} />
          {record ? (
            <Button
              kind="plain"
              label="기록 삭제"
              disabled={busy}
              onPress={() => finish(() => api('DELETE', `/api/do-records/${record.id}`))}
            />
          ) : null}
        </>
      }>
      {plans.length && !record ? (
        <Section title="계획에서 고르기">
          <Choices
            options={plans.map(({ key, title: label, color }) => ({ value: key, label, color }))}
            selected={(key) => plans.some((item) => item.key === key && item.title === title && !!area && keyOf(item.area) === keyOf(area))}
            onPress={pick}
          />
        </Section>
      ) : null}
      <TextField label="무엇을 했나요?" value={title} onChangeText={setTitle} maxLength={100} placeholder="예: 유튜브" />
      <Section title="어디에 쓴 시간인가요?">
        <Choices
          options={areas.map((item) => ({ value: keyOf(item.area), label: item.label, color: recordColor(categories, item.area) }))}
          selected={(key) => !!area && key === keyOf(area)}
          onPress={(key) => setArea(areas.find((item) => keyOf(item.area) === key)?.area ?? null)}
        />
      </Section>
      <Section title="몇 시부터 몇 시까지 했나요?">
        <TimeRangePicker value={time} onChange={setTime} />
      </Section>
    </FormScreen>
  );
}
