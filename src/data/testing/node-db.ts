import { DatabaseSync } from 'node:sqlite';

import type { Db } from '@/data/db';

/** 테스트에서 쓰는 메모리 저장소. 휴대폰과 같은 SQL을 그대로 실행한다. */
export function nodeDb(): Db {
  const database = new DatabaseSync(':memory:');
  return {
    exec: (sql) => database.exec(sql),
    all: <T>(sql: string, ...params: (string | number | null)[]) =>
      database.prepare(sql).all(...params).map((row) => ({ ...row })) as T[],
    run: (sql, ...params) => Number(database.prepare(sql).run(...params).lastInsertRowid),
    transaction: (action) => {
      database.exec('BEGIN');
      try {
        const result = action();
        database.exec('COMMIT');
        return result;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
