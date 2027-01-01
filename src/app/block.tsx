import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { Choices } from '@/components/choice';
import { EmptyState } from '@/components/empty-state';
import { ErrorText } from '@/components/error-text';
import { FormScreen } from '@/components/form-screen';
import { LoadState } from '@/components/load-state';
import { Section } from '@/components/section';
import { TimeRangePicker } from '@/components/time-range-picker';
import { api } from '@/lib/api';
import { goBack } from '@/lib/navigation';
import type { Block } from '@/lib/plan';
import { isValidRange } from '@/lib/planner-day';
import { usePlan, useRefreshPlan } from '@/lib/queries';
import { useSubmit } from '@/lib/use-submit';
import { dayName, dayOfMonth, dayOfWeek, weekDates } from '@/lib/week';

/** 배치한 할 일의 날짜와 시간을 고친다. */
export default function BlockScreen() {
  const { week, id } = useLocalSearchParams<{ week: string; id: string }>();
  const { data, error, retry } = usePlan(week);
  const block = data?.week.blocks.find((item) => String(item.id) === id);
  if (!data) {
    return <LoadState error={error} retry={retry} />;
  }
  return block ? (
    <BlockForm week={week} block={block} />
  ) : (
    <FormScreen title="배치한 시간" onBack={goBack}>
      <EmptyState title="찾을 수 없어요" description="이미 계획에서 뺀 일이에요." />
    </FormScreen>
  );
}

function BlockForm({ week, block }: { week: string; block: Block }) {
  const refreshPlan = useRefreshPlan();
  const { busy, error, submit } = useSubmit();
  const [date, setDate] = useState(block.date);
  const [time, setTime] = useState({ start: block.startMinute, end: block.endMinute });

  const finish = (action: () => Promise<unknown>) =>
    submit(async () => {
      await action();
      goBack();
      await refreshPlan();
    });

  return (
    <FormScreen
      title={block.title}
      onBack={goBack}
      footer={
        <>
          <ErrorText message={error} />
          <Button
            label="시간 바꾸기"
            busy={busy}
            disabled={!isValidRange(time)}
            onPress={() =>
              finish(() => api('PUT', `/api/plan-blocks/${block.id}`, { date, startMinute: time.start, endMinute: time.end }))
            }
          />
          <Button
            kind="plain"
            label="계획에서 빼기"
            disabled={busy}
            onPress={() => finish(() => api('DELETE', `/api/plan-blocks/${block.id}`))}
          />
        </>
      }>
      <Section title="무슨 요일에 할까요?">
        <Choices
          fill
          options={weekDates(week).map((day) => ({ value: day, label: dayName(dayOfWeek(day)), detail: String(dayOfMonth(day)) }))}
          selected={(day) => day === date}
          onPress={setDate}
        />
      </Section>
      <Section title="몇 시부터 몇 시까지 할까요?">
        <TimeRangePicker value={time} onChange={setTime} />
      </Section>
    </FormScreen>
  );
}
