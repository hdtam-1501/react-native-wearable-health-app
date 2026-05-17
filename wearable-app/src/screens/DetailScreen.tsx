import React, { useState } from 'react';
import { ScrollView, View, Dimensions } from 'react-native';
import { Appbar, SegmentedButtons, Text, Card } from 'react-native-paper';
import { LineChart } from 'react-native-gifted-charts';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMetricHistory } from '../hooks/useDailyMetrics';
import { METRIC_LABELS, METRIC_UNITS } from '../health/types';
import type { RootStackParamList } from '../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Detail'>;

export function DetailScreen({ route, navigation }: Props) {
  const { metric } = route.params;
  const [range, setRange] = useState<'7' | '30'>('7');
  const days = parseInt(range, 10);
  const { data: history = [] } = useMetricHistory(metric, days);

  const chartData = history.map((row) => ({
    value: row.value,
    label: row.date.slice(5),
  }));

  const avg =
    history.length > 0
      ? history.reduce((a, b) => a + b.value, 0) / history.length
      : 0;

  const width = Dimensions.get('window').width - 48;

  return (
    <View className="flex-1 bg-slate-50">
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={METRIC_LABELS[metric]} />
      </Appbar.Header>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <SegmentedButtons
          value={range}
          onValueChange={(v) => setRange(v as '7' | '30')}
          buttons={[
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
          ]}
        />
        <Card mode="elevated" className="mt-4">
          <Card.Content>
            <Text variant="labelLarge" className="text-slate-500">
              Average
            </Text>
            <Text variant="headlineMedium" className="font-bold">
              {avg.toFixed(1)} {METRIC_UNITS[metric]}
            </Text>
          </Card.Content>
        </Card>
        <Card mode="elevated" className="mt-4">
          <Card.Content>
            {chartData.length > 0 ? (
              <LineChart
                data={chartData}
                width={width}
                thickness={3}
                color="#2563eb"
                hideDataPoints={false}
                dataPointsColor="#1d4ed8"
                yAxisTextStyle={{ color: '#64748b' }}
                xAxisLabelTextStyle={{ color: '#64748b', fontSize: 10 }}
                noOfSections={4}
                curved
              />
            ) : (
              <Text className="text-slate-400 py-8 text-center">No data yet — pull to sync.</Text>
            )}
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
}
