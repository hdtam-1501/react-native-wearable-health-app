package com.wearable.healthsync.metrics;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import java.util.Arrays;

public enum MetricKey {
    STEPS("steps"),
    HEART_RATE("heartRate"),
    SLEEP("sleep"),
    CALORIES("calories");

    private final String apiName;

    MetricKey(String apiName) {
        this.apiName = apiName;
    }

    @JsonValue
    public String getApiName() {
        return apiName;
    }

    @JsonCreator
    public static MetricKey fromApiName(String value) {
        return Arrays.stream(values())
                .filter(metric -> metric.apiName.equals(value))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported metric: " + value));
    }
}
