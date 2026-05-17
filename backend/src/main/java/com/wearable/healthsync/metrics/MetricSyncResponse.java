package com.wearable.healthsync.metrics;

import java.util.List;

public record MetricSyncResponse(
        String userId,
        int savedCount,
        List<DailyMetricResponse> metrics) {
}
