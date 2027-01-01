import { createStore } from '@/data/create-store';
import type { Db } from '@/data/db';
import { nodeDb } from '@/data/testing/node-db';

// 지금은 2026년 12월 30일 수요일 낮 12시(540분), 이번 주는 12월 28일 월요일부터다.
const now = () => new Date(2026, 11, 30, 12);
const WEEK = '2026-12-28';

let db: Db;
let store: ReturnType<typeof createStore>;
beforeEach(() => {
  db = nodeDb();
  store = createStore(db, now);
});

const week = (start = WEEK) => store.period(start, start === WEEK ? '2027-01-03' : start === '2026-12-21' ? '2026-12-27' : '2027-01-10');
const time = (start: number, end: number) => ({ start, end });
const input = (title: string, targetCount: number, categoryId: number | null = null) => ({
  title,
  categoryId,
  important: false,
  targetCount,
  estimatedMinutes: 60,
});
const addTodo = (title: string, count: number) => store.addTodo('2026-12-30', input(title, count));
const saveFixed = (title: string, days: number[], start: number, end: number, replaceIds?: number[]) =>
  store.saveFixed({ title, days, time: time(start, end), replaceIds });
const saveOnce = (title: string, date: string, start: number, end: number, replaceIds?: number[]) =>
  store.saveFixed({ title, date, time: time(start, end), replaceIds });
const coded = (code: string) => expect.objectContaining({ code });
const ids = () => week().fixed.map(({ id }) => id);

test('할 일을 배치하면 횟수를 센다', () => {
  const todo = addTodo('AI 강의', 2);
  store.place(todo, '2026-12-29', time(1020, 1080));
  expect(week().todos[0]).toMatchObject({ placedCount: 1, doneCount: 0, important: false });
  expect(week().blocks[0]).toMatchObject({ title: 'AI 강의', date: '2026-12-29', status: 'NONE' });
  store.place(todo, '2026-12-30', time(1020, 1080));
  expect(() => store.place(todo, '2026-12-31', time(1020, 1080))).toThrow(coded('ALREADY_PLACED'));
});

test('겹치는 시간에는 배치할 수 없다', () => {
  saveFixed('저녁', [1, 2, 3], 960, 1020);
  const todo = addTodo('AI 강의', 3);
  expect(() => store.place(todo, '2026-12-29', time(1010, 1070))).toThrow("'저녁' 일정과 시간이 겹쳐요.");
  // 목요일에는 저녁이 없고, 맞닿은 시간은 겹치지 않는다.
  store.place(todo, '2026-12-31', time(1010, 1070));
  const block = store.place(todo, '2026-12-29', time(1020, 1080));
  expect(() => store.place(todo, '2026-12-29', time(1070, 1130))).toThrow(coded('TIME_CONFLICT'));
  store.move(block, '2026-12-29', time(1050, 1110));
  expect(() => store.move(block, '2026-12-29', time(1000, 1060))).toThrow(coded('TIME_CONFLICT'));
  store.unplace(block);
  expect(week().blocks).toHaveLength(1);
});

test('잘못된 시간과 다른 주의 날짜를 거부한다', () => {
  const todo = addTodo('AI 강의', 1);
  expect(() => store.place(todo, '2026-12-29', time(1080, 1020))).toThrow('종료 시각은 시작 시각보다 늦어야 해요.');
  expect(() => store.place(todo, '2026-12-29', time(1025, 1080))).toThrow(coded('INVALID_INPUT'));
  expect(() => store.place(todo, '2026-12-29', time(1400, 1450))).toThrow(coded('INVALID_INPUT'));
  expect(() => store.place(todo, '2027-01-04', time(1020, 1080))).toThrow(coded('INVALID_INPUT'));
  expect(() => store.place(999, '2026-12-29', time(1020, 1080))).toThrow(coded('NOT_FOUND'));
});

