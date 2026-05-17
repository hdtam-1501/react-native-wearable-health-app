import React from 'react';
import { Pressable, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { METRIC_LABELS, METRIC_UNITS, type MetricKey } from '../health/types';

type Props = {
  metric: MetricKey;
  value: number | undefined;
  onPress: () => void;
};

export function MetricCard({ metric, value, onPress }: Props) {
  return (
    <Pressable onPress={onPress} className="flex-1">
      <Card mode="elevated" className="m-2">
        <Card.Content>
          <Text variant="labelLarge" className="text-slate-500">
            {METRIC_LABELS[metric]}
          </Text>
          <View className="flex-row items-baseline mt-2">
            <Text variant="headlineMedium" className="font-bold">
              {value !== undefined ? formatValue(metric, value) : '—'}
            </Text>
            <Text variant="bodySmall" className="ml-1 text-slate-400">
              {METRIC_UNITS[metric]}
            </Text>
          </View>
        </Card.Content>
      </Card>
    </Pressable>
  );
}

function formatValue(metric: MetricKey, value: number): string {
  if (metric === 'steps' || metric === 'calories') return Math.round(value).toLocaleString();
  if (metric === 'heartRate') return Math.round(value).toString();
  if (metric === 'sleep') return value.toFixed(1);
  return String(value);
}
