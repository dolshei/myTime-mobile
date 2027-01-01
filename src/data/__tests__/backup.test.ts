import { createStore } from '@/data/create-store';
import { nodeDb } from '@/data/testing/node-db';

const now = () => new Date(2026, 11, 30, 12);
const newStore = () => createStore(nodeDb(), now);
const week = (store: ReturnType<typeof newStore>) => store.period('2026-12-28', '2027-01-03');

/** 모든 표에 데이터가 있는 휴대폰. */
function filled() {
  const store = newStore();
  store.changeSettings({ sleepStartMinute: 1200, sleepEndMinute: 180, weekStartDay: 1 });
  const category = store.addCategory('가족', '#FFC9DE');
  const todo = store.addTodo('2026-12-30', { title: "엄마's \"전화\" 📞", categoryId: category, important: true, targetCount: 2, estimatedMinutes: 20 });
  store.place(todo, '2026-12-29', { start: 1020, end: 1080 });
  store.saveFixed({ title: '업무', days: [1, 2], time: { start: 360, end: 900 } });
  store.importEvents([{ externalId: 'b', title: '저녁 약속', date: '2026-12-31', start: 960, end: 1080 }]);
  store.markFixed(week(store).fixed[0].id, '2026-12-28', 'PARTIAL');
  store.fillRecords('2026-12-29');
  store.reflect('DAY', '2026-12-29', '첫 줄\n둘째 줄');
  return store;
}

test('백업을 다른 휴대폰에서 복원하면 모두 같아진다', () => {
  const from = filled();
  const text = from.createBackup();
  const to = newStore();
  expect(to.readBackup(text)).toEqual({ createdAt: now().toISOString(), todos: 1, fixed: 3, records: 2, reflections: 1 });
  // 내용만 볼 때는 아직 아무것도 바꾸지 않는다.
  expect(week(to).todos).toHaveLength(0);
  to.restoreBackup(text);
  expect(week(to)).toEqual(week(from));
  expect(to.me()).toEqual(from.me());
  expect(to.categories()).toEqual(from.categories());
  expect(to.undoableAt()).toBeNull();
  // 복원한 뒤에도 새로 더할 수 있다.
  to.addTodo('2026-12-30', { title: '새 일', categoryId: null, important: false, targetCount: 1, estimatedMinutes: null });
  expect(week(to).todos).toHaveLength(2);
});

test('복원하면 이전 데이터를 바꾸고, 되돌리면 이전 데이터로 돌아간다', () => {
  const store = filled();
  const before = week(store);
  const other = newStore();
  other.changeSettings({ sleepStartMinute: 1260, sleepEndMinute: 240, weekStartDay: 1 });
  store.writeDevice('preferences', '{"calendarIds":null}');
  store.restoreBackup(other.createBackup());
  expect(week(store).todos).toHaveLength(0);
  expect(store.readDevice('preferences')).toBe('{"calendarIds":null}');
  expect(store.undoableAt()).toBe(now().toISOString());
  store.undoRestore();
  expect(week(store)).toEqual(before);
  store.undoRestore();
  expect(week(store).todos).toHaveLength(0);
});

type Edit = (backup: { app: string; version: number; data: Record<string, Record<string, unknown>[]> }) => void;
const edits: [string, Edit][] = [
  ['다른 앱의 파일', (backup) => (backup.app = 'other')],
  ['표가 빠진 파일', (backup) => delete backup.data.do_record],
  ['설정이 없는 파일', (backup) => (backup.data.settings = [])],
  ['없는 날짜', (backup) => (backup.data.plan_block[0].date = '2026-02-30')],
  ['하루를 넘는 시간', (backup) => (backup.data.plan_block[0].end_minute = 1500)],
  ['숫자가 아닌 값', (backup) => (backup.data.todo[0].target_count = '많이')],
  ['객체가 들어간 값', (backup) => (backup.data.todo[0].title = {})],
  ['없는 영역을 가리키는 할 일', (backup) => (backup.data.todo[0].category_id = 99)],
  ['줄이 아닌 값', (backup) => (backup.data.todo[0] = null as never)],
];
test.each(edits)('%s은 거부하고 지금 데이터를 지킨다', (_name, edit) => {
  const store = filled();
  const before = week(store);
  const backup = JSON.parse(store.createBackup());
  edit(backup);
  expect(() => store.readBackup(JSON.stringify(backup))).toThrow(expect.objectContaining({ code: 'BACKUP_BROKEN' }));
  expect(() => store.restoreBackup(JSON.stringify(backup))).toThrow(expect.objectContaining({ code: 'BACKUP_BROKEN' }));
  expect(week(store)).toEqual(before);
  expect(store.undoableAt()).toBeNull();
});

test('JSON이 아니거나 더 새로운 백업은 알려준다', () => {
  const store = filled();
  expect(() => store.readBackup('안녕')).toThrow('MyTime 백업 파일이 아니거나 파일이 손상되었어요.');
  expect(() => store.readBackup('null')).toThrow('손상');
  const newer = { ...JSON.parse(store.createBackup()), version: 99 };
  expect(() => store.readBackup(JSON.stringify(newer))).toThrow('업데이트');
});

test('모두 지우면 처음 상태가 된다', () => {
  const store = filled();
  store.markBackedUp();
  expect(store.lastBackupAt()).toBe(now().toISOString());
  store.eraseAll();
  expect(store.me()).toEqual(newStore().me());
  expect(store.categories()).toHaveLength(3);
  expect(week(store).todos).toHaveLength(0);
  expect(store.lastBackupAt()).toBeNull();
});
