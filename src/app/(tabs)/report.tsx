import { router, useLocalSearchParams } from 'expo-router';

import { Choices } from '@/components/choice';
import { PeriodArrows } from '@/components/icon-button';
import { LoadState } from '@/components/load-state';
import { MonthReport } from '@/components/report/month-report';
import { WeekReport } from '@/components/report/week-report';
import { Screen } from '@/components/screen';
import type { Category, Member } from '@/lib/api';
import { offsetOf, plannerDateOf } from '@/lib/planner-day';
import { useCategories, useMe, useMonth, usePlan } from '@/lib/queries';
import type { Now } from '@/lib/report';
import { addDays, addMonths, formatWeek, monthOf, weekStartOf } from '@/lib/week';

type View = 'week' | 'month';

export default function ReportScreen() {
  const { view = 'week' } = useLocalSearchParams<{ view?: View }>();
  const me = useMe();
  const categories = useCategories();
  if (!me.data || !categories.data) {
    return (
      <LoadState
        error={me.error ?? categories.error}
        retry={() => {
          me.refetch();
          categories.refetch();
        }}
      />
    );
  }
  const date = new Date();
  const props = { me: me.data, categories: categories.data, now: { date: plannerDateOf(date), offset: offsetOf(date) } };
  return view === 'month' ? <Monthly {...props} /> : <Weekly {...props} />;
}

type Props = { me: Member; categories: Category[]; now: Now };

function Weekly({ me, now }: Props) {
  const params = useLocalSearchParams<{ week?: string }>();
  const current = weekStartOf(now.date, me.weekStartDay);
  const start = params.week ?? current;
  const { data, error, retry } = usePlan(start);
  return (
    <Screen
      eyebrow={start === current ? '이번 주 리포트' : start === addDays(current, -7) ? '지난주 리포트' : '주간 리포트'}
      title={formatWeek(start)}
      action={<PeriodArrows unit="주" onMove={(step) => router.setParams({ week: addDays(start, step * 7) })} />}>
      <ViewChoice value="week" />
      {data ? <WeekReport {...data} now={now} /> : <LoadState error={error} retry={retry} />}
    </Screen>
  );
}

function Monthly({ me, categories, now }: Props) {
  const params = useLocalSearchParams<{ month?: string }>();
  const key = params.month ?? monthOf(now.date);
  const month = useMonth(key);
  const previous = useMonth(addMonths(key, -1));
  const [year, number] = key.split('-').map(Number);
  return (
    <Screen
      eyebrow="월간 통계"
      title={`${year === Number(now.date.slice(0, 4)) ? '' : `${year}년 `}${number}월`}
      action={<PeriodArrows unit="달" onMove={(step) => router.setParams({ month: addMonths(key, step) })} />}>
      <ViewChoice value="month" />
      {month.data && previous.data ? (
        <MonthReport me={me} categories={categories} month={month.data} previous={previous.data} now={now} />
      ) : (
        <LoadState
          error={month.error ?? previous.error}
          retry={() => {
            month.refetch();
            previous.refetch();
          }}
        />
      )}
    </Screen>
  );
}

function ViewChoice({ value }: { value: View }) {
  return (
    <Choices<View>
      fill
      options={[
        { value: 'week', label: '주간' },
        { value: 'month', label: '월간' },
      ]}
      selected={(view) => view === value}
      onPress={(view) => router.setParams({ view })}
    />
  );
}
