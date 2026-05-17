import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import { syncLastNDays } from '../health/sync';
import { initializeHealthConnect, hasAllPermissions } from '../health/permissions';
import { useUserStore } from '../store/userStore';
import { useSettingsStore } from '../store/settingsStore';
import { getUnsyncedBatch, markSynced } from '../db/repository';
import { postMetricSyncBatch, uploadUnsyncedDailyMetrics } from '../api/metricSync';
import { backgroundSyncDailyMetrics, type BackgroundSyncStatus } from '../sync/backgroundSync';

export const BACKGROUND_SYNC_TASK = 'health-connect-background-sync';

TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  try {
    const result = await backgroundSyncDailyMetrics({
      deps: {
        initializeHealthConnect,
        hasAllPermissions,
        getMobileUserId: () => useUserStore.getState().userId,
        hydrateMobileUserId: async () => {
          await useUserStore.getState().hydrate();
          return useUserStore.getState().userId;
        },
        getApiUrl: () => useSettingsStore.getState().apiUrl,
        hydrateApiUrl: async () => {
          await useSettingsStore.getState().hydrate();
          return useSettingsStore.getState().apiUrl;
        },
        syncLastNDays,
        uploadUnsyncedDailyMetrics,
        uploadDeps: {
          getUnsyncedBatch,
          markSynced,
          postBatch: postMetricSyncBatch,
        },
      },
    });
    return toBackgroundFetchResult(result.status);
  } catch (err) {
    console.warn('[bg-sync] failed', err);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

function toBackgroundFetchResult(status: BackgroundSyncStatus): BackgroundFetch.BackgroundFetchResult {
  if (status === 'newData') return BackgroundFetch.BackgroundFetchResult.NewData;
  if (status === 'failed') return BackgroundFetch.BackgroundFetchResult.Failed;
  return BackgroundFetch.BackgroundFetchResult.NoData;
}

export async function registerBackgroundSync(intervalMinutes: number): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK);
  if (isRegistered) {
    await BackgroundFetch.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
  }
  await BackgroundFetch.registerTaskAsync(BACKGROUND_SYNC_TASK, {
    minimumInterval: Math.max(15, intervalMinutes) * 60,
    stopOnTerminate: false,
    startOnBoot: true,
  });
}

export async function unregisterBackgroundSync(): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK);
  if (isRegistered) await BackgroundFetch.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
}
