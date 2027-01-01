import { defaultCategories } from '@/constants/theme';
import type { Db } from '@/data/db';

const TITLE = 'TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100)';
const MINUTES = `start_minute INTEGER NOT NULL,
    end_minute INTEGER NOT NULL,
    CHECK (start_minute >= 0 AND start_minute < end_minute AND end_minute <= 1440
      AND start_minute % 10 = 0 AND end_minute % 10 = 0)`;
/** 달력에 있는 날짜만 통과한다. */
const isDate = (column: string) => `CHECK (${column} IS date(${column}, '+0 days'))`;

/**
 * 시각은 플래너 날짜(새벽 3시 시작)와 그날 새벽 3시부터 지난 분(0~1440)으로 저장한다.
 * 이미 배포한 단계는 고치지 않고 배열 끝에 새 단계를 더한다.
 * 백업 파일도 이 표와 열 이름을 그대로 쓰므로, 복원할 때 여기의 조건으로 값을 검사한다.
 */
const migrations = [
  `
  CREATE TABLE settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    sleep_start_minute INTEGER NOT NULL DEFAULT 1260 CHECK (sleep_start_minute BETWEEN 0 AND 1430 AND sleep_start_minute % 10 = 0),
    sleep_end_minute INTEGER NOT NULL DEFAULT 240 CHECK (sleep_end_minute BETWEEN 0 AND 1430 AND sleep_end_minute % 10 = 0),
    week_start_day INTEGER NOT NULL DEFAULT 1 CHECK (week_start_day BETWEEN 1 AND 7),
    onboarded INTEGER NOT NULL DEFAULT 0 CHECK (onboarded IN (0, 1)),
    CHECK (sleep_start_minute <> sleep_end_minute)
  ) STRICT;

  CREATE TABLE category (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE CHECK (length(name) BETWEEN 1 AND 20),
    color TEXT NOT NULL CHECK (color GLOB '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'),
    sort_order INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE todo (
    id INTEGER PRIMARY KEY,
    category_id INTEGER REFERENCES category (id) ON DELETE SET NULL,
    title ${TITLE},
    week_start_date TEXT NOT NULL ${isDate('week_start_date')},
    important INTEGER NOT NULL CHECK (important IN (0, 1)),
    target_count INTEGER NOT NULL CHECK (target_count BETWEEN 1 AND 20),
    estimated_minutes INTEGER CHECK (estimated_minutes BETWEEN 10 AND 720 AND estimated_minutes % 10 = 0)
  ) STRICT;
  CREATE INDEX ix_todo_week ON todo (week_start_date);
  CREATE INDEX ix_todo_category ON todo (category_id);

  -- 매주 반복하는 일정은 요일마다 한 줄(day_of_week), 한 번만 있는 일정은 날짜(date)로 저장한다.
  CREATE TABLE fixed_schedule (
    id INTEGER PRIMARY KEY,
    title ${TITLE},
    day_of_week INTEGER CHECK (day_of_week BETWEEN 1 AND 7),
    date TEXT ${isDate('date')},
    valid_from TEXT ${isDate('valid_from')},
    valid_until TEXT ${isDate('valid_until')},
    external_id TEXT UNIQUE,
    ${MINUTES},
    CHECK ((day_of_week IS NULL) <> (date IS NULL))
  ) STRICT;

  CREATE TABLE fixed_check (
    fixed_id INTEGER NOT NULL REFERENCES fixed_schedule (id) ON DELETE CASCADE,
    date TEXT NOT NULL ${isDate('date')},
    status TEXT NOT NULL CHECK (status IN ('DONE', 'PARTIAL', 'MISSED')),
    PRIMARY KEY (fixed_id, date)
  ) STRICT;
  CREATE INDEX ix_fixed_check_date ON fixed_check (date);

  CREATE TABLE plan_block (
    id INTEGER PRIMARY KEY,
    todo_id INTEGER NOT NULL REFERENCES todo (id) ON DELETE CASCADE,
    date TEXT NOT NULL ${isDate('date')},
    status TEXT NOT NULL DEFAULT 'NONE' CHECK (status IN ('NONE', 'DONE', 'PARTIAL', 'MISSED')),
    ${MINUTES}
  ) STRICT;
  CREATE INDEX ix_plan_block_date ON plan_block (date);
  CREATE INDEX ix_plan_block_todo ON plan_block (todo_id);

  CREATE TABLE do_record (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('TODO', 'FIXED', 'OTHER')),
    category_id INTEGER REFERENCES category (id) ON DELETE SET NULL,
    title ${TITLE},
    date TEXT NOT NULL ${isDate('date')},
    ${MINUTES}
  ) STRICT;
  CREATE INDEX ix_do_record_date ON do_record (date);
  CREATE INDEX ix_do_record_category ON do_record (category_id);

  CREATE TABLE reflection (
    period TEXT NOT NULL CHECK (period IN ('DAY', 'WEEK')),
    start_date TEXT NOT NULL ${isDate('start_date')},
    content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 2000),
    PRIMARY KEY (period, start_date)
  ) STRICT;

  -- 이 휴대폰에만 두는 값. 백업에 넣지 않고, 복원해도 그대로 둔다.
  CREATE TABLE device (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;
  `,
];

export const SCHEMA_VERSION = migrations.length;

/** 표를 만들거나 최신 구조로 바꾼다. */
export function migrate(db: Db) {
  db.exec('PRAGMA foreign_keys = ON');
  const [{ user_version: version }] = db.all<{ user_version: number }>('PRAGMA user_version');
  if (version > SCHEMA_VERSION) {
    throw new Error(`이 앱보다 새로운 저장소입니다: ${version}`);
  }
  if (version === SCHEMA_VERSION) {
    return;
  }
  db.transaction(() => {
    migrations.slice(version).forEach((sql) => db.exec(sql));
    if (version === 0) {
      seed(db);
    }
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

/** 처음 시작할 때의 설정과 영역. */
export function seed(db: Db) {
  db.run('INSERT INTO settings (id) VALUES (1)');
  defaultCategories.forEach(({ name, color }, i) =>
    db.run('INSERT INTO category (name, color, sort_order) VALUES (?, ?, ?)', name, color, i),
  );
}
