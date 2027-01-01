import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Choices } from '@/components/choice';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { TextField } from '@/components/text-field';
import { TimeRangePicker } from '@/components/time-range-picker';
import { api } from '@/lib/api';
import { goBack } from '@/lib/navigation';
import { groupFixed, type FixedGroup } from '@/lib/plan';
import { isValidRange, toOffset } from '@/lib/planner-day';
import { usePlan, useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { dayName, dayOfMonth, dayOfWeek, weekDates } from '@/lib/week';

const DEFAULT_TIME = {
  start: toOffset({ meridiem: 'am', hour: 9, minute: 0 }),
  end: toOffset({ meridiem: 'pm', hour: 6, minute: 0 }),
};

export default function FixedScreen() {
  const { week, id } = useLocalSearchParams<{ week: string; id?: string }>();
  const { data, error, retry } = usePlan(week);
  if (!data) {
    return <LoadState error={error} retry={retry} />;
  }
  return <FixedForm week={week} group={groupFixed(data.week.fixed).find(({ ids }) => ids.includes(Number(id)))} />;
}

function FixedForm({ week, group }: { week: string; group?: FixedGroup }) {
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const dates = weekDates(week);
  const [title, setTitle] = useState(group?.title ?? '');
  const [weekly, setWeekly] = useState(!group?.date);
  const [days, setDays] = useState(group?.days ?? []);
  const [date, setDate] = useState(group?.date ?? null);
  const [time, setTime] = useState(group ? { start: group.start, end: group.end } : DEFAULT_TIME);

  const finish = (action: () => Promise<unknown>) =>
    submit(async () => {
      await action();
      goBack();
      await refreshPlan();
    });
  const ready = title.trim() && (weekly ? days.length > 0 : date) && isValidRange(time);

  return (
    <FormScreen
      title={group ? '고정 시간 고치기' : '고정 시간 추가'}
      onBack={goBack}
      footer={
        <>
          <ErrorText message={error} />
          <Button
            label={group ? '저장' : '추가'}
            busy={busy}
            disabled={!ready}
            onPress={() =>
              finish(() =>
                api('POST', '/api/fixed-schedules', {
                  title,
                  ...(weekly ? { daysOfWeek: days } : { date }),
                  startMinute: time.start,
                  endMinute: time.end,
                  replaceIds: group?.ids ?? [],
                }),
              )
            }
          />
          {group ? (
            <Button
              kind="plain"
              label="고정 시간 삭제"
              disabled={busy}
              onPress={() => finish(() => api('DELETE', `/api/fixed-schedules?ids=${group.ids.join(',')}`))}
            />
          ) : null}
        </>
      }>
      <TextField label="일정" value={title} onChangeText={setTitle} maxLength={100} placeholder="예: 출근" autoFocus={!group} />
      <Section title="언제 있나요?">
        <Choices
          options={[
            { value: 1, label: '매주 반복' },
            { value: 0, label: '이번 한 번만' },
          ]}
          selected={(value) => Boolean(value) === weekly}
          onPress={(value) => setWeekly(Boolean(value))}
        />
        {weekly ? (
          <Choices
            fill
            options={dates.map((day) => ({ value: dayOfWeek(day), label: dayName(dayOfWeek(day)) }))}
            selected={(day) => days.includes(day)}
            onPress={(day) => setDays(days.includes(day) ? days.filter((other) => other !== day) : [...days, day])}
          />
        ) : (
          <Choices
            fill
            options={dates.map((day) => ({ value: day, label: dayName(dayOfWeek(day)), detail: String(dayOfMonth(day)) }))}
            selected={(day) => day === date}
            onPress={setDate}
          />
        )}
      </Section>
      <Section title="몇 시부터 몇 시까지인가요?">
        <TimeRangePicker value={time} onChange={setTime} />
      </Section>
    </FormScreen>
  );
}
