import { MINUTES_PER_DAY, type TimeRange } from '@/lib/planner-day';

/** 날짜는 YYYY-MM-DD 문자열로 다룬다. 요일은 1=월요일, 7=일요일이다. */
export const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
export const dayName = (day: number) => DAY_NAMES[day - 1];

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date: string, days: number): string {
  const next = parse(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

export function dayOfWeek(date: string): number {
  return parse(date).getUTCDay() || 7;
}

export function weekStartOf(date: string, weekStartDay: number): string {
  return addDays(date, -((dayOfWeek(date) - weekStartDay + 7) % 7));
}

export function weekDates(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** 달은 YYYY-MM 문자열로 다룬다. */
export const monthOf = (date: string) => date.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const next = parse(`${month}-01`);
  next.setUTCMonth(next.getUTCMonth() + count);
  return next.toISOString().slice(0, 7);
}

export function monthDates(month: string): string[] {
  const dates: string[] = [];
  for (let date = `${month}-01`; monthOf(date) === month; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

export const dayOfMonth = (date: string) => Number(date.slice(8));

export function formatWeek(start: string): string {
  const label = (date: string) => `${Number(date.slice(5, 7))}월 ${dayOfMonth(date)}일`;
  return `${label(start)}~${label(addDays(start, 6))}`;
}

/** 취침이 기상보다 뒤면(예: 오후 11시~오전 7시) 플래너 하루의 양 끝에 나뉜다. */
export function sleepRanges(start: number, end: number): TimeRange[] {
  if (start < end) {
    return [{ start, end }];
  }
  return [
    { start: 0, end },
    { start, end: MINUTES_PER_DAY },
  ].filter((range) => range.start < range.end);
}

/** 하루에서 busy를 뺀 나머지. busy는 정렬되지 않았거나 서로 겹쳐도 된다. */
export function freeRanges(busy: TimeRange[]): TimeRange[] {
  const free: TimeRange[] = [];
  let cursor = 0;
  for (const { start, end } of [...busy].sort((a, b) => a.start - b.start)) {
    if (start > cursor) {
      free.push({ start: cursor, end: start });
    }
    cursor = Math.max(cursor, end);
  }
  if (cursor < MINUTES_PER_DAY) {
    free.push({ start: cursor, end: MINUTES_PER_DAY });
  }
  return free;
}

export const totalMinutes = (ranges: TimeRange[]) => ranges.reduce((sum, { start, end }) => sum + end - start, 0);

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours}시간` : '', rest || !hours ? `${rest}분` : ''].filter(Boolean).join(' ');
}

/** 연속한 요일은 '월~금', 나머지는 '월·수'처럼 쓴다. */
export function formatDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) {
    return '매일';
  }
  const consecutive = sorted.every((day, i) => i === 0 || day === sorted[i - 1] + 1);
  return consecutive && sorted.length > 2
    ? `${dayName(sorted[0])}~${dayName(sorted[sorted.length - 1])}`
    : sorted.map(dayName).join('·');
}

const pad = (value: number) => String(value).padStart(2, '0');

/** 저장한 시각을 이 휴대폰의 시각으로 보여준다. */
export function formatDateTime(iso: string): string {
  const at = new Date(iso);
  const hour = at.getHours();
  const clock = `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${pad(at.getMinutes())}`;
  return `${at.getFullYear()}년 ${at.getMonth() + 1}월 ${at.getDate()}일 ${clock}`;
}

/** 파일 이름에 쓰는 시각. 20270101-0930 */
export const stamp = (at: Date) =>
  `${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}`;
