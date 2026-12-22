import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { getDemoRealtime } from '@/api/demoProvider';
import {
  fetchPlantRealtime,
  fetchPowerStationList,
  ISolarCloudError,
  loginWithOpenApiV1,
  refreshAuthSession,
} from '@/api/isolarcloud';
import { envCredentials } from '@/config/env';
import { resolveLanguage } from '@/i18n';
import {
  recordWidgetSyncStatus,
  syncIosWidgetConfig,
  type WidgetSyncSource,
} from '@/storage/iosWidgetBridge';
import { loadCredentials, loadSession, saveSession } from '@/storage/secureAuth';
import { persistWidgetSnapshot } from '@/storage/widgetSnapshot';
import type {
  AuthCredentials,
  AuthSession,
  LanguageSetting,
  PowerUnitSetting,
  ResolvedLanguage,
  ThemeSetting,
} from '@/types/solar';

export const SOLAR_WIDGET_REFRESH_TASK = 'solar-widget-background-refresh';
const PREFS_STORAGE_KEY = 'solar_app_preferences_v1';

interface StoredPrefs {
  language?: LanguageSetting;
  theme?: ThemeSetting;
  powerUnit?: PowerUnitSetting;
}

async function loadWidgetPrefs(): Promise<{
  language: ResolvedLanguage;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
}> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredPrefs;
      return {
        language: resolveLanguage(parsed.language ?? 'system'),
        theme: parsed.theme ?? 'system',
        powerUnit: parsed.powerUnit ?? 'auto',
      };
    }
  } catch {
    // Fallback to defaults
  }
  return {
    language: resolveLanguage('system'),
    theme: 'system',
    powerUnit: 'auto',
  };
}

async function runWithTokenRefresh<T>(
  creds: AuthCredentials,
  session: AuthSession,
  fn: (activeSession: AuthSession) => Promise<T>
): Promise<{ result: T; session: AuthSession }> {
  try {
    const result = await fn(session);
    return { result, session };
  } catch (err) {
    if (err instanceof ISolarCloudError && err.isAuthError) {
      const refreshed = await refreshAuthSession(creds, session);
      await saveSession(refreshed);
      const result = await fn(refreshed);
      return { result, session: refreshed };
    }
    throw err;
  }
}

/**
 * Syncs current auth credentials, session, and display preferences into the
 * shared iOS App Group container so the native WidgetKit TimelineProvider can
 * refresh directly every ~15 minutes even when the app is terminated.
 */
export async function syncSharedWidgetAuthConfig(): Promise<void> {
  const [prefs, session, storedCreds] = await Promise.all([
    loadWidgetPrefs(),
    loadSession(),
    loadCredentials(),
  ]);
  const creds = storedCreds ?? envCredentials;
  if (!session || !creds) return;
  await syncIosWidgetConfig({
    credentials: creds,
    session,
    ...prefs,
  });
}

/**
 * Fetches fresh solar telemetry directly from iSolarCloud (or Demo provider)
 * and pushes the updated snapshot to iOS & Android home screen widgets.
 */
export async function refreshSolarWidgetFromApi(
  source: WidgetSyncSource = 'app'
): Promise<boolean> {
  const prefs = await loadWidgetPrefs();
  let session = await loadSession();
  const creds = (await loadCredentials()) ?? envCredentials;

  if (!session && envCredentials) {
    session = await loginWithOpenApiV1(envCredentials);
    await saveSession(session);
  }

  if (!session) {
    return false;
  }

  if (creds) {
    await syncIosWidgetConfig({ credentials: creds, session, ...prefs });
  }

  if (session.mode === 'demo') {
    const realtime = getDemoRealtime(Boolean(session.demoIncludeBattery));
    await persistWidgetSnapshot(realtime, prefs, source);
    return true;
  }

  if (!creds) {
    return false;
  }

  const { result: plants, session: activeSession } = await runWithTokenRefresh(
    creds,
    session,
    (s) => fetchPowerStationList(creds, s)
  );

  if (plants.length === 0) {
    return false;
  }

  const plant =
    plants.find((p) => p.id === activeSession.selectedPlantId) ?? plants[0];

  const { result: realtime, session: finalSession } = await runWithTokenRefresh(
    creds,
    activeSession,
    (s) => fetchPlantRealtime(creds, s, plant)
  );

  await syncIosWidgetConfig({ credentials: creds, session: finalSession, ...prefs });
  await persistWidgetSnapshot(realtime, prefs, source);
  return true;
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(SOLAR_WIDGET_REFRESH_TASK, async () => {
    try {
      const ok = await refreshSolarWidgetFromApi('background');
      if (!ok) {
        await recordWidgetSyncStatus({
          updatedAt: new Date().toISOString(),
          source: 'background',
          ok: false,
          error: 'No active session or plant',
        });
      }
      return ok
        ? BackgroundTask.BackgroundTaskResult.Success
        : BackgroundTask.BackgroundTaskResult.Failed;
    } catch (err) {
      await recordWidgetSyncStatus({
        updatedAt: new Date().toISOString(),
        source: 'background',
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

/**
 * Registers the periodic 15-minute background API refresh task for widgets.
 * Uses BGTaskScheduler on iOS and WorkManager on Android.
 */
export async function registerSolarWidgetBackgroundTask(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
      return;
    }
    const alreadyRegistered = await TaskManager.isTaskRegisteredAsync(
      SOLAR_WIDGET_REFRESH_TASK
    );
    if (alreadyRegistered) {
      return;
    }
    await BackgroundTask.registerTaskAsync(SOLAR_WIDGET_REFRESH_TASK, {
      minimumInterval: 15, // 15 minutes (OS minimum)
    });
  } catch {
    // Non-fatal in Expo Go or when background task module is unavailable
  }
}

export async function unregisterSolarWidgetBackgroundTask(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(
      SOLAR_WIDGET_REFRESH_TASK
    );
    if (registered) {
      await BackgroundTask.unregisterTaskAsync(SOLAR_WIDGET_REFRESH_TASK);
    }
  } catch {
    // Non-fatal
  }
}
