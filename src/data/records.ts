import { checkRange, cleanTitle, invalid, notFound } from '@/data/checks';
import type { Db } from '@/data/db';
import { allFixed, blocksBetween, checkCategory, recordsBetween } from '@/data/plans';
import { toDate } from '@/lib/alerts';
import { AppError } from '@/lib/app-error';
import { isOn, rangeOf, type DoRecord, type Reflection, type Status } from '@/lib/plan';
import { overlaps, type TimeRange } from '@/lib/planner-day';

export type RecordInput = Pick<DoRecord, 'title' | 'kind' | 'categoryId' | 'date'> & { time: TimeRange };

const MAX_REFLECTION = 2000;

/** 실제 시간(DO)과 회고. */
export function recordsStore(db: Db, now: () => Date) {
  function check(id: number | null, input: RecordInput): RecordInput {
    const title = cleanTitle(input.title, '무엇을 했는지 입력해 주세요.');
    checkRange(input.time);
    const categoryId = input.kind === 'TODO' ? input.categoryId : null;
    checkCategory(db, categoryId);
    const other = recordsBetween(db, input.date, input.date).find(
      (item) => item.id !== id && overlaps(rangeOf(item), input.time),
    );
    if (other) {
      throw new AppError('TIME_CONFLICT', `'${other.title}' 기록과 시간이 겹쳐요.`);
    }
    return { ...input, title, categoryId };
  }

  const insert = ({ title, kind, categoryId, date, time }: RecordInput) =>
    db.run(
      'INSERT INTO do_record (title, kind, category_id, date, start_minute, end_minute) VALUES (?, ?, ?, ?, ?, ?)',
      title,
      kind,
      categoryId,
      date,
      time.start,
      time.end,
    );

  return {
    addRecord: (input: RecordInput): number => db.transaction(() => insert(check(null, input))),

    changeRecord(id: number, input: RecordInput) {
      db.transaction(() => {
        if (!db.all('SELECT id FROM do_record WHERE id = ?', id).length) {
          throw notFound();
        }
        const { title, kind, categoryId, date, time } = check(id, input);
        db.run(
          'UPDATE do_record SET title = ?, kind = ?, category_id = ?, date = ?, start_minute = ?, end_minute = ? WHERE id = ?',
          title,
          kind,
          categoryId,
          date,
          time.start,
          time.end,
          id,
        );
      });
    },

    removeRecord(id: number) {
      db.run('DELETE FROM do_record WHERE id = ?', id);
    },

    /**
     * 끝난 PLAN을 같은 시간의 DO로 옮기고 완료로 표시한다. 옮긴 개수를 돌려준다.
     * 이미 기록한 시간과 겹치거나 일부 완료, 미완료로 표시한 계획은 건너뛴다.
     */
    fillRecords: (date: string): number =>
      db.transaction(() => {
        const filled = recordsBetween(db, date, date).map(rangeOf);
        const before = filled.length;
        const canFill = (status: Status | undefined, time: TimeRange) =>
          (!status || status === 'NONE' || status === 'DONE') &&
          toDate(date, time.end) <= now() &&
          !filled.some((other) => overlaps(other, time));

        for (const fixed of allFixed(db).filter((item) => isOn(item, date))) {
          const time = rangeOf(fixed);
          const [mark] = db.all<{ status: Status }>('SELECT status FROM fixed_check WHERE fixed_id = ? AND date = ?', fixed.id, date);
          if (canFill(mark?.status, time)) {
            db.run("INSERT OR REPLACE INTO fixed_check (fixed_id, date, status) VALUES (?, ?, 'DONE')", fixed.id, date);
            insert({ title: fixed.title, kind: 'FIXED', categoryId: null, date, time });
            filled.push(time);
          }
        }
        for (const block of blocksBetween(db, date, date)) {
          const time = rangeOf(block);
          if (canFill(block.status, time)) {
            const [{ categoryId }] = db.all<{ categoryId: number | null }>(
              'SELECT category_id AS categoryId FROM todo WHERE id = ?',
              block.todoId,
            );
            db.run("UPDATE plan_block SET status = 'DONE' WHERE id = ?", block.id);
            insert({ title: block.title, kind: 'TODO', categoryId, date, time });
            filled.push(time);
          }
        }
        return filled.length - before;
      }),

    /** 내용을 비우면 회고를 지운다. */
    reflect(period: Reflection['period'], startDate: string, content: string) {
      const clean = content.trim();
      if (clean.length > MAX_REFLECTION) {
        throw invalid('회고는 2,000자까지 쓸 수 있어요.');
      }
      if (clean) {
        db.run('INSERT OR REPLACE INTO reflection (period, start_date, content) VALUES (?, ?, ?)', period, startDate, clean);
      } else {
        db.run('DELETE FROM reflection WHERE period = ? AND start_date = ?', period, startDate);
      }
    },
  };
}
