package com.wearable.healthsync.metrics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class MetricSyncControllerTest {

    private static final String USER_ID = "4f6b06fb-45f9-4275-a0dd-85afd3cf2863";

    private final MockMvc mvc;

    @Autowired
    MetricSyncControllerTest(MockMvc mvc) {
        this.mvc = mvc;
    }

    @Test
    void uploadsBatchAndReadsHistory() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-16", "value": 7000 },
                                    { "metric": "steps", "date": "2026-05-17", "value": 8123 },
                                    { "metric": "heartRate", "date": "2026-05-17", "value": 72 }
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.savedCount").value(3));

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", USER_ID)
                        .queryParam("from", "2026-05-16")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].value").value(7000.0))
                .andExpect(jsonPath("$[1].value").value(8123.0));
    }

    @Test
    void duplicateUploadUpdatesExistingDailyMetric() throws Exception {
        String firstPayload = """
                {
                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                  "metrics": [
                    { "metric": "calories", "date": "2026-05-15", "value": 2100 }
                  ]
                }
                """;
        String secondPayload = """
                {
                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                  "metrics": [
                    { "metric": "calories", "date": "2026-05-15", "value": 2200 }
                  ]
                }
                """;

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(firstPayload))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(secondPayload))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/users/{userId}/metrics/calories", USER_ID)
                        .queryParam("from", "2026-05-15")
                        .queryParam("to", "2026-05-15"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].value").value(2200.0));
    }

    @Test
    void rejectsWholeBatchWhenDuplicateMetricDateAppearsInSameBatch() throws Exception {
        String duplicateBatchUserId = "bb6a7cd4-04a8-4043-8973-4f5845efedfb";

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "bb6a7cd4-04a8-4043-8973-4f5845efedfb",
                                  "metrics": [
                                    { "metric": "heartRate", "date": "2026-05-16", "value": 69 },
                                    { "metric": "sleep", "date": "2026-05-17", "value": 7.5 },
                                    { "metric": "sleep", "date": "2026-05-17", "value": 8.0 }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/v1/users/{userId}/metrics/heartRate", duplicateBatchUserId)
                        .queryParam("from", "2026-05-16")
                        .queryParam("to", "2026-05-16"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void rejectsInvalidMobileUserIdentifier() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "not-a-user-id",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": 8123 }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidMobileUserIdentifierOnReadEndpoints() throws Exception {
        mvc.perform(get("/api/v1/users/{userId}/metrics/today", "not-a-user-id"))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", "not-a-user-id")
                        .queryParam("from", "2026-05-16")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsUnsupportedMetricKey() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [
                                    { "metric": "distance", "date": "2026-05-17", "value": 5 }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsEmptyMetricSyncBatch() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": []
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsMissingOrNullMetricSyncBatch() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863"
                                }
                                """))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": null
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsMetricItemWithMissingRequiredFields() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [
                                    { "date": "2026-05-17", "value": 8123 },
                                    { "metric": "steps", "value": 8123 },
                                    { "metric": "steps", "date": "2026-05-17" }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsNegativeMetricValue() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": -1 }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsMetricSyncBatchOverMaximumSize() throws Exception {
        StringBuilder metrics = new StringBuilder();
        for (int i = 1; i <= 501; i++) {
            if (i > 1) {
                metrics.append(",");
            }
            metrics.append("""
                    { "metric": "steps", "date": "2026-05-%02d", "value": %d }
                    """.formatted((i % 28) + 1, i));
        }

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [%s]
                                }
                                """.formatted(metrics)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsMalformedMetricDate() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [
                                    { "metric": "steps", "date": "17-05-2026", "value": 8123 }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidHistoryDateRange() throws Exception {
        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", USER_ID)
                        .queryParam("from", "2026-05-18")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void acceptsSingleDayHistoryDateRange() throws Exception {
        String singleDayUserId = "43d5409b-7e12-44db-b36b-e2e1b0537e4c";

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "43d5409b-7e12-44db-b36b-e2e1b0537e4c",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": 8123 }
                                  ]
                                }
                                """))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", singleDayUserId)
                        .queryParam("from", "2026-05-17")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].date").value("2026-05-17"));
    }

    @Test
    void rejectsUnsupportedMetricKeyOnReadEndpoint() throws Exception {
        mvc.perform(get("/api/v1/users/{userId}/metrics/distance", USER_ID)
                        .queryParam("from", "2026-05-16")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void keepsSameMetricDateSeparateByUser() throws Exception {
        String firstUserId = "7fef72cb-c3f3-4388-ac20-06328c08fdea";
        String secondUserId = "384b759f-dc61-4ea0-9f1e-52d8e70fe3bf";

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "7fef72cb-c3f3-4388-ac20-06328c08fdea",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": 6000 }
                                  ]
                                }
                                """))
                .andExpect(status().isOk());

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "384b759f-dc61-4ea0-9f1e-52d8e70fe3bf",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": 9000 }
                                  ]
                                }
                                """))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", firstUserId)
                        .queryParam("from", "2026-05-17")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].value").value(6000.0));

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", secondUserId)
                        .queryParam("from", "2026-05-17")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].value").value(9000.0));
    }

    @Test
    void concurrentUploadsForSameMetricDateLeaveOneServerRecord() throws Exception {
        String concurrentUserId = "978c212e-d047-4434-8410-4179c1213a22";
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            List<Callable<Integer>> uploads = List.of(
                    () -> syncMetricValue(concurrentUserId, 7000).getResponse().getStatus(),
                    () -> syncMetricValue(concurrentUserId, 8000).getResponse().getStatus());

            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> result : executor.invokeAll(uploads)) {
                statuses.add(result.get());
            }

            assertThat(statuses).containsOnly(200);
        } finally {
            executor.shutdownNow();
        }

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", concurrentUserId)
                        .queryParam("from", "2026-05-17")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void returnsMetricHistoryInDateOrder() throws Exception {
        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": 8123 },
                                    { "metric": "steps", "date": "2026-05-15", "value": 6000 },
                                    { "metric": "steps", "date": "2026-05-16", "value": 7000 }
                                  ]
                                }
                                """))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/users/{userId}/metrics/steps", USER_ID)
                        .queryParam("from", "2026-05-15")
                        .queryParam("to", "2026-05-17"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].date").value("2026-05-15"))
                .andExpect(jsonPath("$[1].date").value("2026-05-16"))
                .andExpect(jsonPath("$[2].date").value("2026-05-17"));
    }

    @Test
    void readsTodaySnapshotFromServerDate() throws Exception {
        String todayUserId = "69fa4fd2-d1d1-4976-9af1-9b16ed24a11a";

        mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "69fa4fd2-d1d1-4976-9af1-9b16ed24a11a",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": 8123 }
                                  ]
                                }
                                """))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/users/{userId}/metrics/today", todayUserId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].metric").value("steps"));
    }

    private MvcResult syncMetricValue(String userId, int value) throws Exception {
        return mvc.perform(post("/api/v1/metric-sync/batches")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "userId": "%s",
                                  "metrics": [
                                    { "metric": "steps", "date": "2026-05-17", "value": %d }
                                  ]
                                }
                                """.formatted(userId, value)))
                .andReturn();
    }

    @TestConfiguration
    static class FixedClockConfig {

        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(Instant.parse("2026-05-17T10:00:00Z"), ZoneOffset.UTC);
        }
    }
}
