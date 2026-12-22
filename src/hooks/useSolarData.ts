import { useQuery } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { getDemoAlarms, getDemoPlants, getDemoRealtime, getDemoStats } from '@/api/demoProvider';
import {
  fetchFaultAlarms,
  fetchPlantRealtime,
  fetchPlantStats,
  fetchPowerStationList,
} from '@/api/isolarcloud';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { persistWidgetSnapshot } from '@/storage/widgetSnapshot';
import type {
  AlarmItem,
  PeriodStats,
  PlantRealtimeData,
  PlantSummary,
  StatsPeriod,
} from '@/types/solar';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export function usePlants() {
  const { session, isAuthenticated, withAutoRefresh } = useAuth();
  const isDemo = session?.mode === 'demo';
  const demoBattery = Boolean(session?.demoIncludeBattery);

  return useQuery<PlantSummary[]>({
    queryKey: ['plants', session?.mode, session?.gateway, demoBattery],
    enabled: isAuthenticated,
    staleTime: FIVE_MINUTES_MS,
    // Keeps today's income (reported only by the plant list) fresh
    refetchInterval: FIVE_MINUTES_MS,
    queryFn: async () => {
      if (isDemo) {
        return getDemoPlants(demoBattery);
      }
      return withAutoRefresh((creds, activeSession) =>
        fetchPowerStationList(creds, activeSession)
      );
    },
  });
}

export function useActivePlant(): PlantSummary | undefined {
  const { session } = useAuth();
  const { data: plants } = usePlants();
  if (!plants || plants.length === 0) return undefined;
  return plants.find((p) => p.id === session?.selectedPlantId) ?? plants[0];
}

export interface UsePlantRealtimeOptions {
  refetchIntervalMs?: number | false;
}

export function usePlantRealtime(options?: UsePlantRealtimeOptions) {
  const { session, isAuthenticated, withAutoRefresh } = useAuth();
  const { resolvedLanguage, themeSetting, powerUnit } = usePreferences();
  const activePlant = useActivePlant();
  const isDemo = session?.mode === 'demo';
  const demoBattery = Boolean(session?.demoIncludeBattery);

  const query = useQuery<PlantRealtimeData>({
    queryKey: ['plant-realtime', activePlant?.id, session?.mode, demoBattery],
    enabled: isAuthenticated && Boolean(activePlant),
    refetchInterval: options?.refetchIntervalMs ?? FIVE_MINUTES_MS,
    staleTime: 60 * 1000,
    queryFn: async () => {
      if (isDemo) {
        return getDemoRealtime(demoBattery);
      }
      if (!activePlant) {
        throw new Error('No active plant selected');
      }
      return withAutoRefresh((creds, activeSession) =>
        fetchPlantRealtime(creds, activeSession, activePlant)
      );
    },
  });

  useEffect(() => {
    if (!query.data) return;
    void persistWidgetSnapshot(query.data, {
      language: resolvedLanguage,
      theme: themeSetting,
      powerUnit,
    });
  }, [query.data, resolvedLanguage, themeSetting, powerUnit]);

  return query;
}

export function usePlantStats(period: StatsPeriod, dateKey: string) {
  const { session, isAuthenticated, withAutoRefresh } = useAuth();
  const activePlant = useActivePlant();
  const realtime = usePlantRealtime();
  const isDemo = session?.mode === 'demo';
  const devices = realtime.data?.devices ?? [];
  const devicesKey = devices.map((d) => d.psKey).join(',');

  return useQuery<PeriodStats>({
    queryKey: ['plant-stats', activePlant?.id, period, dateKey, session?.mode, devicesKey],
    enabled: isAuthenticated && Boolean(activePlant) && (isDemo || !realtime.isLoading),
    staleTime: FIVE_MINUTES_MS,
    queryFn: async () => {
      if (isDemo) {
        return getDemoStats(period, dateKey);
      }
      if (!activePlant) {
        throw new Error('No active plant selected');
      }
      return withAutoRefresh((creds, activeSession) =>
        fetchPlantStats(creds, activeSession, activePlant, devices, period, dateKey)
      );
    },
  });
}

export function usePlantAlarms() {
  const { session, isAuthenticated, withAutoRefresh } = useAuth();
  const { alarmNotificationsEnabled } = usePreferences();
  const activePlant = useActivePlant();
  const isDemo = session?.mode === 'demo';
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const query = useQuery<AlarmItem[]>({
    queryKey: ['plant-alarms', activePlant?.id, session?.mode],
    enabled: isAuthenticated && Boolean(activePlant),
    refetchInterval: FIVE_MINUTES_MS,
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      if (isDemo) {
        return getDemoAlarms();
      }
      if (!activePlant) return [];
      return withAutoRefresh((creds, activeSession) =>
        fetchFaultAlarms(creds, activeSession, activePlant.id)
      );
    },
  });

  // Notify locally if a new active alarm appears while notifications are enabled
  useEffect(() => {
    if (!alarmNotificationsEnabled || Platform.OS === 'web' || !query.data) return;
    const activeAlarms = query.data.filter((a) => a.active);
    for (const alarm of activeAlarms) {
      if (!notifiedIdsRef.current.has(alarm.id)) {
        notifiedIdsRef.current.add(alarm.id);
        void Notifications.scheduleNotificationAsync({
          content: {
            title: `${alarm.deviceName} (${alarm.code})`,
            body: alarm.title,
          },
          trigger: null,
        });
      }
    }
  }, [alarmNotificationsEnabled, query.data]);

  return query;
}
