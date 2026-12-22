import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BatteryCard } from '@/components/solar/BatteryCard';
import { EnergyFlowDiagram } from '@/components/solar/EnergyFlowDiagram';
import { usePreferences } from '@/context/PreferencesContext';
import { usePlantRealtime } from '@/hooks/useSolarData';
import { formatEnergy, formatMoney, formatPower, formatTimeShort } from '@/i18n';
import type { DeviceKind, PlantStatus } from '@/types/solar';

function getDeviceIcon(kind: DeviceKind): keyof typeof Ionicons.glyphMap {
  switch (kind) {
    case 'inverter':
      return 'hardware-chip-outline';
    case 'meter':
      return 'speedometer-outline';
    case 'comm_module':
      return 'wifi-outline';
    case 'battery':
      return 'battery-charging-outline';
    default:
      return 'cube-outline';
  }
}

const HOME_REFRESH_INTERVAL_MS = 5_000;

export default function DashboardScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { palette, resolvedLanguage, powerUnit } = usePreferences();
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [isAppActive, setIsAppActive] = useState(() => AppState.currentState === 'active');
  const [manualRefreshing, setManualRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => setIsScreenFocused(false);
    }, [])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      setIsAppActive(nextState === 'active');
    });
    return () => subscription.remove();
  }, []);

  const { data, isLoading, error, refetch } = usePlantRealtime({
    refetchIntervalMs: isScreenFocused && isAppActive ? HOME_REFRESH_INTERVAL_MS : false,
  });

  const handleManualRefresh = useCallback(async () => {
    setManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setManualRefreshing(false);
    }
  }, [refetch]);

  const statusColor = (status: PlantStatus) => {
    switch (status) {
      case 'normal':
        return palette.success;
      case 'alarm':
        return palette.danger;
      case 'offline':
        return palette.textMuted;
      case 'standby':
        return palette.warning;
    }
  };

  const statusSoft = (status: PlantStatus) => {
    switch (status) {
      case 'normal':
        return palette.successSoft;
      case 'alarm':
        return palette.dangerSoft;
      case 'offline':
        return palette.surfaceElevated;
      case 'standby':
        return palette.warningSoft;
    }
  };

  if (isLoading && !data) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.primary} />
        <Text style={[styles.loadingText, { color: palette.textSecondary }]}>
          {t('common.loading')}
        </Text>
      </SafeAreaView>
    );
  }

  if (error && !data) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: palette.background }]}>
        <Ionicons name="cloud-offline-outline" size={44} color={palette.danger} />
        <Text style={[styles.errorTitle, { color: palette.text }]}>
          {t('common.errorGeneric')}
        </Text>
        <Text style={[styles.errorDetail, { color: palette.textSecondary }]}>
          {error instanceof Error ? error.message : ''}
        </Text>
        <Pressable
          onPress={() => void refetch()}
          style={[styles.retryBtn, { backgroundColor: palette.primary }]}>
          <Text style={[styles.retryText, { color: palette.primaryText }]}>
            {t('common.retry')}
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!data) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: palette.background }]}>
        <Text style={{ color: palette.textSecondary }}>{t('common.noData')}</Text>
      </SafeAreaView>
    );
  }

  const statCards = [
    {
      key: 'yield',
      icon: 'sunny-outline' as const,
      color: palette.solar,
      soft: palette.solarSoft,
      label: t('dashboard.yieldToday'),
      value: formatEnergy(data.yieldTodayKwh, resolvedLanguage),
    },
    {
      key: 'load',
      icon: 'home-outline' as const,
      color: palette.home,
      soft: palette.homeSoft,
      label: t('dashboard.consumptionToday'),
      value: formatEnergy(data.loadTodayKwh, resolvedLanguage),
    },
    {
      key: 'export',
      icon: 'arrow-up-circle-outline' as const,
      color: palette.gridExport,
      soft: palette.gridExportSoft,
      label: t('dashboard.exportedToday'),
      value: formatEnergy(data.gridExportTodayKwh, resolvedLanguage),
    },
    {
      key: 'import',
      icon: 'arrow-down-circle-outline' as const,
      color: palette.gridImport,
      soft: palette.gridImportSoft,
      label: t('dashboard.importedToday'),
      value: formatEnergy(data.gridImportTodayKwh, resolvedLanguage),
    },
  ];

  const income = data.income;
  const money = (v: number | undefined) =>
    v === undefined || !income ? '—' : formatMoney(v, income.currency, resolvedLanguage);
  const hasIncome =
    income !== undefined &&
    [income.today, income.year, income.total, income.pricePerKwh].some((v) => v !== undefined);
  const revenueCols = [
    { key: 'today', label: t('dashboard.revenueToday'), value: money(income?.today) },
    { key: 'year', label: t('dashboard.revenueYear'), value: money(income?.year) },
    { key: 'total', label: t('dashboard.revenueTotal'), value: money(income?.total) },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={manualRefreshing}
            onRefresh={() => void handleManualRefresh()}
            tintColor={palette.primary}
          />
        }>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.nameRow}>
              <Text style={[styles.plantName, { color: palette.text }]} numberOfLines={1}>
                {data.plantName}
              </Text>
              {data.isDemo && (
                <View style={[styles.demoBadge, { backgroundColor: palette.warningSoft }]}>
                  <Text style={[styles.demoText, { color: palette.warning }]}>
                    {t('common.demoBadge')}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.updatedText, { color: palette.textSecondary }]}>
              {t('common.updatedAt', {
                time: formatTimeShort(data.updatedAt, resolvedLanguage),
              })}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusSoft(data.status) },
            ]}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: statusColor(data.status) },
              ]}
            />
            <Text style={[styles.statusText, { color: statusColor(data.status) }]}>
              {t(`status.${data.status}`)}
            </Text>
          </View>
        </View>

        {/* Active alarm banner */}
        {data.activeAlarmCount > 0 && (
          <Pressable
            onPress={() => router.push('/(tabs)/alarms')}
            style={[
              styles.alarmBanner,
              { backgroundColor: palette.dangerSoft, borderColor: palette.danger },
            ]}>
            <Ionicons name="alert-circle" size={20} color={palette.danger} />
            <Text style={[styles.alarmBannerText, { color: palette.danger }]}>
              {t('dashboard.activeAlarmBanner', { count: data.activeAlarmCount })}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={palette.danger} />
          </Pressable>
        )}

        {/* Section A: Live Energy Flow */}
        <EnergyFlowDiagram data={data} />

        {/* Section B (Conditional): Battery card shown only when plant has a battery */}
        {data.battery && <BatteryCard battery={data.battery} />}

        {/* Today's Summary */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeader, { color: palette.text }]}>
            {t('dashboard.todaySummary')}
          </Text>
          <View style={styles.grid}>
            {statCards.map((c) => (
              <View
                key={c.key}
                style={[
                  styles.metricCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}>
                <View style={[styles.metricIcon, { backgroundColor: c.soft }]}>
                  <Ionicons name={c.icon} size={18} color={c.color} />
                </View>
                <Text style={[styles.metricValue, { color: palette.text }]}>{c.value}</Text>
                <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>
                  {c.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Peak power row */}
          <View
            style={[
              styles.peakRow,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.peakLeft}>
              <Ionicons name="trending-up-outline" size={18} color={palette.solar} />
              <Text style={[styles.peakLabel, { color: palette.textSecondary }]}>
                {t('dashboard.peakToday')}
              </Text>
            </View>
            <Text style={[styles.peakValue, { color: palette.text }]}>
              {formatPower(data.peakPowerTodayW, resolvedLanguage, powerUnit)}
              {data.peakPowerTime ? `  (${data.peakPowerTime})` : ''}
            </Text>
          </View>
        </View>

        {/* Revenue (from iSolarCloud income fields) */}
        {hasIncome && income && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeader, { color: palette.text }]}>
              {t('dashboard.revenueTitle')}
            </Text>
            <View
              style={[
                styles.lifetimeCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              {revenueCols.map((col, idx) => (
                <React.Fragment key={col.key}>
                  {idx > 0 && (
                    <View style={[styles.vDivider, { backgroundColor: palette.border }]} />
                  )}
                  <View style={styles.lifetimeCol}>
                    <Text style={[styles.lifetimeLabel, { color: palette.textSecondary }]}>
                      {col.label}
                    </Text>
                    <Text style={[styles.lifetimeVal, { color: palette.success }]}>
                      {col.value}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
            {income.pricePerKwh !== undefined && (
              <Text style={[styles.priceNote, { color: palette.textSecondary }]}>
                {t('dashboard.revenuePrice', {
                  price: formatMoney(income.pricePerKwh, income.currency, resolvedLanguage),
                })}
              </Text>
            )}
          </View>
        )}

        {/* Lifetime Totals */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeader, { color: palette.text }]}>
            {t('dashboard.totalCumulative')}
          </Text>
          <View
            style={[
              styles.lifetimeCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.lifetimeCol}>
              <Text style={[styles.lifetimeLabel, { color: palette.textSecondary }]}>
                {t('dashboard.totalYield')}
              </Text>
              <Text style={[styles.lifetimeVal, { color: palette.solar }]}>
                {formatEnergy(data.totalYieldKwh, resolvedLanguage)}
              </Text>
            </View>
            <View style={[styles.vDivider, { backgroundColor: palette.border }]} />
            <View style={styles.lifetimeCol}>
              <Text style={[styles.lifetimeLabel, { color: palette.textSecondary }]}>
                {t('dashboard.totalExport')}
              </Text>
              <Text style={[styles.lifetimeVal, { color: palette.gridExport }]}>
                {formatEnergy(data.totalGridExportKwh, resolvedLanguage)}
              </Text>
            </View>
            <View style={[styles.vDivider, { backgroundColor: palette.border }]} />
            <View style={styles.lifetimeCol}>
              <Text style={[styles.lifetimeLabel, { color: palette.textSecondary }]}>
                {t('dashboard.totalImport')}
              </Text>
              <Text style={[styles.lifetimeVal, { color: palette.gridImport }]}>
                {formatEnergy(data.totalGridImportKwh, resolvedLanguage)}
              </Text>
            </View>
          </View>
        </View>

        {/* Connected Devices */}
        {data.devices.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionHeader, { color: palette.text }]}>
              {t('dashboard.devicesTitle')}
            </Text>
            <View
              style={[
                styles.deviceList,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              {data.devices.map((dev, idx) => (
                <View
                  key={dev.id}
                  style={[
                    styles.deviceRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: palette.border },
                  ]}>
                  <View
                    style={[
                      styles.deviceIconBox,
                      { backgroundColor: palette.surfaceElevated },
                    ]}>
                    <Ionicons
                      name={getDeviceIcon(dev.kind)}
                      size={18}
                      color={palette.primary}
                    />
                  </View>
                  <View style={styles.deviceInfo}>
                    <Text style={[styles.deviceName, { color: palette.text }]}>{dev.name}</Text>
                    <Text style={[styles.deviceMeta, { color: palette.textSecondary }]}>
                      {t(`dashboard.deviceKinds.${dev.kind}`)}
                      {dev.serialNumber ? ` · ${dev.serialNumber}` : ''}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.miniDot,
                      { backgroundColor: statusColor(dev.status) },
                    ]}
                  />
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: { fontSize: 14 },
  errorTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  errorDetail: { fontSize: 13, textAlign: 'center' },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryText: { fontSize: 14, fontWeight: '700' },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  headerLeft: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plantName: {
    fontSize: 22,
    fontWeight: '800',
    flexShrink: 1,
  },
  demoBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  demoText: {
    fontSize: 10,
    fontWeight: '800',
  },
  updatedText: {
    fontSize: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  alarmBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  alarmBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: '48.3%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  metricIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 19,
    fontWeight: '800',
  },
  metricLabel: {
    fontSize: 12,
  },
  peakRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  peakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  peakLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  peakValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  lifetimeCard: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  lifetimeCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  priceNote: {
    fontSize: 12,
    paddingHorizontal: 4,
  },
  vDivider: {
    width: 1,
    marginVertical: 4,
  },
  lifetimeLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  lifetimeVal: {
    fontSize: 14,
    fontWeight: '800',
  },
  deviceList: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  deviceIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceInfo: {
    flex: 1,
    gap: 2,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: '700',
  },
  deviceMeta: {
    fontSize: 12,
  },
  miniDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
