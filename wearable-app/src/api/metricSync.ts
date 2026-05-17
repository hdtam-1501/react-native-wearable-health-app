import type { DailyMetric, MetricKey } from '../health/types';

export type MetricSyncBatchRequest = {
  userId: string;
  metrics: {
    metric: MetricKey;
    date: string;
    value: number;
  }[];
};

export type MetricSyncUploadResult =
  | { status: 'accepted'; savedCount: number }
  | { status: 'rejected'; message: string }
  | { status: 'transport-error'; message: string };

export type MetricSyncUploadSummary = {
  attempted: number;
  accepted: number;
  rejected: number;
  failed: number;
  errors?: string[];
};

export type UploadDependencies = {
  getUnsyncedBatch: (limit: number) => Promise<DailyMetric[]>;
  markSynced: (ids: number[]) => Promise<void>;
  postBatch: (
    baseUrl: string,
    batch: MetricSyncBatchRequest
  ) => Promise<MetricSyncUploadResult>;
};

export const DEFAULT_UPLOAD_LIMIT = 500;

export async function postMetricSyncBatch(
  baseUrl: string,
  batch: MetricSyncBatchRequest
): Promise<MetricSyncUploadResult> {
  const endpoint = buildMetricSyncUrl(baseUrl);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batch),
    });

    if (!response.ok) {
      const message = await readErrorMessage(response);
      if (response.status >= 500) {
        return {
          status: 'transport-error',
          message,
        };
      }
      return {
        status: 'rejected',
        message,
      };
    }

    const body = (await response.json()) as { savedCount?: number };
    return { status: 'accepted', savedCount: body.savedCount ?? 0 };
  } catch (err) {
    return {
      status: 'transport-error',
      message: err instanceof Error ? err.message : 'Unable to reach Metric Sync Service',
    };
  }
}

export async function uploadUnsyncedDailyMetrics(
  baseUrl: string,
  deps: UploadDependencies,
  limit = DEFAULT_UPLOAD_LIMIT
): Promise<MetricSyncUploadSummary> {
  if (!baseUrl.trim()) {
    throw new Error('API endpoint is not configured');
  }

  const rows = await deps.getUnsyncedBatch(limit);
  const batches = groupRowsByUser(rows);
  const summary: MetricSyncUploadSummary = {
    attempted: rows.length,
    accepted: 0,
    rejected: 0,
    failed: 0,
  };

  for (const batchRows of batches) {
    const result = await deps.postBatch(baseUrl, toBatchRequest(batchRows));
    if (result.status === 'accepted') {
      await deps.markSynced(batchRows.flatMap((row) => (row.id ? [row.id] : [])));
      summary.accepted += batchRows.length;
    } else if (result.status === 'rejected') {
      summary.rejected += batchRows.length;
      addError(summary, result.message);
    } else {
      summary.failed += batchRows.length;
      addError(summary, result.message);
    }
  }

  return summary;
}

function addError(summary: MetricSyncUploadSummary, message: string): void {
  summary.errors = [...(summary.errors ?? []), message];
}

function groupRowsByUser(rows: DailyMetric[]): DailyMetric[][] {
  const groups = new Map<string, DailyMetric[]>();
  for (const row of rows) {
    const group = groups.get(row.userId) ?? [];
    group.push(row);
    groups.set(row.userId, group);
  }
  return [...groups.values()];
}

function toBatchRequest(rows: DailyMetric[]): MetricSyncBatchRequest {
  if (rows.length === 0) {
    throw new Error('Cannot upload an empty Metric Sync Batch');
  }

  return {
    userId: rows[0].userId,
    metrics: rows.map((row) => ({
      metric: row.metric,
      date: row.date,
      value: row.value,
    })),
  };
}

function buildMetricSyncUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/api/v1/metric-sync/batches`;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { details?: string[]; message?: string };
    return body.details?.join(', ') ?? body.message ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}
