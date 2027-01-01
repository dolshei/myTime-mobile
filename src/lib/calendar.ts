import { toDate } from '@/lib/alerts';
import { ApiError } from '@/lib/api';
import { calendarToken, renewCalendarToken } from '@/lib/google-account';
import type { Fixed } from '@/lib/plan';
import { MINUTES_PER_DAY, MINUTE_STEP, plannerDateOf, type TimeRange } from '@/lib/planner-day';
import { addDays } from '@/lib/week';

export type GoogleCalendar = { id: string; summary: string; summaryOverride?: string; primary?: boolean };
export type GoogleEvent = {
  id: string;
  summary?: string;
  status?: string;
  eventType?: string;
  /** 종일 일정은 dateTime 대신 date만 있다. */
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
};
/** 플래너 하루에 맞춘 캘린더 일정. */
export type CalendarItem = { externalId: string; title: string; date: string } & TimeRange;

const API = 'https://www.googleapis.com/calendar/v3';
const TIMEOUT_MS = 15_000;

async function get<T>(path: string, params: Record<string, string>): Promise<T[]> {
  let token = await calendarToken();
  const items: T[] = [];
  let pageToken: string | undefined;
  let renewed = false;
  for (;;) {
    if (!token) {
      throw new ApiError(401, 'CALENDAR_DISCONNECTED', 'Google 계정을 다시 연결해 주세요.');
    }
    const query = Object.entries({ ...params, ...(pageToken ? { pageToken } : {}) })
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    let response: Response;
    let page: { items?: T[]; nextPageToken?: string };
    try {
      response = await fetch(`${API}${path}?${query}`, { headers: { Authorization: `Bearer ${token}` }, signal: abort.signal });
      page = response.ok ? await response.json() : {};
    } catch {
      throw new ApiError(0, 'NETWORK', 'Google 캘린더에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      clearTimeout(timer);
    }
    if (response.status === 401 && !renewed) {
      renewed = true;
      token = await renewCalendarToken(token);
      continue;
    }
    if (!response.ok) {
      throw new ApiError(response.status, 'CALENDAR', 'Google 캘린더를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    items.push(...(page.items ?? []));
    pageToken = page.nextPageToken;
    if (!pageToken) {
      return items;
    }
  }
}

export const fetchCalendars = () => get<GoogleCalendar>('/users/me/calendarList', { minAccessRole: 'reader', maxResults: '250' });

export async function fetchEvents(calendarIds: string[], weekStart: string): Promise<CalendarItem[]> {
  const params = {
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: toDate(weekStart, 0).toISOString(),
    timeMax: toDate(addDays(weekStart, 7), 0).toISOString(),
    maxResults: '250',
  };
  const lists = await Promise.all(
    calendarIds.map((id) => get<GoogleEvent>(`/calendars/${encodeURIComponent(id)}/events`, params)),
  );
  return toCalendarItems(lists.flat(), weekStart);
}

/**
 * 시각이 있는 일정만 10분 단위로 넓혀 맞추고, 새벽 3시를 넘기면 날마다 나눈다.
 * 취소했거나 거절한 일정, 생일과 근무 위치는 뺀다. 여러 캘린더에 함께 있는 일정은 하나만 남긴다.
 */
export function toCalendarItems(events: GoogleEvent[], weekStart: string): CalendarItem[] {
  const items = new Map<string, CalendarItem>();
  const weekEnd = addDays(weekStart, 7);
  for (const event of events) {
    const declined = event.attendees?.some((person) => person.self && person.responseStatus === 'declined');
    const ignored = event.eventType === 'birthday' || event.eventType === 'workingLocation';
    if (!event.start?.dateTime || !event.end?.dateTime || event.status === 'cancelled' || declined || ignored) {
      continue;
    }
    const start = new Date(event.start.dateTime);
    const end = new Date(event.end.dateTime);
    const first = plannerDateOf(start);
    const minutes = (date: string, at: Date) => (at.getTime() - toDate(date, 0).getTime()) / 60_000;
    for (let date = first; date < weekEnd && minutes(date, end) > 0; date = addDays(date, 1)) {
      const from = Math.max(0, Math.floor(minutes(date, start) / MINUTE_STEP) * MINUTE_STEP);
      const until = Math.min(MINUTES_PER_DAY, Math.ceil(minutes(date, end) / MINUTE_STEP) * MINUTE_STEP);
      if (date >= weekStart && from < until) {
        const externalId = date === first ? event.id : `${event.id}@${date}`;
        const title = (event.summary?.trim() || '제목 없는 일정').slice(0, 100);
        items.set(externalId, { externalId, title, date, start: from, end: until });
      }
    }
  }
  return [...items.values()].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
}

export type ImportState = 'new' | 'changed' | 'imported';

/** 이미 가져온 일정인지, 가져온 뒤 시간이 달라졌는지 본다. */
export function importState(item: CalendarItem, fixed: Fixed[]): ImportState {
  const saved = fixed.find(({ externalId }) => externalId === item.externalId);
  if (!saved) {
    return 'new';
  }
  return saved.date === item.date && saved.startMinute === item.start && saved.endMinute === item.end ? 'imported' : 'changed';
}
