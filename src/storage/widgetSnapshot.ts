import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  PlantRealtimeData,
  PowerUnitSetting,
  ResolvedLanguage,
  ThemeSetting,
  WidgetSnapshot,
} from '@/types/solar';

const WIDGET_SNAPSHOT_KEY = 'solar_widget_snapshot_v1';

/**
 * Persists a lightweight snapshot of live solar metrics and display preferences.
 * In v2 (Widgets), this adapter will mirror the same JSON into iOS App Groups
 * (UserDefaults) and Android SharedPreferences so native widgets stay in sync.
 */
export async function persistWidgetSnapshot(
  realtime: PlantRealtimeData,
  prefs: {
    language: ResolvedLanguage;
    theme: ThemeSetting;
    powerUnit: PowerUnitSetting;
  }
): Promise<WidgetSnapshot> {
  const snapshot: WidgetSnapshot = {
    version: 1,
    language: prefs.language,
    theme: prefs.theme,
    powerUnit: prefs.powerUnit,
    plantId: realtime.plantId,
    plantName: realtime.plantName,
    status: realtime.status,
    updatedAt: realtime.updatedAt,
    pvPowerW: realtime.pvPowerW,
    loadPowerW: realtime.loadPowerW,
    gridPowerW: realtime.gridPowerW,
    yieldTodayKwh: realtime.yieldTodayKwh,
    gridImportTodayKwh: realtime.gridImportTodayKwh,
    gridExportTodayKwh: realtime.gridExportTodayKwh,
    batterySocPercent: realtime.battery?.socPercent,
    batteryPowerW: realtime.battery?.powerW,
    activeAlarmCount: realtime.activeAlarmCount,
  };

  try {
    await AsyncStorage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Non-fatal; snapshot sync should never break UI rendering
  }

  return snapshot;
}

export async function updateWidgetPreferences(prefs: {
  language: ResolvedLanguage;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
}): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_SNAPSHOT_KEY);
    if (!raw) return;
    const existing = JSON.parse(raw) as WidgetSnapshot;
    const updated: WidgetSnapshot = {
      ...existing,
      language: prefs.language,
      theme: prefs.theme,
      powerUnit: prefs.powerUnit,
    };
    await AsyncStorage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(updated));
  } catch {
    // Non-fatal
  }
}

export async function loadWidgetSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetSnapshot;
  } catch {
    return null;
  }
}

export async function clearWidgetSnapshot(): Promise<void> {
  try {
    await AsyncStorage.removeItem(WIDGET_SNAPSHOT_KEY);
  } catch {
    // Non-fatal
  }
}
