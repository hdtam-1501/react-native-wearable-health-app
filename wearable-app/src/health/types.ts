export type MetricKey = 'steps' | 'heartRate' | 'sleep' | 'calories';

export const METRIC_LABELS: Record<MetricKey, string> = {
  steps: 'Steps',
  heartRate: 'Heart Rate',
  sleep: 'Sleep',
  calories: 'Calories',
};

export const METRIC_UNITS: Record<MetricKey, string> = {
  steps: 'steps',
  heartRate: 'bpm',
  sleep: 'hours',
  calories: 'kcal',
};

export type DailyMetric = {
  id?: number;
  userId: string;
  metric: MetricKey;
  date: string;
  value: number;
  syncedToApi: 0 | 1;
  createdAt: string;
};
