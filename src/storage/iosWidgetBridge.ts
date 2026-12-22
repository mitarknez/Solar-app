import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import type {
  AuthCredentials,
  AuthMode,
  AuthSession,
  PowerUnitSetting,
  ResolvedLanguage,
  SolarGateway,
  ThemeSetting,
} from '@/types/solar';

const CONFIG_FILENAME = 'solar_widget_config.json';
const STATUS_FILENAME = 'solar_widget_sync_status.json';
const STATUS_STORAGE_KEY = 'solar_widget_sync_status_v1';

export type WidgetSyncSource = 'widgetkit' | 'app' | 'background';

export interface WidgetSyncStatus {
  updatedAt: string;
  source: WidgetSyncSource;
  ok: boolean;
  error?: string | null;
  nextRefreshAt?: string | null;
}

export interface SharedWidgetConfig {
  version: 1;
  mode: AuthMode;
  gateway: SolarGateway;
  appKey: string;
  secretKey: string;
  userAccount?: string;
  userPassword?: string;
  accessToken: string;
  refreshToken?: string;
  selectedPlantId?: string;
  language: ResolvedLanguage;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
}

function getWidgetsDirectory(): string | null {
  if (Platform.OS !== 'ios') return null;
  try {
    // Dynamic require avoids loading native expo-widgets on web
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-widgets') as { widgetsDirectory?: string | null };
    return typeof mod.widgetsDirectory === 'string' && mod.widgetsDirectory.length > 0
      ? mod.widgetsDirectory
      : null;
  } catch {
    return null;
  }
}

function getSharedFile(filename: string): File | null {
  const dir = getWidgetsDirectory();
  if (!dir) return null;
  try {
    return new File(dir, filename);
  } catch {
    return null;
  }
}

/**
 * Writes auth credentials, active session, and widget display preferences
 * into the shared iOS App Group container so the native WidgetKit
 * TimelineProvider can call iSolarCloud directly every ~15 minutes even
 * when the main app is terminated.
 */
export async function syncIosWidgetConfig(params: {
  credentials: AuthCredentials;
  session: AuthSession;
  language: ResolvedLanguage;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
}): Promise<void> {
  if (Platform.OS !== 'ios') return;
  const file = getSharedFile(CONFIG_FILENAME);
  if (!file) return;

  const payload: SharedWidgetConfig = {
    version: 1,
    mode: params.session.mode,
    gateway: params.session.gateway,
    appKey: params.credentials.appKey,
    secretKey: params.credentials.secretKey,
    userAccount: params.credentials.userAccount,
    userPassword: params.credentials.userPassword,
    accessToken: params.session.accessToken,
    refreshToken: params.session.refreshToken,
    selectedPlantId: params.session.selectedPlantId,
    language: params.language,
    theme: params.theme,
    powerUnit: params.powerUnit,
  };

  try {
    await file.write(JSON.stringify(payload));
  } catch {
    // Non-fatal in Expo Go or when App Group container is unavailable
  }
}

/**
 * Updates only display preferences inside the existing iOS App Group config file.
 */
export async function updateIosWidgetConfigPrefs(prefs: {
  language: ResolvedLanguage;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
}): Promise<void> {
  if (Platform.OS !== 'ios') return;
  const file = getSharedFile(CONFIG_FILENAME);
  if (!file || !file.exists) return;

  try {
    const raw = await file.text();
    const existing = JSON.parse(raw) as Partial<SharedWidgetConfig>;
    if (!existing.mode || !existing.gateway) return;
    const next: SharedWidgetConfig = {
      ...(existing as SharedWidgetConfig),
      language: prefs.language,
      theme: prefs.theme,
      powerUnit: prefs.powerUnit,
    };
    await file.write(JSON.stringify(next));
  } catch {
    // Non-fatal
  }
}

/**
 * Removes credentials/config from the shared iOS App Group container on sign-out.
 */
export async function clearIosWidgetConfig(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  const configFile = getSharedFile(CONFIG_FILENAME);
  const statusFile = getSharedFile(STATUS_FILENAME);
  try {
    if (configFile?.exists) {
      configFile.delete();
    }
  } catch {
    // Non-fatal
  }
  try {
    if (statusFile?.exists) {
      statusFile.delete();
    }
  } catch {
    // Non-fatal
  }
  try {
    await AsyncStorage.removeItem(STATUS_STORAGE_KEY);
  } catch {
    // Non-fatal
  }
}

/**
 * Records the latest widget refresh outcome so the Settings screen can show
 * when and how (WidgetKit / App / BackgroundTask) the widget last synced.
 */
export async function recordWidgetSyncStatus(status: WidgetSyncStatus): Promise<void> {
  const serialized = JSON.stringify(status);
  try {
    await AsyncStorage.setItem(STATUS_STORAGE_KEY, serialized);
  } catch {
    // Non-fatal
  }

  if (Platform.OS === 'ios') {
    const file = getSharedFile(STATUS_FILENAME);
    if (file) {
      try {
        await file.write(serialized);
      } catch {
        // Non-fatal
      }
    }
  }
}

function parseStatus(raw: string | null | undefined): WidgetSyncStatus | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WidgetSyncStatus>;
    if (typeof parsed.updatedAt !== 'string' || typeof parsed.ok !== 'boolean') {
      return null;
    }
    const source: WidgetSyncSource =
      parsed.source === 'widgetkit' || parsed.source === 'background' ? parsed.source : 'app';
    return {
      updatedAt: parsed.updatedAt,
      source,
      ok: parsed.ok,
      error: parsed.error ?? null,
      nextRefreshAt: parsed.nextRefreshAt ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Reads the most recent widget sync status across AsyncStorage and the iOS
 * App Group container (where the native WidgetKit TimelineProvider writes).
 */
export async function loadWidgetSyncStatus(): Promise<WidgetSyncStatus | null> {
  let asyncStatus: WidgetSyncStatus | null = null;
  try {
    asyncStatus = parseStatus(await AsyncStorage.getItem(STATUS_STORAGE_KEY));
  } catch {
    // Ignore
  }

  let sharedStatus: WidgetSyncStatus | null = null;
  if (Platform.OS === 'ios') {
    const file = getSharedFile(STATUS_FILENAME);
    if (file?.exists) {
      try {
        sharedStatus = parseStatus(await file.text());
      } catch {
        // Ignore
      }
    }
  }

  if (!asyncStatus) return sharedStatus;
  if (!sharedStatus) return asyncStatus;

  const asyncTime = Date.parse(asyncStatus.updatedAt);
  const sharedTime = Date.parse(sharedStatus.updatedAt);
  if (Number.isFinite(sharedTime) && (!Number.isFinite(asyncTime) || sharedTime >= asyncTime)) {
    return sharedStatus;
  }
  return asyncStatus;
}
