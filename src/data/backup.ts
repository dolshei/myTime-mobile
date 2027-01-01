import { marks, type Db, type Value } from '@/data/db';
import { SCHEMA_VERSION, seed } from '@/data/schema';
import { readMe } from '@/data/settings';
import { AppError } from '@/lib/app-error';

const APP = 'mytime-mobile';

/** 백업에 넣는 표와 열. 다른 표를 가리키는 표는 그 표보다 뒤에 둔다. */
const TABLES = {
  settings: ['id', 'sleep_start_minute', 'sleep_end_minute', 'week_start_day', 'onboarded'],
  category: ['id', 'name', 'color', 'sort_order'],
  todo: ['id', 'category_id', 'title', 'week_start_date', 'important', 'target_count', 'estimated_minutes'],
  fixed_schedule: ['id', 'title', 'day_of_week', 'date', 'valid_from', 'valid_until', 'external_id', 'start_minute', 'end_minute'],
  fixed_check: ['fixed_id', 'date', 'status'],
  plan_block: ['id', 'todo_id', 'date', 'status', 'start_minute', 'end_minute'],
  do_record: ['id', 'kind', 'category_id', 'title', 'date', 'start_minute', 'end_minute'],
  reflection: ['period', 'start_date', 'content'],
} as const;

type Table = keyof typeof TABLES;
type Rows = Record<string, Value>[];
const tables = Object.keys(TABLES) as Table[];

/** version은 저장소의 구조 버전이다. 구조를 바꾸면 parse에서 이전 버전을 새 구조로 바꿔야 한다. */
type Backup = { app: typeof APP; version: number; createdAt: string; data: Record<Table, Rows> };
export type BackupSummary = { createdAt: string; todos: number; fixed: number; records: number; reflections: number };

const LAST_BACKUP = 'last-backup';
const BEFORE_RESTORE = 'before-restore';

const broken = () => new AppError('BACKUP_BROKEN', 'MyTime 백업 파일이 아니거나 파일이 손상되었어요.');

function parse(text: string): Backup {
  let backup: Partial<Backup> | null;
  try {
    backup = JSON.parse(text) as Partial<Backup> | null;
  } catch {
    throw broken();
  }
  if (backup?.app !== APP || !Number.isInteger(backup.version) || Number.isNaN(Date.parse(String(backup.createdAt)))) {
    throw broken();
  }
  if (Number(backup.version) > SCHEMA_VERSION) {
    throw new AppError('BACKUP_TOO_NEW', '더 새로운 버전의 앱에서 만든 백업이에요. 앱을 업데이트한 뒤 복원해 주세요.');
  }
  if (!tables.every((table) => Array.isArray(backup.data?.[table])) || backup.data?.settings.length !== 1) {
    throw broken();
  }
  return backup as Backup;
}

/** 휴대폰의 모든 계획과 기록을 글 하나로 만들고 되돌린다. */
export function backupStore(db: Db, now: () => Date) {
  const readDevice = (key: string) => db.all<{ value: string }>('SELECT value FROM device WHERE key = ?', key)[0]?.value;
  const writeDevice = (key: string, value: string) =>
    db.run('INSERT OR REPLACE INTO device (key, value) VALUES (?, ?)', key, value);

  function dump(): string {
    const data = Object.fromEntries(tables.map((table) => [table, db.all(`SELECT ${TABLES[table].join(', ')} FROM ${table}`)]));
    return JSON.stringify({ app: APP, version: SCHEMA_VERSION, createdAt: now().toISOString(), data });
  }

  const clear = () => [...tables].reverse().forEach((table) => db.run(`DELETE FROM ${table}`));

  function replaceAll({ data }: Backup) {
    clear();
    try {
      for (const table of tables) {
        const columns = TABLES[table];
        const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${marks([...columns])})`;
        data[table].forEach((row) => db.run(sql, ...columns.map((column) => row[column] ?? null)));
      }
    } catch {
      // 값의 형식과 범위, 서로의 연결은 표의 조건이 검사한다.
      throw broken();
    }
  }

  /** 실제로 넣어 본 뒤 되돌려서, 지금의 데이터를 바꾸지 않고 복원할 수 있는 백업인지 확인한다. */
  function rehearse(backup: Backup) {
    const undo = new Error('rehearsal');
    try {
      db.transaction(() => {
        replaceAll(backup);
        throw undo;
      });
    } catch (error) {
      if (error !== undo) {
        throw error;
      }
    }
  }

  return {
    createBackup: () => db.transaction(dump),

    /** 백업 파일을 내보낸 뒤에 부른다. */
    markBackedUp() {
      writeDevice(LAST_BACKUP, now().toISOString());
    },
    lastBackupAt: (): string | null => readDevice(LAST_BACKUP) ?? null,

    /** 복원하기 전에 보여줄 내용. 백업 파일이 아니면 오류를 낸다. */
    readBackup(text: string): BackupSummary {
      const backup = parse(text);
      rehearse(backup);
      const { createdAt, data } = backup;
      return {
        createdAt,
        todos: data.todo.length,
        fixed: data.fixed_schedule.length,
        records: data.do_record.length,
        reflections: data.reflection.length,
      };
    },

    /** 지금의 데이터를 백업으로 모두 바꾼다. 바꾸기 전의 데이터는 한 번 되돌릴 수 있게 남긴다. */
    restoreBackup(text: string) {
      const backup = parse(text);
      db.transaction(() => {
        const previous = readMe(db).onboarded ? dump() : null;
        replaceAll(backup);
        db.run('UPDATE settings SET onboarded = 1');
        if (previous) {
          writeDevice(BEFORE_RESTORE, previous);
        }
      });
    },

    /** 마지막으로 복원하기 전의 데이터가 언제까지의 것인지. 없으면 null. */
    undoableAt(): string | null {
      const previous = readDevice(BEFORE_RESTORE);
      return previous ? parse(previous).createdAt : null;
    },

    /** 복원하기 전으로 되돌린다. 다시 부르면 복원한 상태로 돌아간다. */
    undoRestore() {
      const previous = readDevice(BEFORE_RESTORE);
      if (previous) {
        this.restoreBackup(previous);
      }
    },

    /** 이 휴대폰의 모든 데이터와 설정을 지우고 처음 상태로 만든다. */
    eraseAll() {
      db.transaction(() => {
        clear();
        db.run('DELETE FROM device');
        seed(db);
      });
    },
  };
}
