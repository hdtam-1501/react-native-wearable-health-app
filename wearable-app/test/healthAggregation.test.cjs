const assert = require('node:assert/strict');
const test = require('node:test');

const {
  aggregateHealthConnectDailyMetric,
  aggregateHealthConnectDailyMetrics,
} = require('../build/test-src/health/aggregation.js');

const day = new Date(2026, 4, 17, 12, 0, 0, 0);

function localInstant(year, month, date, hour, minute = 0) {
  return new Date(year, month - 1, date, hour, minute, 0, 0).toISOString();
}

function createHealthConnectClient({ aggregateResults = {}, recordResults = {} } = {}) {
  const calls = {
    aggregate: [],
    read: [],
  };

  return {
    calls,
    client: {
      async aggregateRecord(request) {
        calls.aggregate.push(request);
        return aggregateResults[request.recordType];
      },
      async readRecords(recordType, options) {
        calls.read.push({ recordType, options });
        return { records: recordResults[recordType] ?? [] };
      },
    },
  };
}

test('aggregates steps into a Daily Metric for the requested calendar date', async () => {
  const { calls, client } = createHealthConnectClient({
    aggregateResults: {
      Steps: { COUNT_TOTAL: 1234 },
    },
  });

  const result = await aggregateHealthConnectDailyMetric('steps', day, client);

  assert.deepEqual(result, { metric: 'steps', date: '2026-05-17', value: 1234 });
  assert.equal(calls.aggregate[0].recordType, 'Steps');
  assert.equal(calls.aggregate[0].timeRangeFilter.operator, 'between');
});

test('aggregates heart rate into a rounded daily average Daily Metric', async () => {
  const { client } = createHealthConnectClient({
    recordResults: {
      HeartRate: [
        { samples: [{ beatsPerMinute: 62 }, { beatsPerMinute: 81 }] },
        { samples: [{ beatsPerMinute: 100 }] },
      ],
    },
  });

  const result = await aggregateHealthConnectDailyMetric('heartRate', day, client);

  assert.deepEqual(result, { metric: 'heartRate', date: '2026-05-17', value: 81 });
});

test('aggregates only the requested-date overlap for sleep sessions that span midnight', async () => {
  const { calls, client } = createHealthConnectClient({
    recordResults: {
      SleepSession: [
        {
          startTime: localInstant(2026, 5, 16, 22, 30),
          endTime: localInstant(2026, 5, 17, 6),
        },
      ],
    },
  });

  const result = await aggregateHealthConnectDailyMetric('sleep', day, client);

  assert.deepEqual(result, { metric: 'sleep', date: '2026-05-17', value: 6 });
  assert.equal(calls.read[0].recordType, 'SleepSession');
});

test('queries sleep from the previous local midnight to catch long spanning sessions', async () => {
  const { calls, client } = createHealthConnectClient();
  const expectedStart = new Date(2026, 4, 16, 0, 0, 0, 0).toISOString();
  const expectedEnd = new Date(2026, 4, 17, 23, 59, 59, 999).toISOString();

  await aggregateHealthConnectDailyMetric('sleep', day, client);

  assert.equal(calls.read[0].options.timeRangeFilter.startTime, expectedStart);
  assert.equal(calls.read[0].options.timeRangeFilter.endTime, expectedEnd);
});

test('ignores sleep time outside the requested calendar date', async () => {
  const { client } = createHealthConnectClient({
    recordResults: {
      SleepSession: [
        {
          startTime: localInstant(2026, 5, 17, 21),
          endTime: localInstant(2026, 5, 18, 2, 30),
        },
      ],
    },
  });

  const result = await aggregateHealthConnectDailyMetric('sleep', day, client);

  assert.deepEqual(result, { metric: 'sleep', date: '2026-05-17', value: 3 });
});

test('aggregates calories into a Daily Metric for the requested calendar date', async () => {
  const { calls, client } = createHealthConnectClient({
    aggregateResults: {
      TotalCaloriesBurned: { ENERGY_TOTAL: { inKilocalories: 456.7 } },
    },
  });

  const result = await aggregateHealthConnectDailyMetric('calories', day, client);

  assert.deepEqual(result, { metric: 'calories', date: '2026-05-17', value: 456.7 });
  assert.equal(calls.aggregate[0].recordType, 'TotalCaloriesBurned');
});

test('uses stable zero values when Health Connect has no data', async () => {
  const { client } = createHealthConnectClient();

  const result = await aggregateHealthConnectDailyMetrics(day, client);

  assert.deepEqual(result, [
    { metric: 'steps', date: '2026-05-17', value: 0 },
    { metric: 'heartRate', date: '2026-05-17', value: 0 },
    { metric: 'sleep', date: '2026-05-17', value: 0 },
    { metric: 'calories', date: '2026-05-17', value: 0 },
  ]);
});

test('ignores malformed heart rate samples instead of producing NaN', async () => {
  const { client } = createHealthConnectClient({
    recordResults: {
      HeartRate: [
        { samples: [{ beatsPerMinute: 70 }, { beatsPerMinute: Number.NaN }] },
        { samples: [{}, { beatsPerMinute: Infinity }] },
      ],
    },
  });

  const result = await aggregateHealthConnectDailyMetric('heartRate', day, client);

  assert.deepEqual(result, { metric: 'heartRate', date: '2026-05-17', value: 70 });
});

test('ignores malformed sleep sessions instead of producing NaN', async () => {
  const { client } = createHealthConnectClient({
    recordResults: {
      SleepSession: [
        { startTime: 'not-a-date', endTime: localInstant(2026, 5, 17, 6) },
        { startTime: localInstant(2026, 5, 17, 9), endTime: 'also-not-a-date' },
        { startTime: localInstant(2026, 5, 17, 11), endTime: localInstant(2026, 5, 17, 10) },
      ],
    },
  });

  const result = await aggregateHealthConnectDailyMetric('sleep', day, client);

  assert.deepEqual(result, { metric: 'sleep', date: '2026-05-17', value: 0 });
});
