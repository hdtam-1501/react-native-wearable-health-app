package com.wearable.healthsync.metrics;

import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MetricSyncService {

    private final DailyMetricRepository repository;
    private final Clock clock;

    MetricSyncService(DailyMetricRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Transactional
    public synchronized MetricSyncResponse syncBatch(MetricSyncBatchRequest request) {
        rejectDuplicateMetrics(request.metrics());

        List<DailyMetricResponse> saved = request.metrics().stream()
                .map(item -> upsertMetric(request.userId(), item))
                .map(DailyMetricResponse::from)
                .toList();

        return new MetricSyncResponse(request.userId(), saved.size(), saved);
    }

    @Transactional(readOnly = true)
    public List<DailyMetricResponse> getTodaySnapshot(String userId) {
        LocalDate today = LocalDate.now(clock);
        return repository.findByUserIdAndDateOrderByMetricAsc(userId, today).stream()
                .map(DailyMetricResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DailyMetricResponse> getMetricHistory(
            String userId,
            MetricKey metric,
            LocalDate from,
            LocalDate to) {
        if (from.isAfter(to)) {
            throw new InvalidMetricBatchException("from must be on or before to");
        }

        return repository.findByUserIdAndMetricAndDateBetweenOrderByDateAsc(userId, metric, from, to).stream()
                .map(DailyMetricResponse::from)
                .toList();
    }

    private DailyMetric upsertMetric(String userId, DailyMetricRequest request) {
        return repository.findByUserIdAndMetricAndDate(userId, request.metric(), request.date())
                .map(existing -> {
                    existing.updateValue(request.value());
                    return existing;
                })
                .orElseGet(() -> repository.save(new DailyMetric(
                        userId,
                        request.metric(),
                        request.date(),
                        request.value())));
    }

    private void rejectDuplicateMetrics(List<DailyMetricRequest> metrics) {
        Set<String> seen = new HashSet<>();
        for (DailyMetricRequest metric : metrics) {
            String key = metric.metric().getApiName() + "|" + metric.date();
            if (!seen.add(key)) {
                throw new InvalidMetricBatchException(
                        "duplicate metric/date in batch: " + metric.metric().getApiName() + " " + metric.date());
            }
        }
    }
}
