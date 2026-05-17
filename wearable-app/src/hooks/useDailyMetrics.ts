import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMetricRange, getTodaySnapshot, getUnsyncedBatch, markSynced } from '../db/repository';
import { syncLastNDays } from '../health/sync';
import { initializeHealthConnect } from '../health/permissions';
import { useUserStore } from '../store/userStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  postMetricSyncBatch,
  uploadUnsyncedDailyMetrics,
  type MetricSyncUploadSummary,
} from '../api/metricSync';
import { manualSyncDailyMetrics } from '../sync/manualSync';
import type { MetricKey } from '../health/types';

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function useTodaySnapshot() {
  const userId = useUserStore((s) => s.userId);
  return useQuery({
    queryKey: ['today-snapshot', userId],
    enabled: !!userId,
    queryFn: () => getTodaySnapshot(userId!, isoDate(new Date())),
  });
}

export function useMetricHistory(metric: MetricKey, days: number) {
  const userId = useUserStore((s) => s.userId);
  return useQuery({
    queryKey: ['metric-history', userId, metric, days],
    enabled: !!userId,
    queryFn: async () => {
      const to = new Date();
      const from = new Date();
      from.setDate(to.getDate() - (days - 1));
      return getMetricRange(userId!, metric, isoDate(from), isoDate(to));
    },
  });
}

export function useManualSync() {
  const userId = useUserStore((s) => s.userId);
  const apiUrl = useSettingsStore((s) => s.apiUrl);
  const qc = useQueryClient();
  return useMutation<MetricSyncUploadSummary, Error, number | undefined>({
    mutationFn: async (days: number = 7) => {
      if (!userId) throw new Error('No userId');
      return manualSyncDailyMetrics({
        userId,
        apiUrl,
        days,
        deps: {
          initializeHealthConnect,
          syncLastNDays,
          uploadUnsyncedDailyMetrics,
          uploadDeps: {
            getUnsyncedBatch,
            markSynced,
            postBatch: postMetricSyncBatch,
          },
          invalidateVisibleMetrics: async () => {
            await qc.invalidateQueries({ queryKey: ['today-snapshot'] });
            await qc.invalidateQueries({ queryKey: ['metric-history'] });
          },
        },
      });
    },
  });
}
