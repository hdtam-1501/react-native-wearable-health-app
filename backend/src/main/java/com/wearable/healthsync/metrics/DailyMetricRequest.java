package com.wearable.healthsync.metrics;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

public record DailyMetricRequest(
        @NotNull MetricKey metric,
        @NotNull LocalDate date,
        @NotNull @DecimalMin("0.0") BigDecimal value) {
}
