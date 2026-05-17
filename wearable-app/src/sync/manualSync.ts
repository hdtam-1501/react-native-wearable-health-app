import type {
  MetricSyncUploadSummary,
  UploadDependencies,
} from '../api/metricSync';

export type ManualSyncDependencies = {
  initializeHealthConnect: () => Promise<unknown>;
  syncLastNDays: (userId: string, days: number) => Promise<void>;
  uploadUnsyncedDailyMetrics: (
    apiUrl: string,
    deps: UploadDependencies
  ) => Promise<MetricSyncUploadSummary>;
  invalidateVisibleMetrics: () => Promise<void> | void;
  uploadDeps: UploadDependencies;
};

export type ManualSyncRequest = {
  userId: string;
  apiUrl: string;
  days?: number;
  deps: ManualSyncDependencies;
};

export async function manualSyncDailyMetrics({
  userId,
  apiUrl,
  days = 7,
  deps,
}: ManualSyncRequest): Promise<MetricSyncUploadSummary> {
  if (!apiUrl.trim()) {
    throw new Error('API endpoint is not configured');
  }

  await deps.initializeHealthConnect();
  await deps.syncLastNDays(userId, days);

  const summary = await deps.uploadUnsyncedDailyMetrics(apiUrl, deps.uploadDeps);
  if (summary.rejected > 0) {
    throw new Error(withUploadDetails('Metric Sync Service rejected the batch', summary));
  }
  if (summary.failed > 0) {
    throw new Error(withUploadDetails('Metric Sync Service could not be reached', summary));
  }

  await deps.invalidateVisibleMetrics();
  return summary;
}

function withUploadDetails(message: string, summary: MetricSyncUploadSummary): string {
  return summary.errors?.length ? `${message}: ${summary.errors.join('; ')}` : message;
}
