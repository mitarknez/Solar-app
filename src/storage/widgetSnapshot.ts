import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearIosWidgetConfig,
  recordWidgetSyncStatus,
  updateIosWidgetConfigPrefs,
  type WidgetSyncSource,
} from '@/storage/iosWidgetBridge';
import type {
  PlantRealtimeData,
  PowerUnitSetting,
  ResolvedLanguage,
  ThemeSetting,
  WidgetSnapshot,
} from '@/types/solar';
import { updateNativeWidgets } from '@/widgets/solarWidget';
import { EMPTY_WIDGET_PROPS, formatSnapshotToWidgetProps } from '@/widgets/types';

const WIDGET_SNAPSHOT_KEY = 'solar_widget_snapshot_v1';

/**
 * Persists a lightweight snapshot of live solar metrics and display preferences
 * and immediately pushes the formatted state to iOS & Android native widgets.
 */
export async function persistWidgetSnapshot(
  realtime: PlantRealtimeData,
  prefs: {
    language: ResolvedLanguage;
    theme: ThemeSetting;
    powerUnit: PowerUnitSetting;
  },
  source: WidgetSyncSource = 'app'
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
    incomeToday: realtime.income?.today,
    incomeCurrency: realtime.income?.currency,
    activeAlarmCount: realtime.activeAlarmCount,
  };

  try {
    await AsyncStorage.setItem(WIDGET_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // Non-fatal; snapshot sync should never break UI rendering
  }

  updateNativeWidgets(formatSnapshotToWidgetProps(snapshot));

  await recordWidgetSyncStatus({
    updatedAt: realtime.updatedAt,
    source,
    ok: true,
    error: null,
    nextRefreshAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  });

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
    await updateIosWidgetConfigPrefs(prefs);
    updateNativeWidgets(formatSnapshotToWidgetProps(updated));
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

export async function syncNativeWidgetsFromStorage(): Promise<void> {
  const snapshot = await loadWidgetSnapshot();
  if (snapshot) {
    updateNativeWidgets(formatSnapshotToWidgetProps(snapshot));
  }
}

export async function clearWidgetSnapshot(): Promise<void> {
  try {
    await AsyncStorage.removeItem(WIDGET_SNAPSHOT_KEY);
  } catch {
    // Non-fatal
  }
  await clearIosWidgetConfig();
  updateNativeWidgets(EMPTY_WIDGET_PROPS);
}
