package com.wearable.healthsync.metrics;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;

@RestController
@Validated
@RequestMapping("/api/v1")
public class MetricSyncController {

    private final MetricSyncService service;

    MetricSyncController(MetricSyncService service) {
        this.service = service;
    }

    @PostMapping("/metric-sync/batches")
    MetricSyncResponse syncBatch(@Valid @RequestBody MetricSyncBatchRequest request) {
        return service.syncBatch(request);
    }

    @GetMapping("/users/{userId}/metrics/today")
    List<DailyMetricResponse> todaySnapshot(@PathVariable @ValidUserId String userId) {
        return service.getTodaySnapshot(userId);
    }

    @GetMapping("/users/{userId}/metrics/{metric}")
    List<DailyMetricResponse> metricHistory(
            @PathVariable @ValidUserId String userId,
            @PathVariable MetricKey metric,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.getMetricHistory(userId, metric, from, to);
    }
}
