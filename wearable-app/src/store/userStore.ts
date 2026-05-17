import { create } from 'zustand';
import * as Crypto from 'expo-crypto';
import { getDb } from '../db';

const STORAGE_KEY = 'user_id';

async function getOrCreateUserId(): Promise<string> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_kv WHERE key = ?',
    [STORAGE_KEY]
  );
  if (row) return row.value;
  const id = Crypto.randomUUID();
  await db.runAsync('INSERT INTO app_kv (key, value) VALUES (?, ?)', [
    STORAGE_KEY,
    id,
  ]);
  return id;
}

type UserState = {
  userId: string | null;
  hydrate: () => Promise<void>;
};

export const useUserStore = create<UserState>((set) => ({
  userId: null,
  hydrate: async () => {
    const id = await getOrCreateUserId();
    set({ userId: id });
  },
}));
