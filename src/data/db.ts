export type Value = string | number | null;

/** 저장소가 쓰는 SQLite 기능. 앱은 expo-sqlite, 테스트는 node:sqlite로 연결한다. */
export type Db = {
  exec: (sql: string) => void;
  all: <T>(sql: string, ...params: Value[]) => T[];
  /** 새로 넣은 줄의 id를 돌려준다. */
  run: (sql: string, ...params: Value[]) => number;
  /** 도중에 오류가 나면 모두 되돌린다. 겹쳐 부를 수 없다. */
  transaction: <T>(action: () => T) => T;
};

/** 표시 없이 물음표만 늘어놓는다. IN (?, ?) */
export const marks = (values: unknown[]) => values.map(() => '?').join(', ');
