import { groupFixed, nextStatus, planDay, suggestRecordTime, unplacedTodos, visibleRange, type Fixed, type Todo, type Week } from '@/lib/plan';
import {
  addDays,
  dayOfWeek,
  formatDays,
  formatDuration,
  formatWeek,
  freeRanges,
  sleepRanges,
  totalMinutes,
  weekDates,
  weekStartOf,
} from '@/lib/week';

const midnightToSeven = { sleepStartMinute: 1260, sleepEndMinute: 240 };
const fixed = (id: number, title: string, day: number | null, start: number, end: number, date: string | null = null): Fixed => ({
  id,
  title,
  dayOfWeek: day,
  date,
  startMinute: start,
  endMinute: end,
  validFrom: null,
  validUntil: null,
  externalId: null,
});
const todo = (id: number, over: Partial<Todo> = {}): Todo => ({
  id,
  title: `할 일 ${id}`,
  categoryId: null,
  important: false,
  targetCount: 1,
  estimatedMinutes: null,
  placedCount: 0,
  doneCount: 0,
  ...over,
});
const week = (over: Partial<Week> = {}): Week => ({ startDate: '2026-12-28', todos: [], fixed: [], blocks: [], checks: [], records: [], reflections: [], ...over });

describe('한 주의 날짜', () => {
  it('해를 넘겨도 이어진다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(weekDates('2026-12-28')[6]).toBe('2027-01-03');
    expect(formatWeek('2026-12-28')).toBe('12월 28일~1월 3일');
  });

  it('시작 요일에 맞춰 한 주를 찾는다', () => {
    expect(dayOfWeek('2027-01-03')).toBe(7);
    expect(weekStartOf('2026-12-30', 1)).toBe('2026-12-28');
    expect(weekStartOf('2026-12-30', 7)).toBe('2026-12-27');
    expect(weekStartOf('2026-12-30', 3)).toBe('2026-12-30');
  });

  it('요일과 길이를 짧게 쓴다', () => {
    expect(formatDays([5, 1, 2, 3, 4])).toBe('월~금');
    expect(formatDays([3, 1])).toBe('월·수');
    expect(formatDays([1, 2, 3, 4, 5, 6, 7])).toBe('매일');
    expect([90, 60, 30, 0].map(formatDuration)).toEqual(['1시간 30분', '1시간', '30분', '0분']);
  });
});

describe('가용 시간', () => {
  it('밤을 걸친 수면과 낮잠 시간대를 모두 다룬다', () => {
    expect(sleepRanges(1260, 240)).toEqual([
      { start: 0, end: 240 },
      { start: 1260, end: 1440 },
    ]);
    expect(sleepRanges(60, 480)).toEqual([{ start: 60, end: 480 }]);
    expect(sleepRanges(1200, 0)).toEqual([{ start: 1200, end: 1440 }]);
  });

  it('겹치거나 순서가 섞인 일정을 빼고 남은 시간을 찾는다', () => {
    expect(freeRanges([])).toEqual([{ start: 0, end: 1440 }]);
    expect(
      freeRanges([
        { start: 600, end: 700 },
        { start: 0, end: 300 },
        { start: 650, end: 660 },
        { start: 700, end: 1440 },
      ]),
    ).toEqual([{ start: 300, end: 600 }]);
  });

  it('수면, 고정 일정, 배치한 일을 차례로 뺀다', () => {
    const plan = week({
      fixed: [fixed(1, '업무', 2, 360, 900), fixed(2, '업무', 3, 360, 900), fixed(3, '병원', null, 960, 1020, '2026-12-29')],
      blocks: [{ id: 1, todoId: 1, title: 'AI 강의', date: '2026-12-29', startMinute: 1020, endMinute: 1080, status: 'NONE' }],
    });
    const day = planDay(plan, midnightToSeven, '2026-12-29');
    expect(day.fixed).toHaveLength(2);
    expect(totalMinutes(day.available)).toBe(1020 - 540 - 60);
    expect(day.free).toEqual([
      { start: 240, end: 360 },
      { start: 900, end: 960 },
      { start: 1080, end: 1260 },
    ]);
  });

  it('자는 시간은 접되 그 시간의 일정은 보여준다', () => {
    const days = [planDay(week(), midnightToSeven, '2026-12-29')];
    expect(visibleRange(days, midnightToSeven)).toEqual({ start: 240, end: 1260 });
    const early = [planDay(week({ fixed: [fixed(1, '새벽 배송', 2, 130, 200)] }), midnightToSeven, '2026-12-29')];
    expect(visibleRange(early, midnightToSeven)).toEqual({ start: 120, end: 1260 });
  });
});

describe('목록 정리', () => {
  it('같은 고정 일정을 한 줄로 묶는다', () => {
    const groups = groupFixed([fixed(1, '업무', 1, 360, 900), fixed(2, '업무', 2, 360, 900), fixed(3, '업무', 3, 360, 800)]);
    expect(groups.map(({ ids, days }) => ({ ids, days }))).toEqual([
      { ids: [1, 2], days: [1, 2] },
      { ids: [3], days: [3] },
    ]);
  });

  it('남은 할 일을 중요한 순서로 보여준다', () => {
    const todos = [todo(1), todo(2, { important: true }), todo(3, { placedCount: 1 }), todo(4, { important: true })];
    expect(unplacedTodos(todos).map(({ id }) => id)).toEqual([2, 4, 1]);
  });
});

describe('기록', () => {
  it('고친 반복 일정은 정해진 기간에만 보인다', () => {
    const plan = week({
      fixed: [
        { ...fixed(1, '업무', 1, 360, 900), validUntil: '2026-12-27' },
        { ...fixed(2, '근무', 1, 420, 900), validFrom: '2026-12-28' },
      ],
    });
    expect(planDay(plan, midnightToSeven, '2026-12-21').fixed.map(({ id }) => id)).toEqual([1]);
    expect(planDay(plan, midnightToSeven, '2026-12-28').fixed.map(({ id }) => id)).toEqual([2]);
  });

  it('완료 표시는 네 번 누르면 처음으로 돌아온다', () => {
    expect(['NONE', 'DONE', 'PARTIAL', 'MISSED'].map((s) => nextStatus(s as 'NONE'))).toEqual(['DONE', 'PARTIAL', 'MISSED', 'NONE']);
  });

  it('새 기록은 마지막 기록 다음부터 지금을 넘지 않게 맞춘다', () => {
    const on = (end?: number) =>
      planDay(
        week({
          records: end
            ? [{ id: 1, title: '업무', kind: 'FIXED', categoryId: null, date: '2026-12-29', startMinute: 360, endMinute: end }]
            : [],
        }),
        midnightToSeven,
        '2026-12-29',
      );
    expect(suggestRecordTime(on(), midnightToSeven, 600)).toEqual({ start: 240, end: 300 });
    expect(suggestRecordTime(on(900), midnightToSeven, 935)).toEqual({ start: 900, end: 930 });
    expect(suggestRecordTime(on(900), midnightToSeven, 700)).toEqual({ start: 900, end: 910 });
    expect(suggestRecordTime(on(1440), midnightToSeven, 1440)).toEqual({ start: 1430, end: 1440 });
  });
});
