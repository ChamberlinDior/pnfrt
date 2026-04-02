import { Platform } from 'react-native';

const DEV_LOCAL_IP = '192.168.1.125';
const DEV_ANDROID_EMULATOR_HOST = '10.0.2.2';
const DEV_IOS_SIMULATOR_HOST = 'localhost';
const DEV_WEB_HOST = 'localhost';
const API_PORT = '8080';

function resolveApiBaseUrl() {
  if (!__DEV__) {
    return `http://${DEV_LOCAL_IP}:${API_PORT}`;
  }

  if (Platform.OS === 'android') {
    return `http://${DEV_ANDROID_EMULATOR_HOST}:${API_PORT}`;
  }

  if (Platform.OS === 'ios') {
    return `http://${DEV_IOS_SIMULATOR_HOST}:${API_PORT}`;
  }

  if (Platform.OS === 'web') {
    return `http://${DEV_WEB_HOST}:${API_PORT}`;
  }

  return `http://${DEV_LOCAL_IP}:${API_PORT}`;
}

export const API_BASE_URL = resolveApiBaseUrl();
export const APP_NAME = 'PNPE';