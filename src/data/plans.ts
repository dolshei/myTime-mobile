import { checkRange, cleanTitle, invalid, notFound } from '@/data/checks';
import { marks, type Db } from '@/data/db';
import { readMe } from '@/data/settings';
import { AppError } from '@/lib/app-error';
import {
  isOn,
  rangeOf,
  type Block,
  type Check,
  type DoRecord,
  type Fixed,
  type Period,
  type Reflection,
  type Status,
  type Todo,
} from '@/lib/plan';
import { MINUTE_STEP, overlaps, plannerDateOf, type TimeRange } from '@/lib/planner-day';
import { addDays, weekStartOf } from '@/lib/week';

export type TodoInput = Pick<Todo, 'title' | 'categoryId' | 'important' | 'targetCount' | 'estimatedMinutes'>;
/** days(매주 반복)와 date(한 번만) 가운데 하나만 채운다. */
export type FixedInput = { title: string; days?: number[]; date?: string | null; time: TimeRange; replaceIds?: number[] };
export type EventInput = { externalId: string; title: string; date: string } & TimeRange;

const RANGE = 'start_minute AS startMinute, end_minute AS endMinute';
const FIXED = `SELECT id, title, day_of_week AS dayOfWeek, date, ${RANGE}, valid_from AS validFrom,
  valid_until AS validUntil, external_id AS externalId FROM fixed_schedule`;
const BLOCKS = `SELECT b.id, b.todo_id AS todoId, t.title, b.date, ${RANGE}, b.status
  FROM plan_block b JOIN todo t ON t.id = b.todo_id`;

export const allFixed = (db: Db) => db.all<Fixed>(`${FIXED} ORDER BY start_minute, id`);
export const blocksBetween = (db: Db, first: string, last: string) =>
  db.all<Block>(`${BLOCKS} WHERE b.date BETWEEN ? AND ? ORDER BY b.date, b.start_minute`, first, last);
export const recordsBetween = (db: Db, first: string, last: string) =>
  db.all<DoRecord>(
    `SELECT id, title, kind, category_id AS categoryId, date, ${RANGE} FROM do_record
     WHERE date BETWEEN ? AND ? ORDER BY date, start_minute`,
    first,
    last,
  );

export function checkCategory(db: Db, id: number | null) {
  if (id !== null && !db.all('SELECT id FROM category WHERE id = ?', id).length) {
    throw notFound();
  }
}

type Timed = { startMinute: number; endMinute: number };
type When = Timed & Pick<Fixed, 'dayOfWeek' | 'date' | 'validFrom' | 'validUntil'>;
const clash = (a: Timed, b: Timed) => overlaps(rangeOf(a), rangeOf(b));

/** 같은 날에 함께 있을 수 있고 시간이 겹치는지 본다. */
function conflicts(a: When, b: When): boolean {
  const sameDay = a.date ? isOn(b, a.date) : b.date ? isOn(a, b.date) : a.dayOfWeek === b.dayOfWeek;
  return sameDay && clash(a, b);
}

const timeConflict = ({ title }: { title: string }) => new AppError('TIME_CONFLICT', `'${title}' 일정과 시간이 겹쳐요.`);
const alreadyPlaced = (message = '이미 모두 배치한 할 일이에요.') => new AppError('ALREADY_PLACED', message);

