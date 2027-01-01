import { createStore } from '@/data/create-store';
import { nodeDb } from '@/data/testing/node-db';
import type { RecordKind } from '@/lib/plan';

// 지금은 2026년 12월 30일 수요일 낮 12시(540분)다.
const now = () => new Date(2026, 11, 30, 12);

let store: ReturnType<typeof createStore>;
beforeEach(() => {
  store = createStore(nodeDb(), now);
});

const week = () => store.period('2026-12-28', '2027-01-03');
const time = (start: number, end: number) => ({ start, end });
const input = (title: string, kind: RecordKind, date: string, start: number, end: number) => ({
  title,
  kind,
  categoryId: null,
  date,
  time: time(start, end),
});

test('기록을 더하고 고치고 지운다', () => {
  const record = store.addRecord(input('유튜브', 'OTHER', '2026-12-29', 1020, 1140));
  expect(() => store.addRecord(input('영어', 'TODO', '2026-12-29', 1130, 1200))).toThrow("'유튜브' 기록과 시간이 겹쳐요.");
  store.addRecord(input('영어', 'TODO', '2026-12-29', 1140, 1200));
  store.changeRecord(record, input('유튜브', 'OTHER', '2026-12-29', 1030, 1100));
  expect(() => store.changeRecord(record, input('유튜브', 'OTHER', '2026-12-29', 1030, 1150))).toThrow('겹쳐요');
  expect(week().records[0]).toMatchObject({ startMinute: 1030, kind: 'OTHER' });
  store.removeRecord(record);
  expect(week().records).toHaveLength(1);
});

test('끝난 계획만 실제 시간으로 채운다', () => {
  store.saveFixed({ title: '업무', days: [3], time: time(360, 480) });
  store.saveFixed({ title: '회의', days: [3], time: time(480, 600) });
  const [category] = store.categories();
  const todo = store.addTodo('2026-12-30', {
    title: '영어',
    categoryId: category.id,
    important: false,
    targetCount: 3,
    estimatedMinutes: null,
  });
  const missed = store.place(todo, '2026-12-30', time(240, 270));
  store.place(todo, '2026-12-30', time(270, 300));
  store.place(todo, '2026-12-30', time(300, 360));
  store.markBlock(missed, 'MISSED');
  store.addRecord(input('늦잠', 'OTHER', '2026-12-30', 250, 290));
  // 낮 12시이므로 회의(오전 11시~오후 1시)는 아직 끝나지 않았다.
  expect(store.fillRecords('2026-12-30')).toBe(2);
  const { records, checks, blocks, todos } = week();
  expect(records.map(({ title, kind, categoryId }) => [title, kind, categoryId])).toEqual([
    ['늦잠', 'OTHER', null],
    ['영어', 'TODO', category.id],
    ['업무', 'FIXED', null],
  ]);
  expect(checks.map(({ status }) => status)).toEqual(['DONE']);
  expect(blocks.map(({ status }) => status)).toEqual(['MISSED', 'NONE', 'DONE']);
  expect(todos[0].doneCount).toBe(1);
  expect(store.fillRecords('2026-12-30')).toBe(0);
});

test('회고를 쓰고 고치고 비운다', () => {
  store.reflect('DAY', '2026-12-28', '저녁에 새는 시간이 많다');
  store.reflect('DAY', '2026-12-28', ' 저녁에 산책하기 ');
  store.reflect('WEEK', '2026-12-28', '다음 주에는 일찍 자기');
  expect(week().reflections.map(({ content }) => content)).toEqual(['저녁에 산책하기', '다음 주에는 일찍 자기']);
  store.reflect('DAY', '2026-12-28', ' ');
  expect(week().reflections).toHaveLength(1);
});
