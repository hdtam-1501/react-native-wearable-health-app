const assert = require('node:assert/strict');
const test = require('node:test');

const { manualSyncDailyMetrics } = require('../build/test-src/sync/manualSync.js');

function createDeps(uploadResult) {
  const calls = [];
  return {
    calls,
    deps: {
      async initializeHealthConnect() {
        calls.push({ name: 'initializeHealthConnect' });
      },
      async syncLastNDays(userId, days) {
        calls.push({ name: 'syncLastNDays', userId, days });
      },
      async uploadUnsyncedDailyMetrics(apiUrl, uploadDeps) {
        calls.push({ name: 'uploadUnsyncedDailyMetrics', apiUrl, uploadDeps });
        return uploadResult;
      },
      async invalidateVisibleMetrics() {
        calls.push({ name: 'invalidateVisibleMetrics' });
      },
      uploadDeps: {
        getUnsyncedBatch: async () => [],
        markSynced: async () => {},
        postBatch: async () => ({ status: 'accepted', savedCount: 0 }),
      },
    },
  };
}

test('manual sync refreshes Health Connect data before uploading unsynced Daily Metrics', async () => {
  const { calls, deps } = createDeps({
    attempted: 1,
    accepted: 1,
    rejected: 0,
    failed: 0,
  });

  const summary = await manualSyncDailyMetrics({
    userId: 'mobile-user-1',
    apiUrl: 'https://sync.example',
    days: 7,
    deps,
  });

  assert.deepEqual(summary, { attempted: 1, accepted: 1, rejected: 0, failed: 0 });
  assert.deepEqual(
    calls.map((call) => call.name),
    [
      'initializeHealthConnect',
      'syncLastNDays',
      'uploadUnsyncedDailyMetrics',
      'invalidateVisibleMetrics',
    ]
  );
  assert.deepEqual(calls[1], {
    name: 'syncLastNDays',
    userId: 'mobile-user-1',
    days: 7,
  });
  assert.equal(calls[2].apiUrl, 'https://sync.example');
  assert.equal(calls[2].uploadDeps, deps.uploadDeps);
});

test('manual sync does not refresh Health Connect when API endpoint is missing', async () => {
  const { calls, deps } = createDeps({
    attempted: 0,
    accepted: 0,
    rejected: 0,
    failed: 0,
  });

  await assert.rejects(
    manualSyncDailyMetrics({
      userId: 'mobile-user-1',
      apiUrl: '   ',
      days: 7,
      deps,
    }),
    /API endpoint is not configured/
  );

  assert.deepEqual(calls, []);
});

test('manual sync invalidates visible metric reads after a successful upload', async () => {
  const { calls, deps } = createDeps({
    attempted: 2,
    accepted: 2,
    rejected: 0,
    failed: 0,
  });

  await manualSyncDailyMetrics({
    userId: 'mobile-user-1',
    apiUrl: 'https://sync.example',
    days: 3,
    deps,
  });

  assert.equal(
    calls.filter((call) => call.name === 'invalidateVisibleMetrics').length,
    1
  );
});

test('manual sync reports upload failures without invalidating visible cached metric reads', async () => {
  const { calls, deps } = createDeps({
    attempted: 1,
    accepted: 0,
    rejected: 0,
    failed: 1,
    errors: ['network down'],
  });

  await assert.rejects(
    manualSyncDailyMetrics({
      userId: 'mobile-user-1',
      apiUrl: 'https://sync.example',
      days: 7,
      deps,
    }),
    /Metric Sync Service could not be reached: network down/
  );

  assert.equal(
    calls.filter((call) => call.name === 'invalidateVisibleMetrics').length,
    0
  );
});

test('manual sync reports rejected batches without invalidating visible cached metric reads', async () => {
  const { calls, deps } = createDeps({
    attempted: 1,
    accepted: 0,
    rejected: 1,
    failed: 0,
    errors: ['duplicate metric/date'],
  });

  await assert.rejects(
    manualSyncDailyMetrics({
      userId: 'mobile-user-1',
      apiUrl: 'https://sync.example',
      days: 7,
      deps,
    }),
    /Metric Sync Service rejected the batch: duplicate metric\/date/
  );

  assert.equal(
    calls.filter((call) => call.name === 'invalidateVisibleMetrics').length,
    0
  );
});
