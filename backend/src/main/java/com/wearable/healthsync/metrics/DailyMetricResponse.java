package com.wearable.healthsync.metrics;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailyMetricResponse(
        Long id,
        String userId,
        MetricKey metric,
        LocalDate date,
        BigDecimal value) {

    static DailyMetricResponse from(DailyMetric metric) {
        return new DailyMetricResponse(
                metric.getId(),
                metric.getUserId(),
                metric.getMetric(),
                metric.getDate(),
                metric.getValue());
    }
}
