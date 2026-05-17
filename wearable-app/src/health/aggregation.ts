import type { MetricKey } from './types';

export type AggregatedDailyMetric = {
  metric: MetricKey;
  date: string;
  value: number;
};

type TimeRangeFilter = {
  operator: 'between';
  startTime: string;
  endTime: string;
};

type AggregateRecordRequest = {
  recordType: 'Steps' | 'TotalCaloriesBurned';
  timeRangeFilter: TimeRangeFilter;
};

type AggregateRecordResult = {
  COUNT_TOTAL?: number;
  ENERGY_TOTAL?: {
    inKilocalories?: number;
  };
};

type HealthRecord = {
  samples?: { beatsPerMinute: number }[];
  startTime?: string;
  endTime?: string;
};

type ReadRecordType = 'HeartRate' | 'SleepSession';

export type HealthConnectClient = {
  aggregateRecord: (request: AggregateRecordRequest) => Promise<unknown>;
  readRecords: (
    recordType: ReadRecordType,
    options: { timeRangeFilter: TimeRangeFilter }
  ) => Promise<{ records: unknown[] }>;
};

export const HEALTH_CONNECT_METRICS: MetricKey[] = ['steps', 'heartRate', 'sleep', 'calories'];

export async function aggregateHealthConnectDailyMetric(
  metric: MetricKey,
  day: Date,
  client: HealthConnectClient
): Promise<AggregatedDailyMetric> {
  return {
    metric,
    date: toLocalIsoDate(day),
    value: await READERS[metric](day, client),
  };
}

export async function aggregateHealthConnectDailyMetrics(
  day: Date,
  client: HealthConnectClient
): Promise<AggregatedDailyMetric[]> {
  const values: AggregatedDailyMetric[] = [];
  for (const metric of HEALTH_CONNECT_METRICS) {
    values.push(await aggregateHealthConnectDailyMetric(metric, day, client));
  }
  return values;
}

function dayBoundsIso(day: Date): { start: string; end: string } {
  const { start, end } = dayBoundsMs(day);
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

function dayBoundsMs(day: Date): { start: number; end: number } {
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);
  return { start: start.getTime(), end: end.getTime() };
}

function toLocalIsoDate(day: Date): string {
  const year = day.getFullYear();
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

async function aggregateSteps(day: Date, client: HealthConnectClient): Promise<number> {
  const { start, end } = dayBoundsIso(day);
  const result = await client.aggregateRecord({
    recordType: 'Steps',
    timeRangeFilter: { operator: 'between', startTime: start, endTime: end },
  }) as AggregateRecordResult | undefined;
  return result?.COUNT_TOTAL ?? 0;
}

async function aggregateCalories(day: Date, client: HealthConnectClient): Promise<number> {
  const { start, end } = dayBoundsIso(day);
  const result = await client.aggregateRecord({
    recordType: 'TotalCaloriesBurned',
    timeRangeFilter: { operator: 'between', startTime: start, endTime: end },
  }) as AggregateRecordResult | undefined;
  return result?.ENERGY_TOTAL?.inKilocalories ?? 0;
}

async function averageHeartRate(day: Date, client: HealthConnectClient): Promise<number> {
  const { start, end } = dayBoundsIso(day);
  const { records } = await client.readRecords('HeartRate', {
    timeRangeFilter: { operator: 'between', startTime: start, endTime: end },
  });

  let count = 0;
  let total = 0;
  for (const rec of records as HealthRecord[]) {
    for (const sample of rec.samples ?? []) {
      if (!Number.isFinite(sample.beatsPerMinute)) continue;
      total += sample.beatsPerMinute;
      count += 1;
    }
  }
  return count > 0 ? Math.round(total / count) : 0;
}

async function sleepHours(day: Date, client: HealthConnectClient): Promise<number> {
  const bounds = dayBoundsMs(day);
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 1);
  const end = new Date(day);
  end.setHours(23, 59, 59, 999);

  const { records } = await client.readRecords('SleepSession', {
    timeRangeFilter: {
      operator: 'between',
      startTime: start.toISOString(),
      endTime: end.toISOString(),
    },
  });

  let totalMs = 0;
  for (const rec of records as HealthRecord[]) {
    if (!rec.startTime || !rec.endTime) continue;
    const startedAt = new Date(rec.startTime).getTime();
    const endedAt = new Date(rec.endTime).getTime();
    if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) continue;
    const overlapStart = Math.max(startedAt, bounds.start);
    const overlapEnd = Math.min(endedAt, bounds.end);
    totalMs += Math.max(0, overlapEnd - overlapStart);
  }
  return +(totalMs / 3_600_000).toFixed(2);
}

const READERS: Record<MetricKey, (day: Date, client: HealthConnectClient) => Promise<number>> = {
  steps: aggregateSteps,
  heartRate: averageHeartRate,
  sleep: sleepHours,
  calories: aggregateCalories,
};
