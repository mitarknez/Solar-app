import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';

import i18n, { resolveLanguage } from '@/i18n';
import { updateWidgetPreferences } from '@/storage/widgetSnapshot';
import { AppPalette, DarkPalette, LightPalette } from '@/theme/palette';
import type {
  LanguageSetting,
  PowerUnitSetting,
  ResolvedLanguage,
  ThemeSetting,
} from '@/types/solar';

const PREFS_STORAGE_KEY = 'solar_app_preferences_v1';

interface StoredPreferences {
  language: LanguageSetting;
  theme: ThemeSetting;
  powerUnit: PowerUnitSetting;
  alarmNotificationsEnabled: boolean;
}

const DEFAULT_PREFS: StoredPreferences = {
  language: 'system',
  theme: 'system',
  powerUnit: 'auto',
  alarmNotificationsEnabled: false,
};

interface PreferencesContextValue {
  ready: boolean;
  languageSetting: LanguageSetting;
  resolvedLanguage: ResolvedLanguage;
  themeSetting: ThemeSetting;
  palette: AppPalette;
  powerUnit: PowerUnitSetting;
  alarmNotificationsEnabled: boolean;
  setLanguageSetting: (lang: LanguageSetting) => Promise<void>;
  setThemeSetting: (theme: ThemeSetting) => Promise<void>;
  setPowerUnit: (unit: PowerUnitSetting) => Promise<void>;
  setAlarmNotificationsEnabled: (enabled: boolean) => Promise<boolean>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [prefs, setPrefs] = useState<StoredPreferences>(DEFAULT_PREFS);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PREFS_STORAGE_KEY);
        if (raw && mounted) {
          const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
          const merged: StoredPreferences = { ...DEFAULT_PREFS, ...parsed };
          setPrefs(merged);
          const resolved = resolveLanguage(merged.language);
          if (i18n.language !== resolved) {
            await i18n.changeLanguage(resolved);
          }
        }
      } catch {
        // Fallback to defaults
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persist = useCallback(async (next: StoredPreferences) => {
    setPrefs(next);
    const resolved = resolveLanguage(next.language);
    if (i18n.language !== resolved) {
      await i18n.changeLanguage(resolved);
    }
    try {
      await AsyncStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    await updateWidgetPreferences({
      language: resolved,
      theme: next.theme,
      powerUnit: next.powerUnit,
    });
  }, []);

  const setLanguageSetting = useCallback(
    async (language: LanguageSetting) => {
      await persist({ ...prefs, language });
    },
    [persist, prefs]
  );

  const setThemeSetting = useCallback(
    async (theme: ThemeSetting) => {
      await persist({ ...prefs, theme });
    },
    [persist, prefs]
  );

  const setPowerUnit = useCallback(
    async (powerUnit: PowerUnitSetting) => {
      await persist({ ...prefs, powerUnit });
    },
    [persist, prefs]
  );

  const setAlarmNotificationsEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (enabled && Platform.OS !== 'web') {
        const current = await Notifications.getPermissionsAsync();
        let status = current.status;
        if (status !== 'granted') {
          const requested = await Notifications.requestPermissionsAsync();
          status = requested.status;
        }
        if (status !== 'granted') {
          await persist({ ...prefs, alarmNotificationsEnabled: false });
          return false;
        }
      }
      await persist({ ...prefs, alarmNotificationsEnabled: enabled });
      return true;
    },
    [persist, prefs]
  );

  const resolvedLanguage = useMemo(
    () => resolveLanguage(prefs.language),
    [prefs.language]
  );

  const palette = useMemo<AppPalette>(() => {
    const isDark =
      prefs.theme === 'dark' || (prefs.theme === 'system' && systemScheme === 'dark');
    return isDark ? DarkPalette : LightPalette;
  }, [prefs.theme, systemScheme]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ready,
      languageSetting: prefs.language,
      resolvedLanguage,
      themeSetting: prefs.theme,
      palette,
      powerUnit: prefs.powerUnit,
      alarmNotificationsEnabled: prefs.alarmNotificationsEnabled,
      setLanguageSetting,
      setThemeSetting,
      setPowerUnit,
      setAlarmNotificationsEnabled,
    }),
    [
      ready,
      prefs.language,
      resolvedLanguage,
      prefs.theme,
      palette,
      prefs.powerUnit,
      prefs.alarmNotificationsEnabled,
      setLanguageSetting,
      setThemeSetting,
      setPowerUnit,
      setAlarmNotificationsEnabled,
    ]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}
