import './global.css';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PaperProvider } from 'react-native-paper';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { RootNavigator } from './src/navigation/RootNavigator';
import { paperTheme } from './src/theme/paperTheme';
import { useUserStore } from './src/store/userStore';
import { useSettingsStore } from './src/store/settingsStore';
import { getDb } from './src/db';
import { registerBackgroundSync } from './src/background/task';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

export default function App() {
  const hydrateUser = useUserStore((s) => s.hydrate);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const syncInterval = useSettingsStore((s) => s.syncIntervalMinutes);

  useEffect(() => {
    (async () => {
      await getDb();
      await hydrateSettings();
      await hydrateUser();
      try {
        await registerBackgroundSync(syncInterval);
      } catch (err) {
        console.warn('background sync registration failed', err);
      }
    })();
  }, [hydrateSettings, hydrateUser, syncInterval]);

  return (
    <SafeAreaProvider>
      <PaperProvider theme={paperTheme}>
        <QueryClientProvider client={queryClient}>
          <RootNavigator />
          <StatusBar style="dark" />
        </QueryClientProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
