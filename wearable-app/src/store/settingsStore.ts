import { create } from 'zustand';
import { getDb } from '../db';

const KEY_SYNC_INTERVAL = 'sync_interval_minutes';
const KEY_API_URL = 'api_url';

async function readKv(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_kv WHERE key = ?',
    [key]
  );
  return row?.value ?? null;
}

async function writeKv(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO app_kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value]
  );
}

type SettingsState = {
  syncIntervalMinutes: number;
  apiUrl: string;
  hydrate: () => Promise<void>;
  setSyncInterval: (mins: number) => Promise<void>;
  setApiUrl: (url: string) => Promise<void>;
};

export const useSettingsStore = create<SettingsState>((set) => ({
  syncIntervalMinutes: 30,
  apiUrl: '',
  hydrate: async () => {
    const [mins, url] = await Promise.all([
      readKv(KEY_SYNC_INTERVAL),
      readKv(KEY_API_URL),
    ]);
    set({
      syncIntervalMinutes: mins ? parseInt(mins, 10) : 30,
      apiUrl: url ?? '',
    });
  },
  setSyncInterval: async (mins) => {
    await writeKv(KEY_SYNC_INTERVAL, String(mins));
    set({ syncIntervalMinutes: mins });
  },
  setApiUrl: async (url) => {
    await writeKv(KEY_API_URL, url);
    set({ apiUrl: url });
  },
}));