/** 주간 계획. PLAN의 시간이 겹치지 않게 하는 규칙은 모두 여기에서 검사한다. */
export function plansStore(db: Db, now: () => Date) {
  const today = () => plannerDateOf(now());
  const weekOf = (date: string) => weekStartOf(date, readMe(db).weekStartDay);

  function findTodo(id: number): Omit<Todo, 'doneCount'> & { week: string } {
    const [row] = db.all<Omit<Todo, 'doneCount' | 'important'> & { important: number; week: string }>(
      `SELECT id, title, category_id AS categoryId, important, target_count AS targetCount,
         estimated_minutes AS estimatedMinutes, week_start_date AS week,
         (SELECT COUNT(*) FROM plan_block WHERE todo_id = todo.id) AS placedCount
       FROM todo WHERE id = ?`,
      id,
    );
    if (!row) {
      throw notFound();
    }
    return { ...row, important: row.important === 1 };
  }

  function findBlock(id: number): Block {
    const [block] = db.all<Block>(`${BLOCKS} WHERE b.id = ?`, id);
    if (!block) {
      throw notFound();
    }
    return block;
  }

  function findFixed(ids: number[]): Fixed[] {
    const distinct = [...new Set(ids)];
    const found = db.all<Fixed>(`${FIXED} WHERE id IN (${marks(distinct)})`, ...distinct);
    if (found.length !== distinct.length) {
      throw notFound();
    }
    if (found.some(({ validUntil }) => validUntil)) {
      throw new AppError('ALREADY_ENDED', '지난 고정 일정은 고칠 수 없어요.');
    }
    return found;
  }

  function checkTodo(input: TodoInput): TodoInput {
    if (!(input.targetCount >= 1 && input.targetCount <= 20)) {
      throw invalid('횟수는 1번에서 20번 사이로 정해 주세요.');
    }
    const minutes = input.estimatedMinutes;
    if (minutes !== null && (minutes < 10 || minutes > 720 || minutes % MINUTE_STEP)) {
      throw invalid('소요 시간은 10분에서 12시간 사이로, 10분 단위로 정해 주세요.');
    }
    checkCategory(db, input.categoryId);
    return { ...input, title: cleanTitle(input.title) };
  }

  const insertTodo = (week: string, { title, categoryId, important, targetCount, estimatedMinutes }: TodoInput) =>
    db.run(
      `INSERT INTO todo (week_start_date, title, category_id, important, target_count, estimated_minutes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      week,
      title,
      categoryId,
      Number(important),
      targetCount,
      estimatedMinutes,
    );

  function checkFree(movingId: number | null, date: string, time: TimeRange) {
    const wanted = { startMinute: time.start, endMinute: time.end };
    const other =
      allFixed(db).find((fixed) => isOn(fixed, date) && clash(fixed, wanted)) ??
      blocksBetween(db, date, date).find((block) => block.id !== movingId && clash(block, wanted));
    if (other) {
      throw timeConflict(other);
    }
  }

  function checkWeek(week: string, date: string) {
    if (date < week || date > addDays(week, 6)) {
      throw invalid('할 일이 속한 주에만 배치할 수 있어요.');
    }
  }

  const insertFixed = (title: string, item: When, externalId: string | null) =>
    db.run(
      `INSERT INTO fixed_schedule (title, day_of_week, date, start_minute, end_minute, valid_from, external_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      title,
      item.dayOfWeek,
      item.date,
      item.startMinute,
      item.endMinute,
      item.validFrom,
      externalId,
    );

  /** 이번 주 전부터 있던 반복 일정은 지우지 않고 지난주까지로 끝낸다. */
  function retire(fixed: Fixed, thisWeek: string) {
    if (!fixed.date && (!fixed.validFrom || fixed.validFrom < thisWeek)) {
      db.run('UPDATE fixed_schedule SET valid_until = ? WHERE id = ?', addDays(thisWeek, -1), fixed.id);
      // 이번 주에 해 둔 완료 표시가 끝난 일정에 남지 않게 한다.
      db.run('DELETE FROM fixed_check WHERE fixed_id = ? AND date >= ?', fixed.id, thisWeek);
    } else {
      db.run('DELETE FROM fixed_schedule WHERE id = ?', fixed.id);
    }
  }

  return {
    /** 한 주나 한 달의 계획과 기록. */
    period(first: string, last: string): Period {
      const todos = db.all<Omit<Todo, 'important'> & { important: number }>(
        `SELECT t.id, t.title, t.category_id AS categoryId, t.important, t.target_count AS targetCount,
           t.estimated_minutes AS estimatedMinutes, COUNT(b.id) AS placedCount,
           COUNT(CASE WHEN b.status = 'DONE' THEN 1 END) AS doneCount
         FROM todo t LEFT JOIN plan_block b ON b.todo_id = t.id
         WHERE t.week_start_date BETWEEN ? AND ? GROUP BY t.id ORDER BY t.id`,
        first,
        last,
      );
      return {
        startDate: first,
        todos: todos.map((todo) => ({ ...todo, important: todo.important === 1 })),
        fixed: allFixed(db).filter((item) =>
          item.date
            ? first <= item.date && item.date <= last
            : (!item.validFrom || item.validFrom <= last) && (!item.validUntil || item.validUntil >= first),
        ),
        blocks: blocksBetween(db, first, last),
        checks: db.all<Check>('SELECT fixed_id AS fixedId, date, status FROM fixed_check WHERE date BETWEEN ? AND ?', first, last),
        records: recordsBetween(db, first, last),
        reflections: db.all<Reflection>(
          'SELECT period, start_date AS startDate, content FROM reflection WHERE start_date BETWEEN ? AND ? ORDER BY start_date, period',
          first,
          last,
        ),
      };
    },

    /** date는 그 주에 속한 아무 날짜나 된다. */
    addTodo: (date: string, input: TodoInput): number => db.transaction(() => insertTodo(weekOf(date), checkTodo(input))),

    changeTodo(id: number, input: TodoInput) {
      db.transaction(() => {
        const { placedCount } = findTodo(id);
        const { title, categoryId, important, targetCount, estimatedMinutes } = checkTodo(input);
        if (targetCount < placedCount) {
          throw alreadyPlaced(`이미 ${placedCount}번 배치했어요. 횟수를 줄이려면 배치한 시간을 먼저 빼 주세요.`);
        }
        db.run(
          'UPDATE todo SET title = ?, category_id = ?, important = ?, target_count = ?, estimated_minutes = ? WHERE id = ?',
          title,
          categoryId,
          Number(important),
          targetCount,
          estimatedMinutes,
          id,
        );
      });
    },

    removeTodo(id: number) {
      db.run('DELETE FROM todo WHERE id = ?', id);
    },

    /** 아직 배치하지 않은 횟수를 다음 주로 미룬다. */
    deferTodo(id: number) {
      db.transaction(() => {
        const todo = findTodo(id);
        const nextWeek = addDays(todo.week, 7);
        if (!todo.placedCount) {
          db.run('UPDATE todo SET week_start_date = ? WHERE id = ?', nextWeek, id);
        } else if (todo.placedCount < todo.targetCount) {
          insertTodo(nextWeek, { ...todo, targetCount: todo.targetCount - todo.placedCount });
          db.run('UPDATE todo SET target_count = ? WHERE id = ?', todo.placedCount, id);
        } else {
          throw alreadyPlaced();
        }
      });
    },

    /**
     * 요일마다 하나씩 만든다. replaceIds는 고치기 전의 일정이다.
     * 반복 일정의 변경은 이번 주부터 적용하고, 지난주까지의 시간표는 그대로 둔다.
     */
    saveFixed({ title, days = [], date = null, time, replaceIds = [] }: FixedInput) {
      const clean = cleanTitle(title);
      checkRange(time);
      if (!date === !days.length) {
        throw invalid('요일을 골라 주세요.');
      }
      db.transaction(() => {
        const thisWeek = weekOf(today());
        const replaced = findFixed(replaceIds);
        const range = { startMinute: time.start, endMinute: time.end, validUntil: null };
        const created: When[] = date
          ? [{ ...range, dayOfWeek: null, date, validFrom: null }]
          : [...new Set(days)].map((dayOfWeek) => ({ ...range, dayOfWeek, date: null, validFrom: thisWeek }));
        const existing = allFixed(db).filter(
          (fixed) => !fixed.validUntil && !replaceIds.includes(fixed.id) && (!fixed.date || fixed.date >= thisWeek),
        );
        // 지난 계획은 이미 끝난 일이므로 오늘부터의 계획과만 견준다.
        const upcoming = date ? blocksBetween(db, date, date) : blocksBetween(db, today(), '9999-12-31');
        for (const item of created) {
          const other =
            existing.find((fixed) => conflicts(item, fixed)) ?? upcoming.find((block) => isOn(item, block.date) && clash(item, block));
          if (other) {
            throw timeConflict(other);
          }
        }
        // 가져온 일정을 고쳐도 캘린더와의 연결은 이어받는다.
        const externalId = date && replaced.length === 1 ? replaced[0].externalId : null;
        if (externalId) {
          db.run('UPDATE fixed_schedule SET external_id = NULL WHERE id = ?', replaced[0].id);
        }
        const saved = created.map((item) => ({ ...item, id: insertFixed(clean, item, externalId) }));
        for (const old of replaced) {
          const next = saved.find((item) => item.dayOfWeek === old.dayOfWeek && item.date === old.date);
          if (next) {
            db.run('UPDATE fixed_check SET fixed_id = ? WHERE fixed_id = ? AND date >= ?', next.id, old.id, thisWeek);
          }
          retire(old, thisWeek);
        }
      });
    },

    removeFixed(ids: number[]) {
      db.transaction(() => {
        const thisWeek = weekOf(today());
        findFixed(ids).forEach((fixed) => retire(fixed, thisWeek));
      });
    },

    /** 캘린더 일정을 고정 일정으로 더하거나 고친다. 다른 일정과 겹치면 건너뛰고 그 이름을 돌려준다. */
    importEvents: (events: EventInput[]): string[] =>
      db.transaction(() => {
        const skipped: string[] = [];
        for (const event of events) {
          const title = cleanTitle(event.title);
          checkRange(event);
          const next: When = {
            dayOfWeek: null,
            date: event.date,
            startMinute: event.start,
            endMinute: event.end,
            validFrom: null,
            validUntil: null,
          };
          const existing = allFixed(db);
          const saved = existing.find(({ externalId }) => externalId === event.externalId);
          if (
            existing.some((other) => other !== saved && conflicts(next, other)) ||
            blocksBetween(db, event.date, event.date).some((block) => clash(block, next))
          ) {
            skipped.push(title);
          } else if (saved) {
            db.run(
              'UPDATE fixed_schedule SET title = ?, date = ?, start_minute = ?, end_minute = ? WHERE id = ?',
              title,
              event.date,
              event.start,
              event.end,
              saved.id,
            );
          } else {
            insertFixed(title, next, event.externalId);
          }
        }
        return skipped;
      }),

    markFixed(id: number, date: string, status: Status) {
      db.transaction(() => {
        const [fixed] = db.all<Fixed>(`${FIXED} WHERE id = ?`, id);
        if (!fixed || !isOn(fixed, date)) {
          throw notFound();
        }
        db.run('DELETE FROM fixed_check WHERE fixed_id = ? AND date = ?', id, date);
        if (status !== 'NONE') {
          db.run('INSERT INTO fixed_check (fixed_id, date, status) VALUES (?, ?, ?)', id, date, status);
        }
      });
    },

    markBlock(id: number, status: Status) {
      db.run('UPDATE plan_block SET status = ? WHERE id = ?', status, id);
    },

    place(todoId: number, date: string, time: TimeRange): number {
      checkRange(time);
      return db.transaction(() => {
        const todo = findTodo(todoId);
        if (todo.placedCount >= todo.targetCount) {
          throw alreadyPlaced();
        }
        checkWeek(todo.week, date);
        checkFree(null, date, time);
        return db.run(
          'INSERT INTO plan_block (todo_id, date, start_minute, end_minute) VALUES (?, ?, ?, ?)',
          todoId,
          date,
          time.start,
          time.end,
        );
      });
    },

    move(blockId: number, date: string, time: TimeRange) {
      checkRange(time);
      db.transaction(() => {
        checkWeek(findTodo(findBlock(blockId).todoId).week, date);
        checkFree(blockId, date, time);
        db.run('UPDATE plan_block SET date = ?, start_minute = ?, end_minute = ? WHERE id = ?', date, time.start, time.end, blockId);
      });
    },

    unplace(blockId: number) {
      db.run('DELETE FROM plan_block WHERE id = ?', blockId);
    },
  };
}
