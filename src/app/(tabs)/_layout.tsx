import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePreferences } from '@/context/PreferencesContext';
import { usePlantAlarms } from '@/hooks/useSolarData';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { palette } = usePreferences();
  const { data: alarms } = usePlantAlarms();
  const insets = useSafeAreaInsets();

  // Keep the tab bar above the iOS home indicator and Android system navigation bar
  // (soft keys / gesture bar) by padding it with the bottom safe-area inset.
  const bottomPadding = Math.max(insets.bottom, 8);

  const activeAlarmCount = (alarms ?? []).filter((a) => a.active).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.tabBarBg,
          borderTopColor: palette.tabBarBorder,
          borderTopWidth: 1,
          height: 56 + bottomPadding,
          paddingTop: 6,
          paddingBottom: bottomPadding,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.overview'),
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={focused ? 'sunny' : 'sunny-outline'}
              size={size}
              color={focused ? palette.primary : palette.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t('tabs.stats'),
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={focused ? 'bar-chart' : 'bar-chart-outline'}
              size={size}
              color={focused ? palette.primary : palette.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="alarms"
        options={{
          title: t('tabs.alarms'),
          tabBarBadge: activeAlarmCount > 0 ? activeAlarmCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: palette.danger,
            color: '#FFFFFF',
            fontSize: 10,
            fontWeight: '700',
          },
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={focused ? 'notifications' : 'notifications-outline'}
              size={size}
              color={focused ? palette.primary : palette.textMuted}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ focused, size }) => (
            <Ionicons
              name={focused ? 'settings' : 'settings-outline'}
              size={size}
              color={focused ? palette.primary : palette.textMuted}
            />
          ),
        }}
      />
    </Tabs>
  );
}
