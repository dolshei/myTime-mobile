import { fetchCalendars, importState, toCalendarItems, type GoogleEvent } from '@/lib/calendar';
import { calendarToken, renewCalendarToken } from '@/lib/google-account';

jest.mock('@/lib/google-account', () => ({ calendarToken: jest.fn(), renewCalendarToken: jest.fn() }));

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const event = (id: string, start: string, end: string, over: Partial<GoogleEvent> = {}): GoogleEvent => ({
  id,
  summary: id,
  start: { dateTime: start },
  end: { dateTime: end },
  ...over,
});

describe('캘린더 일정', () => {
  it('10분 단위로 넓히고 새벽 3시를 넘기면 나눈다', () => {
    const items = toCalendarItems(
      [event('점심', at(29, 12, 5), at(29, 12, 55)), event('야간', at(30, 22), at(31, 4)), event('새벽', at(31, 1), at(31, 2))],
      '2026-12-28',
    );
    expect(items.map(({ externalId, date, start, end }) => [externalId, date, start, end])).toEqual([
      ['점심', '2026-12-29', 540, 600],
      ['야간', '2026-12-30', 1140, 1440],
      ['새벽', '2026-12-30', 1320, 1380],
      ['야간@2026-12-31', '2026-12-31', 0, 60],
    ]);
  });

  it('지난주에 시작한 일정은 이번 주 부분만 남긴다', () => {
    const items = toCalendarItems([event('여행', at(27, 20), at(28, 9))], '2026-12-28');
    expect(items).toEqual([{ externalId: '여행@2026-12-28', title: '여행', date: '2026-12-28', start: 0, end: 360 }]);
  });

  it('종일, 거절, 취소, 생일을 빼고 같은 일정은 하나만 남긴다', () => {
    const lunch = event('점심', at(29, 12), at(29, 13));
    const items = toCalendarItems(
      [
        lunch,
        lunch,
        { id: '종일', start: {}, end: {} },
        event('거절', at(29, 14), at(29, 15), { attendees: [{ self: true, responseStatus: 'declined' }] }),
        event('취소', at(29, 14), at(29, 15), { status: 'cancelled' }),
        event('생일', at(29, 14), at(29, 15), { eventType: 'birthday' }),
        event('무제', at(29, 16), at(29, 17), { summary: ' ' }),
      ],
      '2026-12-28',
    );
    expect(items.map(({ title }) => title)).toEqual(['점심', '제목 없는 일정']);
  });

  it('가져온 뒤 시간이 바뀐 일정을 알아본다', () => {
    const [item] = toCalendarItems([event('점심', at(29, 12), at(29, 13))], '2026-12-28');
    const fixed = {
      id: 1, title: '점심', dayOfWeek: null, date: '2026-12-29', startMinute: 540, endMinute: 600,
      validFrom: null, validUntil: null, externalId: '점심',
    };
    expect(importState(item, [])).toBe('new');
    expect(importState(item, [fixed])).toBe('imported');
    expect(importState(item, [{ ...fixed, endMinute: 630 }])).toBe('changed');
  });
});

describe('캘린더 불러오기', () => {
  const respond = (status: number, body: unknown) => ({ ok: status === 200, status, json: async () => body }) as Response;
  const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
  beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    jest.mocked(calendarToken).mockResolvedValue('old');
    jest.mocked(renewCalendarToken).mockResolvedValue('new');
  });

  it('만료된 토큰을 한 번 새로 받고 다음 쪽까지 읽는다', async () => {
    fetchMock
      .mockResolvedValueOnce(respond(401, {}))
      .mockResolvedValueOnce(respond(200, { items: [{ id: 'a', summary: '개인' }], nextPageToken: 'p2' }))
      .mockResolvedValueOnce(respond(200, { items: [{ id: 'b', summary: '가족' }] }));
    expect((await fetchCalendars()).map(({ id }) => id)).toEqual(['a', 'b']);
    expect(fetchMock.mock.calls.map(([, init]) => (init.headers as Record<string, string>).Authorization)).toEqual([
      'Bearer old',
      'Bearer new',
      'Bearer new',
    ]);
    expect(fetchMock.mock.calls[2][0]).toContain('pageToken=p2');
  });

  it('새 토큰도 거절되면 반복하지 않고 알린다', async () => {
    fetchMock.mockResolvedValue(respond(401, {}));
    await expect(fetchCalendars()).rejects.toMatchObject({ code: 'CALENDAR' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
