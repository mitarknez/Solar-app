import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthCredentials, AuthSession } from '@/types/solar';

const CREDENTIALS_KEY = 'solar_app_credentials_v1';
const SESSION_KEY = 'solar_app_session_v1';

async function setSecureItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
}

async function getSecureItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecureItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveCredentials(creds: AuthCredentials): Promise<void> {
  await setSecureItem(CREDENTIALS_KEY, JSON.stringify(creds));
}

export async function loadCredentials(): Promise<AuthCredentials | null> {
  const raw = await getSecureItem(CREDENTIALS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthCredentials;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthSession): Promise<void> {
  await setSecureItem(SESSION_KEY, JSON.stringify(session));
}

export async function loadSession(): Promise<AuthSession | null> {
  const raw = await getSecureItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export async function clearAuthStorage(): Promise<void> {
  await Promise.all([deleteSecureItem(CREDENTIALS_KEY), deleteSecureItem(SESSION_KEY)]);
}
