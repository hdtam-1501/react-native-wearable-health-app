import React, { useEffect, useState } from 'react';
import { View, Linking } from 'react-native';
import { Button, Text, ActivityIndicator } from 'react-native-paper';
import {
  checkHealthConnectAvailability,
  initializeHealthConnect,
  requestHealthPermissions,
  hasAllPermissions,
  type HealthConnectAvailability,
} from '../health/permissions';

type Props = { onReady: () => void };

export function OnboardingScreen({ onReady }: Props) {
  const [status, setStatus] = useState<'checking' | HealthConnectAvailability | 'denied'>('checking');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const availability = await checkHealthConnectAvailability();
      if (availability !== 'available') {
        setStatus(availability);
        return;
      }
      await initializeHealthConnect();
      if (await hasAllPermissions()) {
        onReady();
      } else {
        setStatus('available');
      }
    })();
  }, [onReady]);

  const handleGrant = async () => {
    setBusy(true);
    try {
      await initializeHealthConnect();
      await requestHealthPermissions();
      if (await hasAllPermissions()) {
        onReady();
      } else {
        setStatus('denied');
      }
    } finally {
      setBusy(false);
    }
  };

  const openPlayStore = () => {
    Linking.openURL('market://details?id=com.google.android.apps.healthdata');
  };

  if (status === 'checking') {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View className="flex-1 px-6 justify-center bg-slate-50">
      <Text variant="headlineMedium" className="font-bold mb-3">
        Connect your health data
      </Text>
      <Text variant="bodyMedium" className="text-slate-600 mb-8">
        We read steps, heart rate, sleep, and calories from Health Connect — synced from your Samsung
        wearable. Your data stays on your device.
      </Text>

      {status === 'available' && (
        <Button mode="contained" onPress={handleGrant} loading={busy} disabled={busy}>
          Grant permissions
        </Button>
      )}

      {status === 'denied' && (
        <View>
          <Text variant="bodyMedium" className="text-red-600 mb-4">
            Some permissions were not granted. The app needs all four metrics to work.
          </Text>
          <Button mode="contained" onPress={handleGrant} loading={busy}>
            Try again
          </Button>
        </View>
      )}

      {status === 'providerUpdateRequired' && (
        <View>
          <Text variant="bodyMedium" className="mb-4">
            Health Connect needs to be updated.
          </Text>
          <Button mode="contained" onPress={openPlayStore}>
            Open Play Store
          </Button>
        </View>
      )}

      {status === 'notSupported' && (
        <Text variant="bodyMedium" className="text-red-600">
          Health Connect is not available on this device. Requires Android 9+ with Health Connect
          installed.
        </Text>
      )}
    </View>
  );
}
