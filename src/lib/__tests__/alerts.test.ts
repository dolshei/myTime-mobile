import { dailyRecordOffset, planAlerts, toDate } from '@/lib/alerts';
import type { Block, Week } from '@/lib/plan';

const me = { sleepStartMinute: 1260, sleepEndMinute: 240, weekStartDay: 1 };
const on = { planStart: true, dailyRecord: true, weeklyPlan: true };
const off = { planStart: false, dailyRecord: false, weeklyPlan: false };
const block = (id: number, date: string, startMinute: number, status: Block['status'] = 'NONE'): Block => ({
  id,
  todoId: 1,
  title: `할 일 ${id}`,
  date,
  startMinute,
  endMinute: startMinute + 30,
  status,
});
const week = (startDate: string, over: Partial<Week> = {}): Week => ({
  startDate,
  todos: [],
  fixed: [],
  blocks: [],
  checks: [],
  records: [],
  reflections: [],
  ...over,
});
const today = '2026-12-30';
const now = new Date(2026, 11, 30, 12, 0);

describe('알림', () => {
  it('시작 10분 전에 알리고, 지났거나 완료로 표시한 일은 뺀다', () => {
    const weeks = [
      week('2026-12-28', {
        blocks: [block(1, today, 500), block(2, today, 900), block(3, today, 960, 'DONE'), block(4, '2026-12-31', 1290)],
        fixed: [
          { id: 1, title: '업무', dayOfWeek: 4, date: null, startMinute: 360, endMinute: 900, validFrom: null, validUntil: null, externalId: null },
          { id: 2, title: '치과', dayOfWeek: null, date: '2027-01-01', startMinute: 420, endMinute: 480, validFrom: null, validUntil: null, externalId: 'a' },
        ],
      }),
    ];
    const planned = planAlerts({ weeks, me, alerts: { ...off, planStart: true }, today, now });
    expect(planned.map(({ title, at }) => [title, at])).toEqual([
      ['할 일 2', new Date(2026, 11, 30, 17, 50)],
      ['할 일 4', new Date(2027, 0, 1, 0, 20)],
      ['치과', new Date(2027, 0, 1, 9, 50)],
    ]);
    expect(planned[0].body).toBe('10분 뒤 오후 6:00에 시작해요.');
  });

  it('하루 기록은 취침 1시간 전에 알리고 회고를 쓴 날은 뺀다', () => {
    const weeks = [week('2026-12-28', { reflections: [{ period: 'DAY', startDate: today, content: '좋았다' }] })];
    const planned = planAlerts({ weeks, me, alerts: { ...off, dailyRecord: true }, today, now });
    expect(planned).toHaveLength(13);
    expect(planned[0]).toMatchObject({ at: new Date(2026, 11, 31, 23, 0), url: '/?date=2026-12-31' });
    // 새벽 3시 30분에 자면 알림은 하루가 끝나기 직전인 새벽 2시 30분에 온다.
    expect(toDate(today, dailyRecordOffset({ sleepStartMinute: 30, sleepEndMinute: 500 }))).toEqual(new Date(2026, 11, 31, 2, 30));
  });

  it('주간 계획은 전날 저녁에 알리고 이미 계획한 주는 뺀다', () => {
    const weeks = [week('2026-12-28'), week('2027-01-04', { blocks: [block(1, '2027-01-05', 900)] })];
    const planned = planAlerts({ weeks, me, alerts: { ...off, weeklyPlan: true }, today, now });
    expect(planned.map(({ at }) => at)).toEqual([10, 17, 24].map((day) => new Date(2027, 0, day, 20, 0)));
    expect(planned[0].url).toBe('/plan/1?week=2027-01-11');
  });

  it('iOS 한도를 넘지 않게 가까운 것부터 고른다', () => {
    const blocks = Array.from({ length: 100 }, (_, i) => block(i, '2026-12-31', 300 + i * 10));
    const planned = planAlerts({ weeks: [week('2026-12-28', { blocks })], me, alerts: on, today, now });
    expect(planned).toHaveLength(60);
    expect(planned[0].at).toEqual(new Date(2026, 11, 30, 23, 0));
  });
});
