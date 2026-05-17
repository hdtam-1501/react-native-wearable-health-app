import { readRecords, aggregateRecord } from 'react-native-health-connect';
import { upsertDailyMetric } from '../db/repository';
import type { MetricKey } from './types';
import {
  aggregateHealthConnectDailyMetric,
  aggregateHealthConnectDailyMetrics,
  HEALTH_CONNECT_METRICS,
  type HealthConnectClient,
} from './aggregation';

const HEALTH_CONNECT_CLIENT: HealthConnectClient = {
  aggregateRecord,
  readRecords,
};

export async function aggregateDailyMetrics(day: Date): Promise<Record<MetricKey, number>> {
  const values = {} as Record<MetricKey, number>;
  for (const row of await aggregateHealthConnectDailyMetrics(day, HEALTH_CONNECT_CLIENT)) {
    values[row.metric] = row.value;
  }
  return values;
}

export async function syncDay(userId: string, day: Date): Promise<void> {
  for (const metric of HEALTH_CONNECT_METRICS) {
    try {
      const row = await aggregateHealthConnectDailyMetric(metric, day, HEALTH_CONNECT_CLIENT);
      await upsertDailyMetric({ userId, metric: row.metric, date: row.date, value: row.value });
    } catch (err) {
      console.warn(`[sync] ${metric} for ${day.toISOString().slice(0, 10)} failed`, err);
    }
  }
}

export async function syncLastNDays(userId: string, n: number): Promise<void> {
  const today = new Date();
  for (let i = 0; i < n; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    await syncDay(userId, day);
  }
}
