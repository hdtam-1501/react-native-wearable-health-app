import type {
  MetricSyncUploadSummary,
  UploadDependencies,
} from '../api/metricSync';

export const BACKGROUND_SYNC_RECENT_DAYS = 2;

export type BackgroundSyncStatus = 'newData' | 'noData' | 'failed';

export type BackgroundSyncDependencies = {
  initializeHealthConnect: () => Promise<unknown>;
  hasAllPermissions: () => Promise<boolean>;
  getMobileUserId: () => Promise<string | null> | string | null;
  hydrateMobileUserId: () => Promise<string | null>;
  getApiUrl: () => Promise<string> | string;
  hydrateApiUrl: () => Promise<string>;
  syncLastNDays: (userId: string, days: number) => Promise<void>;
  uploadUnsyncedDailyMetrics: (
    apiUrl: string,
    deps: UploadDependencies
  ) => Promise<MetricSyncUploadSummary>;
  uploadDeps: UploadDependencies;
};

export type BackgroundSyncRequest = {
  deps: BackgroundSyncDependencies;
  days?: number;
};

export async function backgroundSyncDailyMetrics({
  deps,
  days = BACKGROUND_SYNC_RECENT_DAYS,
}: BackgroundSyncRequest): Promise<{ status: BackgroundSyncStatus }> {
  await deps.initializeHealthConnect();
  if (!(await deps.hasAllPermissions())) {
    return { status: 'noData' };
  }

  const userId = (await deps.getMobileUserId()) ?? (await deps.hydrateMobileUserId());
  if (!userId) {
    return { status: 'failed' };
  }

  const apiUrl = (await deps.getApiUrl()) || (await deps.hydrateApiUrl());
  if (!apiUrl) {
    return { status: 'noData' };
  }

  await deps.syncLastNDays(userId, days);
  const summary = await deps.uploadUnsyncedDailyMetrics(apiUrl, deps.uploadDeps);
  if (summary.rejected > 0 || summary.failed > 0) {
    return { status: 'failed' };
  }

  return { status: summary.attempted > 0 ? 'newData' : 'noData' };
}
