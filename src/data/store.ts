import { openDatabaseSync } from 'expo-sqlite';

import { createStore } from '@/data/create-store';
import type { Db, Value } from '@/data/db';

/** 양이 적어 한 번에 읽고 쓴다. 동기로 실행하면 앞뒤 작업이 섞이지 않는다. */
function open(): Db {
  const database = openDatabaseSync('mytime.db');
  return {
    exec: (sql) => database.execSync(sql),
    all: <T>(sql: string, ...params: Value[]) => database.getAllSync<T>(sql, params),
    run: (sql, ...params) => database.runSync(sql, params).lastInsertRowId,
    transaction: <T>(action: () => T) => {
      let result: { value: T } | undefined;
      database.withTransactionSync(() => {
        result = { value: action() };
      });
      return result!.value;
    },
  };
}

let opened: ReturnType<typeof createStore> | undefined;

/** 휴대폰의 저장소. 처음 쓸 때 연다. */
export const store = () => (opened ??= createStore(open()));
