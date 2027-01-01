import {
  formatPlannerDate,
  formatTime,
  fromOffset,
  isAfterMidnight,
  isValidRange,
  overlaps,
  plannerDateOf,
  toEndOffset,
  toOffset,
} from '@/lib/planner-day';

describe('플래너 하루', () => {
  it('새벽 3시를 0분으로 센다', () => {
    expect(toOffset({ meridiem: 'am', hour: 3, minute: 0 })).toBe(0);
    expect(toOffset({ meridiem: 'pm', hour: 12, minute: 0 })).toBe(540);
    expect(toOffset({ meridiem: 'am', hour: 12, minute: 30 })).toBe(1290);
    expect(toOffset({ meridiem: 'am', hour: 2, minute: 50 })).toBe(1430);
  });

  it('종료 시각의 새벽 3시는 하루의 끝이다', () => {
    expect(toEndOffset({ meridiem: 'am', hour: 3, minute: 0 })).toBe(1440);
    expect(toEndOffset({ meridiem: 'am', hour: 3, minute: 10 })).toBe(10);
  });

  it('하루의 모든 10분 단위가 다이얼 시각으로 갔다가 되돌아온다', () => {
    for (let offset = 0; offset < 1440; offset += 10) {
      expect(toOffset(fromOffset(offset))).toBe(offset);
    }
  });

  it('자정 이후를 구분한다', () => {
    expect(isAfterMidnight(1250)).toBe(false);
    expect(isAfterMidnight(1260)).toBe(true);
  });

  it('새벽 3시 전은 전날에 속한다', () => {
    expect(plannerDateOf(new Date(2027, 0, 1, 2, 59))).toBe('2026-12-31');
    expect(plannerDateOf(new Date(2027, 0, 1, 3, 0))).toBe('2027-01-01');
  });

  it('범위를 검사한다', () => {
    expect(isValidRange({ start: 1140, end: 1290 })).toBe(true);
    expect(isValidRange({ start: 1430, end: 1440 })).toBe(true);
    expect(isValidRange({ start: 600, end: 600 })).toBe(false);
    expect(isValidRange({ start: 605, end: 620 })).toBe(false);
    expect(isValidRange({ start: 1430, end: 1450 })).toBe(false);
  });

  it('맞닿은 일정은 겹치지 않는다', () => {
    expect(overlaps({ start: 0, end: 60 }, { start: 60, end: 120 })).toBe(false);
    expect(overlaps({ start: 0, end: 70 }, { start: 60, end: 120 })).toBe(true);
  });

  it('한국어로 표시한다', () => {
    expect(formatTime(1140)).toBe('오후 10:00');
    expect(formatTime(1440)).toBe('오전 3:00');
    expect(formatPlannerDate('2026-12-30')).toBe('12월 30일 수요일');
  });
});
