import * as SQLite from 'expo-sqlite';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (dbPromise) return dbPromise;
  dbPromise = (async () => {
    const db = await SQLite.openDatabaseAsync('wearable.db');
    await migrate(db);
    dbInstance = db;
    return db;
  })();
  try {
    return await dbPromise;
  } finally {
    dbPromise = null;
  }
}

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS daily_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      metric TEXT NOT NULL,
      date TEXT NOT NULL,
      value REAL NOT NULL,
      synced_to_api INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, metric, date)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_metrics_date ON daily_metrics(date);
    CREATE INDEX IF NOT EXISTS idx_daily_metrics_unsynced ON daily_metrics(synced_to_api) WHERE synced_to_api = 0;
    CREATE TABLE IF NOT EXISTS app_kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}
