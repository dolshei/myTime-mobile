import { backupStore } from '@/data/backup';
import type { Db } from '@/data/db';
import { plansStore } from '@/data/plans';
import { recordsStore } from '@/data/records';
import { migrate } from '@/data/schema';
import { settingsStore } from '@/data/settings';

export function createStore(db: Db, now: () => Date = () => new Date()) {
  migrate(db);
  return { ...settingsStore(db, now), ...plansStore(db, now), ...recordsStore(db, now), ...backupStore(db, now) };
}
