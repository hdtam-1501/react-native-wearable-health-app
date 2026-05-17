package com.wearable.healthsync.metrics;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "daily_metrics",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_daily_metric_user_metric_date",
                columnNames = {"user_id", "metric", "metric_date"}))
public class DailyMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private MetricKey metric;

    @Column(name = "metric_date", nullable = false)
    private LocalDate date;

    @Column(name = "metric_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal value;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected DailyMetric() {
    }

    DailyMetric(String userId, MetricKey metric, LocalDate date, BigDecimal value) {
        this.userId = userId;
        this.metric = metric;
        this.date = date;
        this.value = value;
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    public Long getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public MetricKey getMetric() {
        return metric;
    }

    public LocalDate getDate() {
        return date;
    }

    public BigDecimal getValue() {
        return value;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    void updateValue(BigDecimal value) {
        this.value = value;
        this.updatedAt = Instant.now();
    }
}
