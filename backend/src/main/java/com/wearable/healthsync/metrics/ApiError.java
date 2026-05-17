package com.wearable.healthsync.metrics;

import java.time.Instant;
import java.util.List;

public record ApiError(
        Instant timestamp,
        int status,
        String error,
        List<String> details) {

    static ApiError badRequest(List<String> details) {
        return new ApiError(Instant.now(), 400, "Bad Request", details);
    }
}