test('고정 일정은 서로 겹치거나 앞으로의 계획과 겹칠 수 없다', () => {
  saveFixed('업무', [1, 2, 3, 4, 5], 360, 900);
  expect(() => saveFixed('회의', [5, 6], 840, 960)).toThrow(coded('TIME_CONFLICT'));
  expect(() => saveOnce('병원', '2026-12-31', 600, 660)).toThrow(coded('TIME_CONFLICT'));
  saveOnce('병원', '2027-01-02', 600, 660);
  expect(() => saveFixed('등산', [6], 600, 900)).toThrow(coded('TIME_CONFLICT'));
  const todo = addTodo('AI 강의', 2);
  store.place(todo, '2026-12-28', time(1020, 1080));
  store.place(todo, '2026-12-31', time(1020, 1080));
  expect(() => saveFixed('수업', [1, 4], 1020, 1080)).toThrow(coded('TIME_CONFLICT'));
  expect(week().fixed).toHaveLength(6);
  // 월요일은 이미 지났으므로 지난 계획과 겹쳐도 된다.
  saveFixed('수업', [1], 1020, 1080);
});

test('고정 일정을 고치면 이전 일정을 대신한다', () => {
  saveFixed('업무', [1, 2], 360, 900);
  saveFixed('근무', [2, 3], 420, 900, ids());
  expect(week().fixed.map(({ title, dayOfWeek }) => [title, dayOfWeek])).toEqual([
    ['근무', 2],
    ['근무', 3],
  ]);
});

test('한 번만 있는 일정은 그 주에만 나온다', () => {
  saveOnce('병원', '2027-01-02', 600, 660);
  expect(week().fixed).toHaveLength(1);
  expect(week('2027-01-04').fixed).toHaveLength(0);
  expect(() => store.saveFixed({ title: '병원', time: time(600, 660) })).toThrow('요일을 골라 주세요.');
});

test('남은 횟수만 다음 주로 미룬다', () => {
  const todo = addTodo('영어', 3);
  store.place(todo, '2026-12-29', time(1020, 1080));
  store.deferTodo(todo);
  expect(week().todos[0].targetCount).toBe(1);
  expect(week('2027-01-04').todos[0]).toMatchObject({ title: '영어', targetCount: 2, estimatedMinutes: 60 });
  expect(() => store.deferTodo(todo)).toThrow(coded('ALREADY_PLACED'));
});

test('할 일을 고치면 배치한 시간의 이름도 바뀌고, 지우면 함께 지워진다', () => {
  const todo = addTodo('영어', 2);
  store.place(todo, '2026-12-29', time(1020, 1080));
  store.place(todo, '2026-12-30', time(1020, 1080));
  expect(() => store.changeTodo(todo, input('영어 인강', 1))).toThrow(coded('ALREADY_PLACED'));
  store.changeTodo(todo, { ...input(' 영어 인강 ', 2), important: true });
  expect(week().blocks[0].title).toBe('영어 인강');
  expect(week().todos[0].important).toBe(true);
  expect(() => store.changeTodo(todo, input(' ', 2))).toThrow('이름을 입력해 주세요.');
  store.removeTodo(todo);
  expect(week().blocks).toHaveLength(0);
});

test('시작 요일을 바꿔도 이번 주 할 일이 남는다', () => {
  addTodo('영어', 1);
  store.changeSettings({ sleepStartMinute: 1200, sleepEndMinute: 180, weekStartDay: 3 });
  expect(store.me()).toEqual({ sleepStartMinute: 1200, sleepEndMinute: 180, weekStartDay: 3, onboarded: true });
  expect(store.period('2026-12-30', '2027-01-05').todos).toHaveLength(1);
  expect(() => store.changeSettings({ sleepStartMinute: 1200, sleepEndMinute: 1200, weekStartDay: 3 })).toThrow(coded('INVALID_INPUT'));
});

