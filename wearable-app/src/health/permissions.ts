import {
  initialize,
  getSdkStatus,
  requestPermission,
  getGrantedPermissions,
  SdkAvailabilityStatus,
  type Permission,
} from 'react-native-health-connect';

export const REQUIRED_PERMISSIONS: Permission[] = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'TotalCaloriesBurned' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
];

export type HealthConnectAvailability =
  | 'available'
  | 'providerUpdateRequired'
  | 'notSupported';

export async function checkHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return 'available';
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED)
    return 'providerUpdateRequired';
  return 'notSupported';
}

export async function initializeHealthConnect(): Promise<boolean> {
  return initialize();
}

function isRequiredPermission(permission: { accessType: string; recordType: string }): permission is Permission {
  return REQUIRED_PERMISSIONS.some(
    (required) =>
      required.accessType === permission.accessType &&
      required.recordType === permission.recordType
  );
}

export async function requestHealthPermissions(): Promise<Permission[]> {
  const granted = await requestPermission(REQUIRED_PERMISSIONS);
  return granted.filter(isRequiredPermission);
}

export async function hasAllPermissions(): Promise<boolean> {
  const granted = await getGrantedPermissions();
  return REQUIRED_PERMISSIONS.every((req) =>
    granted.some(
      (g) => g.accessType === req.accessType && g.recordType === req.recordType
    )
  );
}
