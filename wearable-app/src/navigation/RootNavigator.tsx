import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import type { MetricKey } from '../health/types';

export type RootStackParamList = {
  Onboarding: undefined;
  Dashboard: undefined;
  Detail: { metric: MetricKey };
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const [permissionsReady, setPermissionsReady] = useState(false);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!permissionsReady ? (
          <Stack.Screen name="Onboarding">
            {() => <OnboardingScreen onReady={() => setPermissionsReady(true)} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="Dashboard" component={DashboardScreen} />
            <Stack.Screen name="Detail" component={DetailScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