test('영역을 지워도 할 일은 남는다', () => {
  const category = store.addCategory('가족', '#FFC9DE');
  expect(() => store.addCategory(' 가족 ', '#FFC9DE')).toThrow(coded('DUPLICATE_CATEGORY'));
  store.addTodo('2026-12-30', input('전화', 1, category));
  store.changeCategory(category, '우리 가족', '#FFC9DE');
  expect(store.categories().map(({ name }) => name)).toEqual(['체력', '배움', '돈', '우리 가족']);
  store.removeCategory(category);
  expect(week().todos[0].categoryId).toBeNull();
  expect(() => store.addTodo('2026-12-30', input('전화', 1, category))).toThrow(coded('NOT_FOUND'));
  for (let i = 0; i < 7; i++) {
    store.addCategory(`영역 ${i}`, '#FFC9DE');
  }
  expect(() => store.addCategory('하나 더', '#FFC9DE')).toThrow(coded('TOO_MANY_CATEGORIES'));
});

test('반복 일정을 고치거나 지워도 지난주는 그대로다', () => {
  saveFixed('업무', [1, 2], 360, 900);
  db.exec("UPDATE fixed_schedule SET valid_from = '2026-12-01'");
  saveFixed('근무', [1], 420, 900, ids());
  expect(week().fixed.map(({ title }) => title)).toEqual(['근무']);
  const lastWeek = week('2026-12-21').fixed;
  expect(lastWeek.map(({ title }) => title)).toEqual(['업무', '업무']);
  expect(() => store.removeFixed([lastWeek[0].id])).toThrow(coded('ALREADY_ENDED'));
  store.removeFixed(ids());
  expect(week().fixed).toHaveLength(0);
  expect(week('2026-12-21').fixed).toHaveLength(2);
});

test('완료 표시는 날짜마다 따로 남고 일정을 고쳐도 이어진다', () => {
  saveFixed('업무', [1, 2], 360, 900);
  const [monday] = ids();
  store.markFixed(monday, WEEK, 'PARTIAL');
  store.markFixed(monday, WEEK, 'DONE');
  expect(() => store.markFixed(monday, '2026-12-29', 'DONE')).toThrow(coded('NOT_FOUND'));
  expect(week().checks).toEqual([{ fixedId: monday, date: WEEK, status: 'DONE' }]);
  // 화요일의 일정과 겹쳐 실패하면 아무것도 바뀌지 않는다.
  expect(() => saveFixed('근무', [1, 2], 420, 900, [monday])).toThrow(coded('TIME_CONFLICT'));
  expect(ids()).toContain(monday);
  saveFixed('근무', [1, 2], 420, 900, ids());
  const [check] = week().checks;
  expect(check).toMatchObject({ date: WEEK, status: 'DONE' });
  expect(ids()).toContain(check.fixedId);
  store.markFixed(check.fixedId, WEEK, 'NONE');
  expect(week().checks).toHaveLength(0);
});

test('캘린더 일정을 가져오고 겹치면 건너뛴다', () => {
  const event = (externalId: string, title: string, start: number, end: number) => ({ externalId, title, date: '2026-12-29', start, end });
  saveFixed('업무', [2], 360, 900);
  expect(store.importEvents([event('a', '회의', 600, 660), event('b', '저녁 약속', 960, 1080), event('c', '전화', 1070, 1090)])).toEqual([
    '회의',
    '전화',
  ]);
  expect(week().fixed).toHaveLength(2);
  // 다시 가져오면 새로 만들지 않고 바뀐 시간으로 고친다.
  expect(store.importEvents([event('b', '저녁 약속', 1000, 1100)])).toEqual([]);
  expect(week().fixed[1]).toMatchObject({ externalId: 'b', startMinute: 1000 });
  // 앱에서 직접 고쳐도 연결이 남아 중복으로 가져오지 않는다.
  saveOnce('회식', '2026-12-29', 1010, 1100, [week().fixed[1].id]);
  expect(week().fixed[1]).toMatchObject({ title: '회식', externalId: 'b' });
});
