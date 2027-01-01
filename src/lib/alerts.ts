import type { DeviceSettings } from '@/lib/device-settings';
import type { Sleep, Week } from '@/lib/plan';
import { checkOf, isOn } from '@/lib/plan';
import { DAY_START_HOUR, MINUTES_PER_DAY, formatTime } from '@/lib/planner-day';
import { addDays, weekDates, weekStartOf } from '@/lib/week';

export type Alert = { at: Date; title: string; body: string; url: string };

const BEFORE_START = 10;
const BEFORE_SLEEP = 60;
/** 한 주가 시작하기 전날 오후 8시. */
const WEEKLY_AT = 17 * 60;
const DAILY_DAYS = 14;
const WEEKLY_COUNT = 4;
/** iOS는 앱마다 64개까지만 예약한다. */
const MAX_ALERTS = 60;

/** 플래너 날짜와 분을 기기의 시각으로 바꾼다. 분이 1440을 넘으면 다음 날이 된다. */
export function toDate(date: string, offset: number): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, DAY_START_HOUR, offset);
}

/** 취침 1시간 전. 새벽 3시 이후에 자면 하루가 끝난 뒤이므로 다음 날로 넘긴다. */
export function dailyRecordOffset({ sleepStartMinute }: Sleep): number {
  const bedtime = sleepStartMinute < MINUTES_PER_DAY / 2 ? sleepStartMinute + MINUTES_PER_DAY : sleepStartMinute;
  return bedtime - BEFORE_SLEEP;
}

type Input = { weeks: Week[]; me: Sleep & { weekStartDay: number }; alerts: DeviceSettings['alerts']; today: string; now: Date };

/** 지금부터 예약할 알림을 이른 순서로 고른다. */
export function planAlerts({ weeks, me, alerts, today, now }: Input): Alert[] {
  const planned: Alert[] = [];
  if (alerts.planStart) {
    for (const week of weeks) {
      // 매주 반복하는 일정은 이미 몸에 익은 일이라 알리지 않는다.
      const once = weekDates(week.startDate).flatMap((date) =>
        week.fixed
          .filter((item) => item.date && isOn(item, date) && checkOf(week, item.id, date) === 'NONE')
          .map((item) => ({ ...item, date })),
      );
      for (const { title, date, startMinute } of [...week.blocks.filter(({ status }) => status === 'NONE'), ...once]) {
        planned.push({
          at: toDate(date, startMinute - BEFORE_START),
          title,
          body: `10분 뒤 ${formatTime(startMinute)}에 시작해요.`,
          url: '/',
        });
      }
    }
  }
  if (alerts.dailyRecord) {
    const written = weeks.flatMap((week) => week.reflections.filter((item) => item.period === 'DAY').map((item) => item.startDate));
    for (let i = 0; i < DAILY_DAYS; i++) {
      const date = addDays(today, i);
      if (!written.includes(date)) {
        planned.push({
          at: toDate(date, dailyRecordOffset(me)),
          title: '오늘 하루를 돌아볼 시간이에요',
          body: '빠진 실제 시간을 채우고 한 줄로 돌아보세요.',
          url: `/?date=${date}`,
        });
      }
    }
  }
  if (alerts.weeklyPlan) {
    const thisWeek = weekStartOf(today, me.weekStartDay);
    for (let i = 1; i <= WEEKLY_COUNT; i++) {
      const start = addDays(thisWeek, i * 7);
      if (!weeks.some((week) => week.startDate === start && week.blocks.length)) {
        planned.push({
          at: toDate(addDays(start, -1), WEEKLY_AT),
          title: '다음 주를 계획해 볼까요?',
          body: '할 일을 꺼내고 중요한 일부터 빈 시간에 넣어 보세요.',
          url: `/plan/1?week=${start}`,
        });
      }
    }
  }
  return planned
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_ALERTS);
}
