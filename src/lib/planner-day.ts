/**
 * MyTime의 하루는 새벽 3시에 시작한다. 시각은 '플래너 날짜'와
 * 그날 새벽 3시부터 지난 분(offset)으로 다룬다. 서버의 PlannerDay와 같은 규칙이다.
 */
export const DAY_START_HOUR = 3;
export const MINUTES_PER_DAY = 24 * 60;
export const MINUTE_STEP = 10;

export type Meridiem = 'am' | 'pm';
export type DialTime = { meridiem: Meridiem; hour: number; minute: number };
export type TimeRange = { start: number; end: number };

function toClockMinutes({ meridiem, hour, minute }: DialTime): number {
  return ((hour % 12) + (meridiem === 'pm' ? 12 : 0)) * 60 + minute;
}

export function toOffset(time: DialTime): number {
  return (toClockMinutes(time) - DAY_START_HOUR * 60 + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** 종료 시각의 오전 3:00은 하루의 시작이 아니라 끝(1440분)을 뜻한다. */
export function toEndOffset(time: DialTime): number {
  return toOffset(time) || MINUTES_PER_DAY;
}

export function fromOffset(offset: number): DialTime {
  const clock = (offset + DAY_START_HOUR * 60) % MINUTES_PER_DAY;
  const hour24 = Math.floor(clock / 60);
  return { meridiem: hour24 < 12 ? 'am' : 'pm', hour: hour24 % 12 || 12, minute: clock % 60 };
}

export function isAfterMidnight(offset: number): boolean {
  return offset >= (24 - DAY_START_HOUR) * 60;
}

export function isValidRange({ start, end }: TimeRange): boolean {
  return (
    start >= 0 &&
    end <= MINUTES_PER_DAY &&
    start < end &&
    start % MINUTE_STEP === 0 &&
    end % MINUTE_STEP === 0
  );
}

export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end;
}

/** 기기의 현지 시각이 속한 플래너 날짜(YYYY-MM-DD). */
export function plannerDateOf(now: Date): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now.getHours() < DAY_START_HOUR) day.setDate(day.getDate() - 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** 기기의 현지 시각을 새벽 3시부터 지난 분으로 바꾼다. */
export function offsetOf(now: Date): number {
  return (now.getHours() * 60 + now.getMinutes() - DAY_START_HOUR * 60 + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function formatTime(offset: number): string {
  const { meridiem, hour, minute } = fromOffset(offset);
  return `${meridiem === 'am' ? '오전' : '오후'} ${hour}:${String(minute).padStart(2, '0')}`;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function formatPlannerDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일 ${WEEKDAYS[new Date(y, m - 1, d).getDay()]}요일`;
}
