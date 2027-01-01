import type { Block, DoRecord, Period, RecordKind, Status, Todo } from '@/lib/plan';
import { categoryTimes, countStatus, goalRates, leakHeat, planDays, summarize, weeklyRates } from '@/lib/report';
import { addMonths, monthDates } from '@/lib/week';

const sleep = { sleepStartMinute: 1260, sleepEndMinute: 240 };
const record = (date: string, kind: RecordKind, start: number, end: number, categoryId: number | null = null): DoRecord => ({
  id: start,
  title: kind,
  kind,
  categoryId,
  date,
  startMinute: start,
  endMinute: end,
});
const block = (date: string, start: number, end: number, status: Status): Block => ({
  id: start,
  todoId: 1,
  title: '영어',
  date,
  startMinute: start,
  endMinute: end,
  status,
});
const todo = (id: number, categoryId: number | null, targetCount: number, doneCount: number): Todo => ({
  id,
  title: '영어',
  categoryId,
  important: false,
  targetCount,
  estimatedMinutes: null,
  placedCount: 0,
  doneCount,
});
// 2026-12-28은 월요일. 매주 월요일 오전 9시~오후 6시(360~900)에 업무가 있다.
const period: Period = {
  startDate: '2026-12-28',
  todos: [todo(1, 7, 3, 1), todo(2, 7, 1, 2), todo(3, null, 2, 0)],
  fixed: [{ id: 1, title: '업무', dayOfWeek: 1, date: null, startMinute: 360, endMinute: 900, validFrom: null, validUntil: null, externalId: null }],
  blocks: [
    block('2026-12-28', 900, 960, 'DONE'),
    block('2026-12-28', 960, 1020, 'MISSED'),
    block('2026-12-29', 300, 360, 'NONE'),
    block('2026-12-29', 700, 760, 'NONE'),
  ],
  checks: [],
  records: [
    record('2026-12-28', 'FIXED', 360, 930),
    record('2026-12-28', 'TODO', 930, 960, 7),
    record('2026-12-28', 'OTHER', 1050, 1320),
    record('2026-12-29', 'OTHER', 240, 300),
  ],
  reflections: [],
};
const now = { date: '2026-12-29', offset: 600 };
const days = planDays(period, sleep, ['2026-12-28', '2026-12-29', '2026-12-30']);

describe('주간 리포트', () => {
  it('지나간 가용 시간만 쓴 곳별로 나눈다', () => {
    const sum = summarize(days, now);
    // 월요일 120 + 360분, 화요일은 지금까지 360분
    expect(sum.available).toBe(840);
    expect({ todo: sum.todo, fixed: sum.fixed, leak: sum.leak, unrecorded: sum.unrecorded }).toEqual({
      todo: 30,
      fixed: 30,
      leak: 270,
      unrecorded: 510,
    });
    expect(sum.leaks.map(({ date, start, end }) => [date, start, end])).toEqual([
      ['2026-12-28', 1050, 1260],
      ['2026-12-29', 240, 300],
    ]);
  });

  it('아직 끝나지 않은 계획은 세지 않는다', () => {
    expect(countStatus(days, now)).toEqual({ total: 3, done: 1, partial: 0, missed: 1, unmarked: 1 });
    expect(categoryTimes(days, period, now)).toEqual([{ categoryId: 7, plan: 180, actual: 30 }]);
  });
});

describe('월간 통계', () => {
  it('달의 날짜를 찾는다', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(monthDates('2028-02')).toHaveLength(29);
  });

  it('달 안의 날만 주별로 묶고 앞으로의 주는 뺀다', () => {
    const month = planDays(period, sleep, monthDates('2026-12'));
    const rates = weeklyRates(month, 1, now);
    expect(rates.map(({ start }) => start)).toEqual(['2026-12-01', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(rates[4]).toEqual({ start: '2026-12-28', total: 3, done: 1 });
    expect(rates[0].total).toBe(0);
  });

  it('샌 시간을 요일과 시간대로 나눈다', () => {
    const heat = leakHeat(summarize(days, now).leaks);
    expect(heat[0][1]).toBe(60);
    expect(heat[2][0]).toBe(30);
    expect(heat[3][0]).toBe(180);
  });

  it('목표보다 많이 해도 다른 할 일의 부족을 메우지 않는다', () => {
    expect(goalRates(period)).toEqual([
      { categoryId: 7, done: 2, target: 4 },
      { categoryId: null, done: 0, target: 2 },
    ]);
  });
});
