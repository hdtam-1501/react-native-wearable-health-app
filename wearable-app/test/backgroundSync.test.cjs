const assert = require('node:assert/strict');
const test = require('node:test');

const {
  BACKGROUND_SYNC_RECENT_DAYS,
  backgroundSyncDailyMetrics,
} = require('../build/test-src/sync/backgroundSync.js');

function createDeps(overrides = {}) {
  const calls = [];
  return {
    calls,
    deps: {
      async initializeHealthConnect() {
        calls.push({ name: 'initializeHealthConnect' });
      },
      async hasAllPermissions() {
        calls.push({ name: 'hasAllPermissions' });
        return true;
      },
      async getMobileUserId() {
        calls.push({ name: 'getMobileUserId' });
        return 'mobile-user-1';
      },
      async hydrateMobileUserId() {
        calls.push({ name: 'hydrateMobileUserId' });
        return 'mobile-user-1';
      },
      async getApiUrl() {
        calls.push({ name: 'getApiUrl' });
        return 'https://sync.example';
      },
      async hydrateApiUrl() {
        calls.push({ name: 'hydrateApiUrl' });
        return 'https://sync.example';
      },
      async syncLastNDays(userId, days) {
        calls.push({ name: 'syncLastNDays', userId, days });
      },
      async uploadUnsyncedDailyMetrics(apiUrl, uploadDeps) {
        calls.push({ name: 'uploadUnsyncedDailyMetrics', apiUrl, uploadDeps });
        return { attempted: 1, accepted: 1, rejected: 0, failed: 0 };
      },
      uploadDeps: {
        getUnsyncedBatch: async () => [],
        markSynced: async () => {},
        postBatch: async () => ({ status: 'accepted', savedCount: 0 }),
      },
      ...overrides,
    },
  };
}

test('background sync initializes Health Connect then skips cleanly when permissions are missing', async () => {
  const { calls, deps } = createDeps({
    async hasAllPermissions() {
      calls.push({ name: 'hasAllPermissions' });
      return false;
    },
  });

  const result = await backgroundSyncDailyMetrics({ deps });

  assert.equal(result.status, 'noData');
  assert.deepEqual(
    calls.map((call) => call.name),
    ['initializeHealthConnect', 'hasAllPermissions']
  );
});

test('background sync hydrates missing Mobile User before syncing', async () => {
  const { calls, deps } = createDeps({
    async getMobileUserId() {
      calls.push({ name: 'getMobileUserId' });
      return null;
    },
    async hydrateMobileUserId() {
      calls.push({ name: 'hydrateMobileUserId' });
      return 'hydrated-user';
    },
  });

  const result = await backgroundSyncDailyMetrics({ deps });

  assert.equal(result.status, 'newData');
  assert.deepEqual(calls.find((call) => call.name === 'syncLastNDays'), {
    name: 'syncLastNDays',
    userId: 'hydrated-user',
    days: BACKGROUND_SYNC_RECENT_DAYS,
  });
});

test('background sync refreshes a bounded recent window then uses the shared upload path', async () => {
  const { calls, deps } = createDeps();

  const result = await backgroundSyncDailyMetrics({ deps });

  assert.equal(result.status, 'newData');
  assert.deepEqual(
    calls.map((call) => call.name),
    [
      'initializeHealthConnect',
      'hasAllPermissions',
      'getMobileUserId',
      'getApiUrl',
      'syncLastNDays',
      'uploadUnsyncedDailyMetrics',
    ]
  );
  assert.deepEqual(calls[4], {
    name: 'syncLastNDays',
    userId: 'mobile-user-1',
    days: BACKGROUND_SYNC_RECENT_DAYS,
  });
  assert.equal(calls[5].apiUrl, 'https://sync.example');
  assert.equal(calls[5].uploadDeps, deps.uploadDeps);
});

test('background sync reports failed uploads without marking retryable cache rows itself', async () => {
  const { calls, deps } = createDeps({
    async uploadUnsyncedDailyMetrics(apiUrl, uploadDeps) {
      calls.push({ name: 'uploadUnsyncedDailyMetrics', apiUrl, uploadDeps });
      return {
        attempted: 1,
        accepted: 0,
        rejected: 0,
        failed: 1,
        errors: ['network down'],
      };
    },
  });

  const result = await backgroundSyncDailyMetrics({ deps });

  assert.equal(result.status, 'failed');
  assert.equal(
    calls.filter((call) => call.name === 'uploadUnsyncedDailyMetrics').length,
    1
  );
});
