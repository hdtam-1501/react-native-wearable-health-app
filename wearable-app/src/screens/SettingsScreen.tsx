import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Appbar, List, TextInput, Button, Snackbar, Text } from 'react-native-paper';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSettingsStore } from '../store/settingsStore';
import { registerBackgroundSync } from '../background/task';
import type { RootStackParamList } from '../navigation/RootNavigator';

const INTERVAL_OPTIONS = [15, 30, 60];

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props) {
  const interval = useSettingsStore((s) => s.syncIntervalMinutes);
  const setInterval = useSettingsStore((s) => s.setSyncInterval);
  const apiUrl = useSettingsStore((s) => s.apiUrl);
  const setApiUrl = useSettingsStore((s) => s.setApiUrl);

  const [draftApiUrl, setDraftApiUrl] = useState(apiUrl);
  const [snack, setSnack] = useState<string | null>(null);

  const handleSetInterval = async (mins: number) => {
    await setInterval(mins);
    await registerBackgroundSync(mins);
    setSnack(`Sync interval set to ${mins} min`);
  };

  return (
    <View className="flex-1 bg-slate-50">
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Settings" />
      </Appbar.Header>
      <ScrollView>
        <List.Section>
          <List.Subheader>Sync interval</List.Subheader>
          {INTERVAL_OPTIONS.map((mins) => (
            <List.Item
              key={mins}
              title={`Every ${mins} minutes`}
              right={() => (interval === mins ? <List.Icon icon="check" /> : null)}
              onPress={() => handleSetInterval(mins)}
            />
          ))}
        </List.Section>
        <List.Section>
          <List.Subheader>API endpoint (future sync)</List.Subheader>
          <View className="px-4">
            <TextInput
              mode="outlined"
              label="API URL"
              value={draftApiUrl}
              onChangeText={setDraftApiUrl}
              placeholder="https://api.example.com/health"
              autoCapitalize="none"
              keyboardType="url"
            />
            <Button
              mode="contained"
              className="mt-3"
              onPress={async () => {
                await setApiUrl(draftApiUrl);
                setSnack('API URL saved');
              }}
            >
              Save
            </Button>
            <Text variant="bodySmall" className="text-slate-500 mt-2">
              Future manual and background sync attempts will use this endpoint.
            </Text>
          </View>
        </List.Section>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack(null)} duration={2000}>
        {snack ?? ''}
      </Snackbar>
    </View>
  );
}
