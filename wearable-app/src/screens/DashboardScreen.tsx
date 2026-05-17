import React, { useEffect } from 'react';
import { ScrollView, View, RefreshControl } from 'react-native';
import { Appbar, Snackbar, Text } from 'react-native-paper';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MetricCard } from '../components/MetricCard';
import { useTodaySnapshot, useManualSync } from '../hooks/useDailyMetrics';
import type { RootStackParamList } from '../navigation/RootNavigator';
import type { MetricKey } from '../health/types';

const METRICS: MetricKey[] = ['steps', 'heartRate', 'sleep', 'calories'];

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

export function DashboardScreen({ navigation }: Props) {
  const { data: snapshot } = useTodaySnapshot();
  const sync = useManualSync();
  const syncMessage =
    sync.isError
      ? sync.error.message
      : sync.isSuccess
        ? `Synced ${sync.data.accepted} local metrics`
        : null;

  useEffect(() => {
    sync.mutate(7);
  }, []);

  return (
    <View className="flex-1 bg-slate-50">
      <Appbar.Header>
        <Appbar.Content title="Today" />
        <Appbar.Action icon="cog" onPress={() => navigation.navigate('Settings')} />
      </Appbar.Header>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={sync.isPending} onRefresh={() => sync.mutate(7)} />
        }
        contentContainerStyle={{ padding: 8 }}
      >
        <Text variant="bodySmall" className="px-4 py-2 text-slate-500">
          {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </Text>
        <View className="flex-row flex-wrap">
          {METRICS.map((m) => (
            <View key={m} className="w-1/2">
              <MetricCard
                metric={m}
                value={snapshot?.[m]}
                onPress={() => navigation.navigate('Detail', { metric: m })}
              />
            </View>
          ))}
        </View>
      </ScrollView>
      <Snackbar visible={!!syncMessage} onDismiss={() => sync.reset()} duration={3000}>
        {syncMessage ?? ''}
      </Snackbar>
    </View>
  );
}
