import { planDay, rangeOf, type DayPlan, type Period, type Sleep } from '@/lib/plan';
import { MINUTES_PER_DAY, type TimeRange } from '@/lib/planner-day';
import { dayOfWeek, totalMinutes, weekStartOf } from '@/lib/week';

/** 지금의 플래너 날짜와 새벽 3시부터 지난 분. 아직 오지 않은 시간은 통계에서 뺀다. */
export type Now = { date: string; offset: number };

/** 그날 이미 지나간 끝 시각. */
export const elapsedUntil = (date: string, now: Now) =>
  date < now.date ? MINUTES_PER_DAY : date === now.date ? now.offset : 0;

export function intersect(ranges: TimeRange[], other: TimeRange): TimeRange[] {
  return ranges
    .map(({ start, end }) => ({ start: Math.max(start, other.start), end: Math.min(end, other.end) }))
    .filter(({ start, end }) => start < end);
}

export type Leak = { date: string; title: string } & TimeRange;
export type Summary = {
  /** 지나간 가용 시간. 아래 네 값의 합과 같다. */
  available: number;
  todo: number;
  /** 고정 일정이 길어져 가용 시간을 쓴 만큼. */
  fixed: number;
  leak: number;
  unrecorded: number;
  leaks: Leak[];
};

/** 지나간 가용 시간을 실제로 무엇에 썼는지 나눈다. */
export function summarize(days: DayPlan[], now: Now): Summary {
  const sum: Summary = { available: 0, todo: 0, fixed: 0, leak: 0, unrecorded: 0, leaks: [] };
  for (const day of days) {
    const available = intersect(day.available, { start: 0, end: elapsedUntil(day.date, now) });
    sum.available += totalMinutes(available);
    for (const record of day.records) {
      const used = intersect(available, rangeOf(record));
      const minutes = totalMinutes(used);
      if (record.kind === 'OTHER') {
        sum.leak += minutes;
        sum.leaks.push(...used.map((slot) => ({ date: day.date, title: record.title, ...slot })));
      } else {
        sum[record.kind === 'TODO' ? 'todo' : 'fixed'] += minutes;
      }
    }
  }
  sum.unrecorded = sum.available - sum.todo - sum.fixed - sum.leak;
  sum.leaks.sort((a, b) => b.end - b.start - (a.end - a.start) || a.date.localeCompare(b.date) || a.start - b.start);
  return sum;
}

/** 이미 끝났어야 하는, 배치한 할 일. */
const dueBlocks = (days: DayPlan[], now: Now) =>
  days.flatMap((day) => day.blocks.filter((block) => block.endMinute <= elapsedUntil(day.date, now)));

export function countStatus(days: DayPlan[], now: Now) {
  const due = dueBlocks(days, now);
  const count = (status: string) => due.filter((block) => block.status === status).length;
  return { total: due.length, done: count('DONE'), partial: count('PARTIAL'), missed: count('MISSED'), unmarked: count('NONE') };
}

export type CategoryTime = { categoryId: number | null; plan: number; actual: number };

/** 영역별로 지금까지 계획한 시간과 실제로 쓴 시간. 둘 다 없는 영역은 뺀다. */
export function categoryTimes(days: DayPlan[], period: Period, now: Now): CategoryTime[] {
  const times = new Map<number | null, CategoryTime>();
  const at = (categoryId: number | null) => {
    const time = times.get(categoryId) ?? { categoryId, plan: 0, actual: 0 };
    times.set(categoryId, time);
    return time;
  };
  for (const block of dueBlocks(days, now)) {
    at(period.todos.find((todo) => todo.id === block.todoId)?.categoryId ?? null).plan += block.endMinute - block.startMinute;
  }
  for (const record of days.flatMap((day) => day.records)) {
    if (record.kind === 'TODO') {
      at(record.categoryId).actual += record.endMinute - record.startMinute;
    }
  }
  return [...times.values()].sort((a, b) => (a.categoryId ?? Infinity) - (b.categoryId ?? Infinity));
}

export type WeekRate = { start: string; total: number; done: number };

/** 달 안의 날만 주 단위로 묶은 완료 횟수. 계획이 없던 주는 total이 0이다. */
export function weeklyRates(days: DayPlan[], weekStartDay: number, now: Now): WeekRate[] {
  const weeks = new Map<string, DayPlan[]>();
  for (const day of days.filter(({ date }) => date <= now.date)) {
    const start = weekStartOf(day.date, weekStartDay);
    weeks.set(start, [...(weeks.get(start) ?? []), day]);
  }
  return [...weeks.values()].map((week) => {
    const { total, done } = countStatus(week, now);
    return { start: week[0].date, total, done };
  });
}

export const DAY_PARTS = [
  { label: '오전', start: 0, end: 540 },
  { label: '오후', start: 540, end: 900 },
  { label: '저녁', start: 900, end: 1080 },
  { label: '밤', start: 1080, end: MINUTES_PER_DAY },
];

/** 시간대(행)와 요일(열, 월요일부터)별로 샌 시간의 합. */
export function leakHeat(leaks: Leak[]): number[][] {
  return DAY_PARTS.map((part) =>
    Array.from({ length: 7 }, (_, i) =>
      totalMinutes(leaks.filter((leak) => dayOfWeek(leak.date) === i + 1).flatMap((leak) => intersect([leak], part))),
    ),
  );
}

export type Goal = { categoryId: number | null; done: number; target: number };

/** 영역별로 할 일의 목표 횟수와 완료한 횟수. */
export function goalRates(period: Period): Goal[] {
  const goals = new Map<number | null, Goal>();
  for (const { categoryId, doneCount, targetCount } of period.todos) {
    const goal = goals.get(categoryId) ?? { categoryId, done: 0, target: 0 };
    goal.done += Math.min(doneCount, targetCount);
    goal.target += targetCount;
    goals.set(categoryId, goal);
  }
  return [...goals.values()].sort((a, b) => (a.categoryId ?? Infinity) - (b.categoryId ?? Infinity));
}

export const planDays = (period: Period, sleep: Sleep, dates: string[]) => dates.map((date) => planDay(period, sleep, date));
