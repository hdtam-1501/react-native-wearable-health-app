const assert = require('node:assert/strict');
const test = require('node:test');

const {
  DEFAULT_UPLOAD_LIMIT,
  postMetricSyncBatch,
  uploadUnsyncedDailyMetrics,
} = require('../build/test-src/api/metricSync.js');

function dailyMetric(overrides) {
  return {
    id: 1,
    userId: 'mobile-user-1',
    metric: 'steps',
    date: '2026-05-17',
    value: 1200,
    syncedToApi: 0,
    createdAt: '2026-05-17T00:00:00Z',
    ...overrides,
  };
}

function createDeps(rows, postBatch) {
  const calls = {
    limits: [],
    marked: [],
    batches: [],
  };

  return {
    calls,
    deps: {
      async getUnsyncedBatch(limit) {
        calls.limits.push(limit);
        return rows;
      },
      async markSynced(ids) {
        calls.marked.push(ids);
      },
      async postBatch(baseUrl, batch) {
        calls.batches.push({ baseUrl, batch });
        return postBatch(baseUrl, batch);
      },
    },
  };
}

test('uploads unsynced Daily Metrics using the default bounded batch limit', async () => {
  const row = dailyMetric({ id: 7 });
  const { calls, deps } = createDeps([row], async () => ({
    status: 'accepted',
    savedCount: 1,
  }));

  const summary = await uploadUnsyncedDailyMetrics('https://sync.example', deps);

  assert.deepEqual(calls.limits, [DEFAULT_UPLOAD_LIMIT]);
  assert.deepEqual(calls.marked, [[7]]);
  assert.deepEqual(summary, { attempted: 1, accepted: 1, rejected: 0, failed: 0 });
});

test('passes a custom bounded batch limit to the Local Cache repository', async () => {
  const { calls, deps } = createDeps([], async () => {
    throw new Error('postBatch should not be called');
  });

  await uploadUnsyncedDailyMetrics('https://sync.example', deps, 25);

  assert.deepEqual(calls.limits, [25]);
  assert.deepEqual(calls.batches, []);
});

test('groups Metric Sync Batches by Mobile User', async () => {
  const rows = [
    dailyMetric({ id: 1, userId: 'mobile-user-1', metric: 'steps', value: 1000 }),
    dailyMetric({ id: 2, userId: 'mobile-user-2', metric: 'calories', value: 450 }),
    dailyMetric({ id: 3, userId: 'mobile-user-1', metric: 'sleep', value: 7 }),
  ];
  const { calls, deps } = createDeps(rows, async () => ({
    status: 'accepted',
    savedCount: 1,
  }));

  await uploadUnsyncedDailyMetrics('https://sync.example', deps);

  assert.deepEqual(
    calls.batches.map((call) => call.batch),
    [
      {
        userId: 'mobile-user-1',
        metrics: [
          { metric: 'steps', date: '2026-05-17', value: 1000 },
          { metric: 'sleep', date: '2026-05-17', value: 7 },
        ],
      },
      {
        userId: 'mobile-user-2',
        metrics: [{ metric: 'calories', date: '2026-05-17', value: 450 }],
      },
    ]
  );
  assert.deepEqual(calls.marked, [[1, 3], [2]]);
});

test('marks only accepted Metric Sync Batch rows as synced', async () => {
  const rows = [
    dailyMetric({ id: 1, userId: 'mobile-user-1' }),
    dailyMetric({ id: 2, userId: 'mobile-user-2' }),
  ];
  const { calls, deps } = createDeps(rows, async (_baseUrl, batch) =>
    batch.userId === 'mobile-user-1'
      ? { status: 'accepted', savedCount: 1 }
      : { status: 'rejected', message: 'invalid batch' }
  );

  const summary = await uploadUnsyncedDailyMetrics('https://sync.example', deps);

  assert.deepEqual(calls.marked, [[1]]);
  assert.deepEqual(summary, {
    attempted: 2,
    accepted: 1,
    rejected: 1,
    failed: 0,
    errors: ['invalid batch'],
  });
});

test('leaves included rows unsynced after a transport failure', async () => {
  const { calls, deps } = createDeps([dailyMetric({ id: 9 })], async () => ({
    status: 'transport-error',
    message: 'network down',
  }));

  const summary = await uploadUnsyncedDailyMetrics('https://sync.example', deps);

  assert.deepEqual(calls.marked, []);
  assert.deepEqual(summary, {
    attempted: 1,
    accepted: 0,
    rejected: 0,
    failed: 1,
    errors: ['network down'],
  });
});

test('leaves all included rows unsynced after a Rejected Batch', async () => {
  const { calls, deps } = createDeps([dailyMetric({ id: 11 })], async () => ({
    status: 'rejected',
    message: 'duplicate metric/date',
  }));

  const summary = await uploadUnsyncedDailyMetrics('https://sync.example', deps);

  assert.deepEqual(calls.marked, []);
  assert.deepEqual(summary, {
    attempted: 1,
    accepted: 0,
    rejected: 1,
    failed: 0,
    errors: ['duplicate metric/date'],
  });
});

test('posts Metric Sync Batch payloads to the configured service base URL', async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ savedCount: 1 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const result = await postMetricSyncBatch('https://sync.example/api-root/', {
      userId: 'mobile-user-1',
      metrics: [{ metric: 'steps', date: '2026-05-17', value: 1200 }],
    });

    assert.deepEqual(result, { status: 'accepted', savedCount: 1 });
    assert.equal(
      calls[0].url,
      'https://sync.example/api-root/api/v1/metric-sync/batches'
    );
    assert.equal(calls[0].init.method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].init.body), {
      userId: 'mobile-user-1',
      metrics: [{ metric: 'steps', date: '2026-05-17', value: 1200 }],
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('classifies backend validation failures as Rejected Batches', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () =>
    new Response(JSON.stringify({ message: 'invalid batch' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });

  try {
    const result = await postMetricSyncBatch('https://sync.example', {
      userId: 'mobile-user-1',
      metrics: [{ metric: 'steps', date: '2026-05-17', value: 1200 }],
    });

    assert.deepEqual(result, { status: 'rejected', message: 'invalid batch' });
  } finally {
    global.fetch = originalFetch;
  }
});

test('classifies backend server failures as retryable transport errors', async () => {
  const originalFetch = global.fetch;
  global.fetch = async () =>
    new Response(JSON.stringify({ message: 'database unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });

  try {
    const result = await postMetricSyncBatch('https://sync.example', {
      userId: 'mobile-user-1',
      metrics: [{ metric: 'steps', date: '2026-05-17', value: 1200 }],
    });

    assert.deepEqual(result, {
      status: 'transport-error',
      message: 'database unavailable',
    });
  } finally {
    global.fetch = originalFetch;
  }
});
