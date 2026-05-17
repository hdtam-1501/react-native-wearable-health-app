package com.wearable.healthsync.metrics;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface DailyMetricRepository extends JpaRepository<DailyMetric, Long> {

    Optional<DailyMetric> findByUserIdAndMetricAndDate(String userId, MetricKey metric, LocalDate date);

    List<DailyMetric> findByUserIdAndDateOrderByMetricAsc(String userId, LocalDate date);

    List<DailyMetric> findByUserIdAndMetricAndDateBetweenOrderByDateAsc(
            String userId,
            MetricKey metric,
            LocalDate from,
            LocalDate to);
}
