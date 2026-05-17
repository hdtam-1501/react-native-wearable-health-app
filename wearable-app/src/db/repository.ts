import { getDb } from './index';
import type { DailyMetric, MetricKey } from '../health/types';

export async function upsertDailyMetric(row: {
  userId: string;
  metric: MetricKey;
  date: string;
  value: number;
}): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO daily_metrics (user_id, metric, date, value, synced_to_api)
     VALUES (?, ?, ?, ?, 0)
     ON CONFLICT(user_id, metric, date)
     DO UPDATE SET value = excluded.value, synced_to_api = 0`,
    [row.userId, row.metric, row.date, row.value]
  );
}

export async function getMetricRange(
  userId: string,
  metric: MetricKey,
  fromDate: string,
  toDate: string
): Promise<DailyMetric[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<any>(
    `SELECT id, user_id as userId, metric, date, value,
            synced_to_api as syncedToApi, created_at as createdAt
     FROM daily_metrics
     WHERE user_id = ? AND metric = ? AND date BETWEEN ? AND ?
     ORDER BY date ASC`,
    [userId, metric, fromDate, toDate]
  );
  return rows as DailyMetric[];
}

export async function getTodaySnapshot(
  userId: string,
  isoDate: string
): Promise<Partial<Record<MetricKey, number>>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ metric: MetricKey; value: number }>(
    `SELECT metric, value FROM daily_metrics WHERE user_id = ? AND date = ?`,
    [userId, isoDate]
  );
  const out: Partial<Record<MetricKey, number>> = {};
  for (const r of rows) out[r.metric] = r.value;
  return out;
}

export async function getUnsyncedBatch(limit = 500): Promise<DailyMetric[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<any>(
    `SELECT id, user_id as userId, metric, date, value,
            synced_to_api as syncedToApi, created_at as createdAt
     FROM daily_metrics
     WHERE synced_to_api = 0
     ORDER BY date ASC
     LIMIT ?`,
    [limit]
  );
  return rows as DailyMetric[];
}

export async function markSynced(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  const placeholders = ids.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE daily_metrics SET synced_to_api = 1 WHERE id IN (${placeholders})`,
    ids
  );
}
