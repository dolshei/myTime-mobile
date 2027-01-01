import { invalid, notFound } from '@/data/checks';
import type { Db } from '@/data/db';
import { AppError } from '@/lib/app-error';
import type { Category, Me } from '@/lib/plan';
import { MINUTES_PER_DAY, MINUTE_STEP, plannerDateOf } from '@/lib/planner-day';
import { addDays, daysBetween, weekStartOf } from '@/lib/week';

const MAX_CATEGORIES = 10;
const MAX_NAME = 20;

export function readMe(db: Db): Me {
  const [row] = db.all<Omit<Me, 'onboarded'> & { onboarded: number }>(
    `SELECT sleep_start_minute AS sleepStartMinute, sleep_end_minute AS sleepEndMinute,
       week_start_day AS weekStartDay, onboarded FROM settings`,
  );
  return { ...row, onboarded: row.onboarded === 1 };
}

/** 수면 시간, 시작 요일, 영역과 이 휴대폰에만 두는 값. */
export function settingsStore(db: Db, now: () => Date) {
  const categories = () => db.all<Category>('SELECT id, name, color FROM category ORDER BY sort_order, id');

  function checkName(name: string, id: number | null): string {
    const clean = name.trim();
    if (!clean) {
      throw invalid('영역 이름을 입력해 주세요.');
    }
    if (clean.length > MAX_NAME) {
      throw invalid(`영역 이름은 ${MAX_NAME}자까지 쓸 수 있어요.`);
    }
    if (categories().some((other) => other.id !== id && other.name.toLowerCase() === clean.toLowerCase())) {
      throw new AppError('DUPLICATE_CATEGORY', '같은 이름의 영역이 이미 있어요.');
    }
    return clean;
  }

  return {
    me: () => readMe(db),
    categories,

    /** 시작 요일을 바꿔도 이번 주와 앞으로의 할 일이 같은 주에 남게 한다. */
    changeSettings({ sleepStartMinute, sleepEndMinute, weekStartDay }: Omit<Me, 'onboarded'>) {
      for (const minute of [sleepStartMinute, sleepEndMinute]) {
        if (minute < 0 || minute >= MINUTES_PER_DAY || minute % MINUTE_STEP) {
          throw invalid('시간은 10분 단위로 맞춰 주세요.');
        }
      }
      if (sleepStartMinute === sleepEndMinute) {
        throw invalid('취침 시각과 기상 시각을 다르게 맞춰 주세요.');
      }
      db.transaction(() => {
        const today = plannerDateOf(now());
        const oldWeek = weekStartOf(today, readMe(db).weekStartDay);
        const days = daysBetween(oldWeek, weekStartOf(today, weekStartDay));
        db.run(
          'UPDATE settings SET sleep_start_minute = ?, sleep_end_minute = ?, week_start_day = ?, onboarded = 1',
          sleepStartMinute,
          sleepEndMinute,
          weekStartDay,
        );
        if (days) {
          const todos = db.all<{ id: number; week: string }>(
            'SELECT id, week_start_date AS week FROM todo WHERE week_start_date >= ?',
            oldWeek,
          );
          todos.forEach(({ id, week }) => db.run('UPDATE todo SET week_start_date = ? WHERE id = ?', addDays(week, days), id));
        }
      });
    },

    addCategory(name: string, color: string): number {
      return db.transaction(() => {
        const clean = checkName(name, null);
        if (categories().length >= MAX_CATEGORIES) {
          throw new AppError('TOO_MANY_CATEGORIES', `영역은 ${MAX_CATEGORIES}개까지 만들 수 있어요.`);
        }
        return db.run(
          'INSERT INTO category (name, color, sort_order) SELECT ?, ?, COALESCE(MAX(sort_order) + 1, 0) FROM category',
          clean,
          color,
        );
      });
    },

    changeCategory(id: number, name: string, color: string) {
      db.transaction(() => {
        if (!categories().some((category) => category.id === id)) {
          throw notFound();
        }
        db.run('UPDATE category SET name = ?, color = ? WHERE id = ?', checkName(name, id), color, id);
      });
    },

    /** 이 영역의 할 일과 기록은 지우지 않고 영역 없음으로 남긴다. */
    removeCategory(id: number) {
      db.run('DELETE FROM category WHERE id = ?', id);
    },

    readDevice: (key: string): string | null =>
      db.all<{ value: string }>('SELECT value FROM device WHERE key = ?', key)[0]?.value ?? null,

    writeDevice(key: string, value: string) {
      db.run('INSERT INTO device (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);
    },
  };
}
