import { MINUTES_PER_DAY, MINUTE_STEP, type TimeRange } from '@/lib/planner-day';
import { dayOfWeek, freeRanges, sleepRanges, totalMinutes, weekDates } from '@/lib/week';

export type Category = { id: number; name: string; color: string };
export type Sleep = { sleepStartMinute: number; sleepEndMinute: number };
/** onboarded는 처음 설정을 마쳤거나 건너뛰었는지를 뜻한다. */
export type Me = Sleep & { weekStartDay: number; onboarded: boolean };
export type Todo = {
  id: number;
  title: string;
  categoryId: number | null;
  important: boolean;
  targetCount: number;
  estimatedMinutes: number | null;
  placedCount: number;
  doneCount: number;
};
export type Fixed = {
  id: number;
  title: string;
  dayOfWeek: number | null;
  date: string | null;
  startMinute: number;
  endMinute: number;
  /** 반복 일정을 고치면 지난주까지의 일정은 validUntil로 끝나고 새 일정이 validFrom부터 시작한다. */
  validFrom: string | null;
  validUntil: string | null;
  /** Google 캘린더에서 가져온 일정의 식별자. */
  externalId: string | null;
};
export type Status = 'NONE' | 'DONE' | 'PARTIAL' | 'MISSED';
export type Block = {
  id: number;
  todoId: number;
  title: string;
  date: string;
  startMinute: number;
  endMinute: number;
  status: Status;
};
export type Check = { fixedId: number; date: string; status: Status };
/** OTHER는 계획에 없던 일이다. 가용 시간에 했다면 새는 시간으로 본다. */
export type RecordKind = 'TODO' | 'FIXED' | 'OTHER';
export type DoRecord = {
  id: number;
  title: string;
  kind: RecordKind;
  categoryId: number | null;
  date: string;
  startMinute: number;
  endMinute: number;
};
export type Reflection = { period: 'DAY' | 'WEEK'; startDate: string; content: string };
/** 한 주 또는 한 달의 계획과 기록. */
export type Period = {
  startDate: string;
  todos: Todo[];
  fixed: Fixed[];
  blocks: Block[];
  checks: Check[];
  records: DoRecord[];
  reflections: Reflection[];
};
export type Week = Period;

export type DayPlan = {
  date: string;
  fixed: Fixed[];
  blocks: Block[];
  records: DoRecord[];
  /** 수면과 고정 일정을 뺀 시간. 할 일을 배치해도 줄지 않는다. */
  available: TimeRange[];
  /** 배치한 할 일까지 뺀, 아직 비어 있는 시간. */
  free: TimeRange[];
};

export const DEFAULT_MINUTES = 60;
export const minutesFor = (todo: Todo) => todo.estimatedMinutes ?? DEFAULT_MINUTES;
export const remaining = (todo: Todo) => todo.targetCount - todo.placedCount;

export const rangeOf = (item: { startMinute: number; endMinute: number }): TimeRange => ({
  start: item.startMinute,
  end: item.endMinute,
});

export function isOn(item: Pick<Fixed, 'date' | 'dayOfWeek' | 'validFrom' | 'validUntil'>, date: string): boolean {
  return item.date
    ? item.date === date
    : item.dayOfWeek === dayOfWeek(date) &&
        (!item.validFrom || item.validFrom <= date) &&
        (!item.validUntil || date <= item.validUntil);
}

export function planDay(week: Period, sleep: Sleep, date: string): DayPlan {
  const fixed = week.fixed.filter((item) => isOn(item, date));
  const blocks = week.blocks.filter((block) => block.date === date);
  const unavailable = [...sleepRanges(sleep.sleepStartMinute, sleep.sleepEndMinute), ...fixed.map(rangeOf)];
  return {
    date,
    fixed,
    blocks,
    records: week.records.filter((record) => record.date === date),
    available: freeRanges(unavailable),
    free: freeRanges([...unavailable, ...blocks.map(rangeOf)]),
  };
}

export const planWeek = (week: Week, sleep: Sleep) => weekDates(week.startDate).map((date) => planDay(week, sleep, date));
export const availableMinutes = (days: DayPlan[]) => days.reduce((sum, day) => sum + totalMinutes(day.available), 0);

/** 중요한 일을 먼저, 그다음은 적은 순서대로. */
export function unplacedTodos(todos: Todo[]): Todo[] {
  return todos.filter((todo) => remaining(todo) > 0).sort((a, b) => Number(b.important) - Number(a.important) || a.id - b.id);
}

export type FixedGroup = { ids: number[]; title: string; days: number[]; date: string | null } & TimeRange;

/** 요일마다 저장된 같은 일정을 '업무 월~금'처럼 한 줄로 묶는다. */
export function groupFixed(fixed: Fixed[]): FixedGroup[] {
  const groups = new Map<string, FixedGroup>();
  for (const item of fixed) {
    const key = [item.title, item.startMinute, item.endMinute, item.date].join('|');
    const group = groups.get(key) ?? { ids: [], title: item.title, days: [], date: item.date, ...rangeOf(item) };
    group.ids.push(item.id);
    if (item.dayOfWeek) {
      group.days.push(item.dayOfWeek);
    }
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** 시간표에 그릴 구간. 모두 자는 앞뒤 시간은 접되, 그 시간에 일정이 있으면 펼친다. */
export function visibleRange(days: DayPlan[], sleep: Sleep): TimeRange {
  const awake = freeRanges(sleepRanges(sleep.sleepStartMinute, sleep.sleepEndMinute));
  const items = days.flatMap((day) => [...day.fixed, ...day.blocks, ...day.records].map(rangeOf)).concat(awake);
  const start = Math.min(...items.map((item) => item.start));
  const end = Math.max(...items.map((item) => item.end));
  return { start: Math.floor(start / 60) * 60, end: Math.ceil(end / 60) * 60 };
}

/** PLAN을 누를 때마다 완료, 일부, 미완료, 표시 없음 순서로 바뀐다. */
const STATUS_CYCLE: Status[] = ['NONE', 'DONE', 'PARTIAL', 'MISSED'];
export const nextStatus = (status: Status) => STATUS_CYCLE[(STATUS_CYCLE.indexOf(status) + 1) % STATUS_CYCLE.length];

export const checkOf = (period: Period, fixedId: number, date: string): Status =>
  period.checks.find((check) => check.fixedId === fixedId && check.date === date)?.status ?? 'NONE';

/** 새 기록의 처음 시간. 마지막 기록이 끝난 때부터 최대 한 시간이며, 지금을 넘지 않게 맞춘다. */
export function suggestRecordTime(day: DayPlan, sleep: Sleep, now: number): TimeRange {
  const awake = freeRanges(sleepRanges(sleep.sleepStartMinute, sleep.sleepEndMinute));
  const last = Math.max(awake[0]?.start ?? 0, ...day.records.map((record) => record.endMinute));
  const limit = Math.floor(now / MINUTE_STEP) * MINUTE_STEP;
  const end = Math.min(MINUTES_PER_DAY, limit > last ? Math.min(limit, last + DEFAULT_MINUTES) : last + MINUTE_STEP);
  return { start: Math.min(last, end - MINUTE_STEP), end };
}
